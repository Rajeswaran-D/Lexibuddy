'use strict';

const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const CLIENT_DIR = path.join(ROOT, 'client');
const SERVER_DIR = path.join(ROOT, 'server');
const NO_CHROMA = process.argv.includes('--no-chroma');
const IS_WIN = process.platform === 'win32';
const NPM_CMD = IS_WIN ? 'npm.cmd' : 'npm';

const COLORS = {
  reset: '\x1b[0m',
  server: '\x1b[36m',
  client: '\x1b[35m',
  chroma: '\x1b[33m',
  sys: '\x1b[32m',
  warn: '\x1b[33m',
  err: '\x1b[31m',
};

const children = [];
let shuttingDown = false;

function log(tag, color, line) {
  process.stdout.write(`${color}[${tag}]${COLORS.reset} ${line}\n`);
}

function pipePrefixed(stream, tag, color) {
  let buffer = '';
  stream.on('data', (chunk) => {
    buffer += chunk.toString('utf8');
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (line.length > 0) log(tag, color, line);
    }
  });
  stream.on('end', () => {
    if (buffer.length > 0) log(tag, color, buffer);
  });
}

function checkTcp(port, host, timeoutMs) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    const done = (open) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

async function isPortOpen(port, timeoutMs = 400) {
  const [v4, v6] = await Promise.all([
    checkTcp(port, '127.0.0.1', timeoutMs),
    checkTcp(port, '::1', timeoutMs),
  ]);
  return v4 || v6;
}

function resolveChromaCommand() {
  const pkgPath = path.join(SERVER_DIR, 'package.json');
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const chromaScript = pkg?.scripts?.chroma;
    if (typeof chromaScript === 'string') {
      const exePath = chromaScript.split(/\s+run\s+/)[0].replace(/^"|"$/g, '');
      if (exePath && fs.existsSync(exePath)) {
        return { cmd: exePath, args: ['run', '--path', './chroma_data', '--host', 'localhost', '--port', '8000'] };
      }
    }
  } catch {
    // Fall through to PATH lookup
  }

  const probe = spawnSync(IS_WIN ? 'where.exe' : 'which', ['chroma'], { stdio: 'ignore' });
  if (probe.status === 0) {
    return { cmd: 'chroma', args: ['run', '--path', './chroma_data', '--host', 'localhost', '--port', '8000'] };
  }

  return null;
}

function killChildTree(child) {
  if (!child || !child.pid || child.exitCode !== null) return Promise.resolve();

  if (IS_WIN) {
    return new Promise((resolve) => {
      const killer = spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
      });
      killer.on('close', () => resolve());
      killer.on('error', () => resolve());
    });
  }

  try {
    process.kill(-child.pid, 'SIGTERM');
  } catch {
    try {
      child.kill('SIGTERM');
    } catch {
      // Already exited
    }
  }
  return Promise.resolve();
}

async function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  log('lexibuddy', COLORS.sys, 'Shutting down all services...');
  await Promise.all(children.map((entry) => killChildTree(entry.proc)));
  process.exit(exitCode);
}

function startProcess(tag, color, cmd, args, cwd, { required = true } = {}) {
  const proc = spawn(cmd, args, {
    cwd,
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: IS_WIN && (cmd.endsWith('.cmd') || cmd.endsWith('.bat')),
    detached: !IS_WIN,
    env: process.env,
  });

  pipePrefixed(proc.stdout, tag, color);
  pipePrefixed(proc.stderr, tag, color);

  proc.on('error', (err) => {
    log(tag, COLORS.err, `Failed to start: ${err.message}`);
    if (required && !shuttingDown) shutdown(1);
  });

  proc.on('exit', (code, signal) => {
    if (shuttingDown) return;
    if (signal === 'SIGINT' || signal === 'SIGTERM') {
      shutdown(0);
      return;
    }
    if (required) {
      log('lexibuddy', COLORS.err, `${tag} exited (code=${code ?? 'null'}, signal=${signal ?? 'null'}).`);
      shutdown(code && code !== 0 ? code : 1);
    } else {
      log(tag, COLORS.warn, `Stopped (code=${code ?? 'null'}).`);
    }
  });

  children.push({ tag, proc });
  return proc;
}

async function main() {
  log('lexibuddy', COLORS.sys, 'Starting LexiBuddy stack...');

  // Warn early if local MySQL isn't listening (do not block startup)
  const mysqlOpen = await isPortOpen(3306);
  if (mysqlOpen) {
    log('lexibuddy', COLORS.sys, 'MySQL detected on localhost:3306');
  } else {
    log(
      'lexibuddy',
      COLORS.warn,
      'MySQL is not listening on localhost:3306. Start MySQL97 (Admin PowerShell: Start-Service MySQL97) or run "docker compose up -d db".'
    );
  }

  // Start ChromaDB if enabled and not already running
  if (!NO_CHROMA) {
    const chromaOpen = await isPortOpen(8000);
    if (chromaOpen) {
      log('chroma', COLORS.sys, 'Already running on http://localhost:8000');
    } else {
      const chromaCmd = resolveChromaCommand();
      if (chromaCmd) {
        startProcess('chroma', COLORS.chroma, chromaCmd.cmd, chromaCmd.args, SERVER_DIR, {
          required: false,
        });
      } else {
        log(
          'chroma',
          COLORS.warn,
          'ChromaDB CLI not found. Run "docker compose up -d chromadb" if you need RAG chat.'
        );
      }
    }
  }

  // Start Express API server and Vite client
  const serverOpen = await isPortOpen(3001);
  if (serverOpen) {
    log('server', COLORS.warn, 'Port 3001 is already in use — reusing existing backend.');
  } else {
    startProcess('server', COLORS.server, NPM_CMD, ['run', 'dev'], SERVER_DIR, { required: true });
  }

  const clientOpen = await isPortOpen(5173);
  if (clientOpen) {
    log('client', COLORS.warn, 'Port 5173 is already in use — reusing existing client.');
  } else {
    startProcess('client', COLORS.client, NPM_CMD, ['run', 'dev'], CLIENT_DIR, { required: true });
  }

  log('lexibuddy', COLORS.sys, 'Frontend: http://localhost:5173 | API: http://localhost:3001 | ChromaDB: http://localhost:8000');
  log('lexibuddy', COLORS.sys, 'Press Ctrl+C to stop all services cleanly.');

  process.on('SIGINT', () => shutdown(0));
  process.on('SIGTERM', () => shutdown(0));
}

main().catch((err) => {
  log('lexibuddy', COLORS.err, err.message);
  shutdown(1);
});
