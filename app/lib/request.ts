const MAX_BYTES = 8192;

export function failure(error: string, status: number, retryAfter?: number) {
  return Response.json(
    { error },
    {
      status,
      headers: retryAfter ? { "Retry-After": String(retryAfter) } : {},
    },
  );
}

export async function readInput(request: Request): Promise<Record<string, unknown> | Response> {
  const site = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  if (
    (site && site !== "same-origin" && site !== "none") ||
    (origin && URL.parse(origin)?.host !== request.headers.get("host"))
  ) {
    return failure("Permintaan dari situs lain ditolak.", 403);
  }
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json"
  ) {
    return failure("Gunakan data JSON.", 415);
  }
  const tooLarge = () => failure("Permintaan terlalu besar.", 413);
  if (Number(request.headers.get("content-length")) > MAX_BYTES) return tooLarge();
  const reader = request.body?.getReader();
  if (!reader) return failure("Data belum diisi.", 400);
  try {
    let size = 0;
    const chunks: Uint8Array[] = [];
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        void reader.cancel().catch(() => {});
        return tooLarge();
      }
      chunks.push(value);
    }
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
  } catch {
    // Invalid JSON and disconnected clients both yield a client error.
  } finally {
    reader.releaseLock();
  }
  return failure("Data JSON tidak valid.", 400);
}
