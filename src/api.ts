/** A request that failed, with a message fit to show. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: Record<string, unknown>;
  constructor(message: string, status: number, body: Record<string, unknown> = {}) { super(message); this.status = status; this.body = body; }
}

export async function api<T>(path: string, opts: { method?: string; json?: unknown; signal?: AbortSignal; keepalive?: boolean } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: opts.method ?? (opts.json === undefined ? "GET" : "POST"),
      headers: opts.json === undefined ? undefined : { "content-type": "application/json" },
      body: opts.json === undefined ? undefined : JSON.stringify(opts.json), signal: opts.signal, keepalive: opts.keepalive,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new ApiError("Couldn't reach Planium. Check your connection and try again.", 0);
  }
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (res.status === 401) window.dispatchEvent(new Event("planium:signed-out"));
  if (!res.ok) throw new ApiError(typeof body.error === "string" ? body.error : `The server answered with an error (${res.status}).`, res.status, body);
  return body as T;
}

export const message = (e: unknown) => (e instanceof Error && e.message ? e.message : "Something went wrong. Try again.");

/** Hands a file to the browser to save. */
export function saveFile(data: Blob | string | Uint8Array<ArrayBuffer>, name: string, type = "application/octet-stream") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  a.download = name.replace(/[\\/:*?"<>|]+/g, "-").trim() || "planium";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
