export const MAX_LLM_CONTENT_CHARS = 50000;
export const DEFAULT_GROQ_MODEL = 'qwen/qwen3.8-27b';
const DEFAULT_GROQ_BASE_URL = 'https://api.groq.com/openai/v1';

export class LlmUpstreamError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = 'LlmUpstreamError';
    this.statusCode = statusCode;
  }
}

export function truncateContent(content: string, maxChars = MAX_LLM_CONTENT_CHARS): string {
  return content.length > maxChars ? content.slice(0, maxChars) : content;
}

export async function invokeLlm(
  prompt: string,
  options: { temperature?: number; maxTokens?: number } = {}
): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new LlmUpstreamError(500, 'GROQ_API_KEY environment variable is required.');
  }

  const baseUrl = (process.env.GROQ_BASE_URL || DEFAULT_GROQ_BASE_URL).replace(/\/+$/, '');
  const model = process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL;

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: options.temperature ?? 0.3,
        ...(options.maxTokens ? { max_tokens: options.maxTokens } : {}),
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: AbortSignal.timeout(45000),
    });
  } catch (err: any) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new LlmUpstreamError(504, 'AI request timed out. Please try again.');
    }
    throw new LlmUpstreamError(502, 'Failed to reach AI provider.');
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    console.error(`Groq API error (HTTP ${response.status}):`, errText.slice(0, 300));
    if (response.status === 429) {
      throw new LlmUpstreamError(429, 'AI rate limit reached. Please wait a moment and try again.');
    }
    if (response.status === 413) {
      throw new LlmUpstreamError(413, 'Document content exceeds the AI model token limit.');
    }
    throw new LlmUpstreamError(502, 'AI provider rejected the request.');
  }

  const data = (await response.json()) as {
    choices?: Array<{ finish_reason?: string; message?: { content?: string | null } }>;
  };
  const choice = data.choices?.[0];
  if (choice?.finish_reason === 'length') {
    throw new LlmUpstreamError(502, 'AI response was truncated before completion.');
  }

  const content = choice?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new LlmUpstreamError(502, 'AI provider returned an empty response.');
  }

  return content;
}

export function extractJson(raw: string): unknown {
  let cleaned = raw.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    const startObj = cleaned.indexOf('{');
    const startArr = cleaned.indexOf('[');
    let start = -1;
    let end = -1;

    if (startArr !== -1 && (startObj === -1 || startArr < startObj)) {
      start = startArr;
      end = cleaned.lastIndexOf(']');
    } else if (startObj !== -1) {
      start = startObj;
      end = cleaned.lastIndexOf('}');
    }

    if (start === -1 || end <= start) {
      throw new LlmUpstreamError(502, 'AI returned an unexpected format.');
    }

    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      throw new LlmUpstreamError(502, 'AI returned invalid JSON.');
    }
  }
}
