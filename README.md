# LexiBuddy (LexiLens)

An adaptive, dyslexia-friendly learning and AI study platform that transforms PDFs, text files, and images into an accessible reading environment paired with RAG-powered chat, summaries, quizzes, flashcards, and graded mock exams.

> **Naming note:** The repository is named **LexiBuddy**, while the in-app interface, vector collection, and IndexedDB database are branded as **LexiLens** (*"Your Adaptive Learning OS"*).

---

## Features

### Adaptive Reading (`LexiMode`)
- **Dyslexia-friendly typography:** Bundled **OpenDyslexic** font (plus standard sans-serif option) with live sliders for font size (12–48px), line spacing (1–3x), letter spacing (0–10px), word spacing (0–20px), paragraph spacing (0–60px), and text alignment (`left`, `center`, `justify`).
- **Color themes:** Five persisted themes — `Light`, `Dark`, `Sepia`, `Soft Blue`, and `High Contrast` (yellow text on black).
- **Reading aids:**
  - **Reading Ruler:** Horizontal underline indicator with a subtle tinted band that tracks the cursor.
  - **Reading Mask (Letterbox):** Dims the areas above and below the cursor to isolate a band of text.
  - **Reading Focus:** Highlights the hovered or currently spoken paragraph while dimming and softly blurring surrounding paragraphs.
- **Read Aloud (TTS):** Uses the browser's Web Speech API (`window.speechSynthesis`) with adjustable speech rate (0.5–2.5x), click-to-read from any paragraph, automatic scrolling, and real-time word-level highlighting.
- **Persisted preferences:** All typography, theme, and reading-aid settings are saved automatically in `localStorage` (`leximode-settings`) via Zustand.

### Client-Side Document Ingestion & Library
- **Supported formats:** `.pdf`, `.txt`, and images (`.png`, `.jpg`, and other `image/*` types).
- **In-browser extraction:**
  - **PDF parsing** via `pdfjs-dist` with a bundled local worker, sorting text top-to-bottom / left-to-right and applying font-size heuristics to reconstruct headings (`##`, `###`) and bullet lists.
  - **Image OCR** via `tesseract.js` (`eng` language model) directly in the browser.
- **MySQL-backed storage (with automatic local migration):** Authenticated users' notes, summaries, flashcard decks, quiz results, and per-note chat histories are persisted in **MySQL** (`lexilens_v2`) via Prisma 7 (`@prisma/adapter-mariadb`). Any notes previously saved in browser IndexedDB (`LexiLensDB` / `notes` store) are automatically imported into MySQL on sign-in, preserving their IDs so existing ChromaDB embeddings stay linked.

### AI-Powered Study Suite
All AI features are powered by **Google Gemini** (`gemini-3.5-flash`) through `@langchain/google-genai` and LangChain:

- **Study Buddy (RAG Chatbot):** Splits document text into overlapping chunks (`chunkSize: 500`, `chunkOverlap: 100`), generates 384-dimensional local embeddings with `Xenova/all-MiniLM-L6-v2`, indexes them in **ChromaDB** (`lexilens_documents`), retrieves the top 8 chunks per question via cosine similarity, and renders answers with Markdown and LaTeX (`remark-math` + `rehype-katex`).
- **Quick Summary (Summariser):** Generates structured Markdown summaries with math rendering and a one-click **"Read in LexiMode"** option that opens the summary transiently without permanently adding it to your library.
- **Practice Quizzes (`QuizHub` / `QuizMode`):** Generates 5 multiple-choice questions (4 options each) from up to 50,000 characters of note content, complete with instant grading, explanations, score summary, and retry support.
- **Smart Flashcards:** Extracts 10 key concept Q&A pairs and presents them in an interactive 3D flippable card deck.
- **Review Room (`Revision`):** Generates 3 challenging short-answer mock exam questions and grades submitted responses (0–10 score and targeted feedback per question, plus total score).
- **Lexi Companion Widget:** A floating chat assistant on the Dashboard aware of your active theme and notes library to help plan study sessions and stay motivated.

---

## Architecture

```mermaid
flowchart LR
    U["Student (Browser)"] --> C["React + Vite Client\n(localhost:5173)"]
    C -->|"Legacy one-time migration"| IDB["IndexedDB\n(localforage / LexiLensDB)"]
    C --> OCR["pdfjs-dist & Tesseract.js\n(Client-side parsing / OCR)"]
    C -->|"REST API + Bearer JWT\n(VITE_API_URL / localhost:3001)"| S["Express 5 API Server\n(PORT=3001)"]
    S --> DB["MySQL\n(Prisma 7 / lexilens_v2)"]
    S --> EMB["Xenova/all-MiniLM-L6-v2\n(Local 384-d embeddings)"]
    S --> CH["ChromaDB\n(CHROMA_URL / localhost:8000)"]
    S --> GM["Google Gemini API\n(gemini-3.5-flash)"]
```

### Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, React Router 7, Tailwind CSS 4 (`@tailwindcss/postcss`, `@tailwindcss/typography`), Zustand 5, Lucide React |
| **Document & Math** | `pdfjs-dist`, `tesseract.js`, `react-markdown`, `remark-math`, `rehype-katex`, `katex`, `date-fns` |
| **Client Storage** | Zustand `persist` (`localStorage`) for auth session (`lexilens-auth`) and reading settings (`leximode-settings`); `localforage` retained strictly for one-time legacy note migration |
| **Backend** | Node.js, Express 5, TypeScript, `tsx`, `cors`, `dotenv`, built-in `crypto` (`scrypt` password hashing + HMAC-SHA256 bearer tokens) |
| **AI & RAG** | LangChain (`langchain`, `@langchain/core`, `@langchain/google-genai`, `@langchain/textsplitters`), Google Gemini (`gemini-3.5-flash`), `@xenova/transformers` (`Xenova/all-MiniLM-L6-v2`) |
| **Vector & Relational DB** | **MySQL** (`mysql:8.4` in Docker Compose or local MySQL) with Prisma 7 (`@prisma/adapter-mariadb`) for users, notes, summaries, chat history, flashcard decks, and quiz results; **ChromaDB** (`localhost:8000`) for RAG vector embeddings |
| **Linting** | `oxlint` (client) |

---

## Project Structure

```text
Lexibuddy/
├── docker-compose.yml              # ChromaDB and MySQL services
├── client/                         # React + Vite + TypeScript frontend
│   ├── public/
│   │   └── fonts/                  # Bundled OpenDyslexic .woff font files
│   ├── src/
│   │   ├── components/
│   │   │   ├── CompanionWidget.tsx # Floating dashboard study companion
│   │   │   └── leximode/
│   │   │       ├── ChatbotSidebar.tsx  # RAG document chat sidebar
│   │   │       ├── LexiToolbar.tsx     # Typography, theme & aids drawer
│   │   │       └── ReadingRuler.tsx    # Reading ruler & letterbox mask overlays
│   │   ├── features/notes/
│   │   │   └── documentParser.ts   # TXT, PDF (pdfjs-dist), and image OCR (Tesseract.js)
│   │   ├── pages/                  # Splash, Welcome, Dashboard, UploadNotes, MyNotes,
│   │   │                           # LexiMode, ChatHub, Summariser, QuizHub, QuizMode,
│   │   │                           # Flashcards, Revision
│   │   ├── store/                  # Zustand stores (notes, LexiMode settings, chat)
│   │   ├── App.tsx                 # Route definitions
│   │   └── index.css               # Tailwind v4 config, OpenDyslexic @font-face & themes
│   └── package.json
└── server/                         # Express 5 + LangChain backend
    ├── prisma.config.ts            # Prisma 7 datasource config (reads DATABASE_URL)
    ├── prisma/
    │   └── schema.prisma           # Scaffolded User model (MySQL)
    ├── src/
    │   ├── db.ts                   # PrismaClient helper (@prisma/adapter-mariadb)
    │   ├── routes/
    │   │   ├── rag.ts              # Embed, RAG query, summarize, flashcards, revision, companion
    │   │   └── quiz.ts             # MCQ quiz generation
    │   └── index.ts                # Express entry point & /health route
    └── package.json
```

---

## Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- **Docker & Docker Compose** (recommended for running ChromaDB and optionally MySQL) — or a standalone local `chroma` CLI and/or local MySQL server
- **Google Gemini API Key** (`GEMINI_API_KEY`) for all AI features

---

## Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/Rajeswaran-D/Lexibuddy.git
cd Lexibuddy
```

### 2. Start ChromaDB (and optional MySQL)

Using Docker Compose from the repository root:

```bash
# Recommended: start only ChromaDB (required for RAG chat)
docker compose up -d chromadb

# Or start both ChromaDB and MySQL
docker compose up -d
```

ChromaDB will be available at `http://localhost:8000`.

> If you prefer not to use Docker, install ChromaDB locally via Python and run:
> `chroma run --path ./chroma_data --host localhost --port 8000` (from inside `server/`).

### 3. Configure and Start the Backend

```bash
cd server
npm ci --legacy-peer-deps
```

> Note: `--legacy-peer-deps` is currently needed because `dotenv@17` conflicts with an optional peer dependency (`@browserbasehq/stagehand`) declared by `@langchain/community`.

