// Shared HTTP helper for external API clients: bounded concurrency,
// timeout, and retry with exponential backoff. Centralized here so every
// source (PubMed, Crossref, Europe PMC) plays nicely with rate limits.

interface FetchJsonOptions {
  timeoutMs?: number;
  retries?: number;
  headers?: Record<string, string>;
  method?: string;
  body?: string;
}

class SimpleThrottle {
  private queue: (() => void)[] = [];
  private active = 0;

  constructor(private maxConcurrent: number, private minIntervalMs: number) {}

  private lastStart = 0;

  async run<T>(fn: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      const wait = this.minIntervalMs - (Date.now() - this.lastStart);
      if (wait > 0) await sleep(wait);
      this.lastStart = Date.now();
      return await fn();
    } finally {
      this.release();
    }
  }

  private acquire(): Promise<void> {
    if (this.active < this.maxConcurrent) {
      this.active++;
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      this.queue.push(() => {
        this.active++;
        resolve();
      });
    });
  }

  private release() {
    this.active--;
    const next = this.queue.shift();
    if (next) next();
  }
}

export function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createThrottle(maxConcurrent: number, minIntervalMs: number) {
  return new SimpleThrottle(maxConcurrent, minIntervalMs);
}

export async function fetchWithRetry(
  url: string,
  opts: FetchJsonOptions = {}
): Promise<Response> {
  const { timeoutMs = 15000, retries = 3, headers, method, body } = opts;
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal, headers, method, body });
      clearTimeout(timer);
      if (res.status === 429 || res.status >= 500) {
        throw new Error(`Retryable HTTP status ${res.status} for ${url}`);
      }
      return res;
    } catch (err) {
      lastError = err;
      clearTimeout(timer);
      if (attempt < retries) {
        const backoffMs = 500 * 2 ** attempt + Math.random() * 250;
        await sleep(backoffMs);
      }
    }
  }
  throw new Error(
    `Failed to fetch ${url} after ${retries + 1} attempts: ${String(lastError)}`
  );
}