Create a `server/.env` file:

```env
PORT=3001
GEMINI_API_KEY=your_gemini_api_key_here

# Optional (only needed when using Prisma / MySQL; use mysqlpassword if using docker-compose.yml)
DATABASE_URL="mysql://root:mysqlpassword@localhost:3306/lexilens_v2"
```

> **Important:** Set `PORT=3001`. Although `server/src/index.ts` falls back to `5000` when `PORT` is unset, the frontend client sends all API requests to `http://localhost:3001`.

Start the backend server:

```bash
npm run dev
```

Verify it is running:

```bash
curl http://localhost:3001/health
# {"status":"OK","message":"LexiLens AI Server running"}
```

### 4. Start the Frontend

In a second terminal:

```bash
cd client
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

---

## Environment Variables

| Variable | Location | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `PORT` | `server/.env` | Yes (use `3001`) | `5000` | Port the Express server listens on. Must be `3001` to match default client API URL. |
| `AUTH_SECRET` | `server/.env` | Yes | — | Secret key used to sign/verify HMAC-SHA256 authentication tokens. |
| `GEMINI_API_KEY` | `server/.env` | Yes | — | Google Gemini API key used by `@langchain/google-genai` (`gemini-3.5-flash`). |
| `DATABASE_URL` | `server/.env` | Yes | — | MySQL connection string used by Prisma 7 (`@prisma/adapter-mariadb`). |
| `CHROMA_URL` | `server/.env` | No | `http://localhost:8000` | ChromaDB server URL used by the RAG client helper. |
| `VITE_API_URL` | `client/.env` | No | `http://localhost:3001` | Backend API base URL for the React frontend. |

---

## Frontend Routes

| Route | Page | Description |
| --- | --- | --- |
| `/` | `Splash` | 2.5s animated splash screen redirecting to `/dashboard` (if signed in) or `/welcome` |
| `/welcome` | `Welcome` | Onboarding screen leading to `/auth` (or `/dashboard` if signed in) |
| `/auth` | `Auth` | Sign In and Create Account page (triggers automatic legacy IndexedDB migration) |
| `/dashboard` | `Dashboard` | Main hub greeting the signed-in user, Sign Out button, and floating Lexi Companion widget |
| `/upload` | `UploadNotes` | Drag-and-drop or browse `.pdf`, `.txt`, and image files |
| `/notes` | `MyNotes` | Library view to search, delete, or open saved notes in LexiMode |
| `/leximode/:id` | `LexiMode` | Adaptive reader, TTS, reading aids, and RAG sidebar (supports `?autochat=true`) |
| `/chathub` | `ChatHub` | Select a document to launch LexiMode with the AI chat sidebar open |
| `/summariser` | `Summariser` | Generate structured summaries and optionally open them in LexiMode |
| `/quizhub` | `QuizHub` | Select a document to start a custom quiz |
| `/quiz/:id` | `QuizMode` | Interactive 5-question multiple-choice quiz |
| `/flashcards` | `Flashcards` | Generate and study a 10-card 3D flippable deck |
| `/revision` | `Revision` | 3-question short-answer mock exam with AI grading and feedback |

---

## API Reference

Base URL: `http://localhost:3001`

| Method | Endpoint | Request Body | Response |
| --- | --- | --- | --- |
| `GET` | `/health` | — | `{ status: "OK", message, database }` — Server and MySQL connection status. |
| `POST` | `/api/auth/register` | `{ name?, email, password }` | `201 { token, user }` — Creates a MySQL user (`scrypt` hashed password). |
| `POST` | `/api/auth/login` | `{ email, password }` | `200 { token, user }` — Authenticates user and returns a 7-day bearer token. |
| `GET` | `/api/auth/me` | *(Bearer token)* | `200 { user }` — Returns the authenticated user's profile. |
| `GET` | `/api/notes` | *(Bearer token)* | `{ notes }` — Lists all notes owned by the signed-in user. |
| `POST` | `/api/notes` | *(Bearer token)* `{ title, content }` | `201 { note }` — Creates a new note in MySQL. |
| `POST` | `/api/notes/import` | *(Bearer token)* `{ notes: [...] }` | `{ imported, skipped, importedIds, notes }` — Idempotent legacy IndexedDB migration. |
| `GET` | `/api/notes/:id` | *(Bearer token)* | `{ note }` — Retrieves a single owned note. |
| `PATCH` | `/api/notes/:id` | *(Bearer token)* `{ title?, summary? }` | `{ note }` — Updates note title and/or cached summary. |
| `DELETE` | `/api/notes/:id` | *(Bearer token)* | `{ deleted: true, id }` — Deletes note (cascades chat/quizzes/flashcards; best-effort ChromaDB cleanup). |
| `GET` / `POST` / `DELETE` | `/api/notes/:id/chat` | *(Bearer token)* | Loads, appends (`{ role, content }`), or clears persistent RAG chat history. |
| `GET` / `PUT` | `/api/notes/:id/flashcards` | *(Bearer token)* | Loads or saves (`{ flashcards }`) a note's flashcard deck. |
| `GET` / `POST` | `/api/notes/:id/quiz-results` | *(Bearer token)* | Lists or records (`{ score, total }`) completed quiz attempts. |
| `POST` | `/api/rag/embed` | `{ documentId, content }` | `{ message, chunks? }` — Chunks text, computes `Xenova/all-MiniLM-L6-v2` embeddings, and upserts to ChromaDB (skips if `documentId` is already indexed). |
| `POST` | `/api/rag/query` | `{ documentId, query }` | `{ answer, contextChunks }` — Retrieves top 8 matching chunks from ChromaDB and answers with Gemini. |
| `POST` | `/api/rag/summarize` | `{ content }` | `{ summary }` — Structured Markdown summary with LaTeX only for math formulas. |
| `POST` | `/api/rag/flashcards` | `{ content }` | `{ flashcards: [{ question, answer }] }` — Array of 10 flashcards. |
| `POST` | `/api/rag/revision/generate` | `{ content }` | `{ questions: string[] }` — Array of 3 short-answer exam questions. |
| `POST` | `/api/rag/revision/grade` | `{ content, qaPairs: [{ question, answer }] }` | `{ grades: [{ score, feedback }] }` — Score (0–10) and feedback per question. |
| `POST` | `/api/rag/companion` | `{ message, history?, userContext? }` | `{ answer }` — Conversational response from the Lexi study companion. |
| `POST` | `/api/quiz/generate` | `{ documentId, content }` | `{ questions: [{ question, options, correctIndex, explanation }] }` — 5 MCQs with 4 options each (uses up to 50,000 chars of `content`). |

> Request JSON payload limit is configured to `50mb` in `server/src/index.ts` to accommodate large extracted documents.

---

## Available Scripts

### Client (`client/`)
| Command | Action |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check (`tsc -b`) and build for production |
| `npm run lint` | Run `oxlint` |
| `npm run preview` | Preview the production build locally |

### Server (`server/`)
| Command | Action |
| --- | --- |
| `npm run dev` | Start the Express API server with `tsx` |
| `npm run chroma` | Local convenience script (contains a hardcoded Windows Python path — see note below) |
| `npm test` | Placeholder (no automated tests configured yet) |

---

## Current Limitations & Notes

- **Backend port configuration:** `server/src/index.ts` defaults to port `5000`, while the frontend calls `http://localhost:3001`. Always set `PORT=3001` in `server/.env`.
- **Hardcoded Chroma script path:** `server/package.json`'s `chroma` script points to a developer-specific Windows path for `chroma.exe`. Use `docker compose up -d chromadb` or invoke `chroma` from your own environment instead.
- **Database & auth live:** MySQL (`lexilens_v2`) stores `User`, `Note` (including cached `summary`), `ChatMessage`, `QuizResult`, and `FlashcardSet` via Prisma 7 (`server/prisma/schema.prisma`, `server/prisma.config.ts`, `server/src/db.ts`). Existing browser IndexedDB notes migrate automatically upon sign-in/registration. Vector embeddings remain in ChromaDB (`CHROMA_URL`, default `http://localhost:8000`).
- **Reading Mask toggle behavior:** In `client/src/pages/LexiMode.tsx`, `<ReadingRuler />` (which renders both the Reading Ruler and Reading Mask overlays) is currently mounted only when **Reading Ruler** is enabled. Enable Reading Ruler alongside Reading Mask to display the letterbox overlay.
- **First-run embedding download:** The first call to `/api/rag/embed` or `/api/rag/query` downloads the `Xenova/all-MiniLM-L6-v2` model weights locally, so initial indexing may take longer than subsequent calls.
- **ChromaDB URL:** Configured via `CHROMA_URL` (defaults to `http://localhost:8000`).
- **No automated test suite or production server build script:** `server/package.json` currently has no `build` script or test runner configured.

---

## Potential Next Steps

- Align the backend fallback port in `server/src/index.ts` with `3001`.
- Mount the Reading Mask overlay independently from the Reading Ruler toggle in `LexiMode.tsx`.
- Clean up pre-existing unused-variable TypeScript warnings (`TS6133`) in `client/` so `tsc -b` exits cleanly alongside `vite build`.
- Add a server `build` script, cross-platform `chroma` script, and automated tests.
