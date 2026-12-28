import type { Readable } from "node:stream";

// Read only when the response has capacity. Cancellation can race with
// an in-flight disk read, so never enqueue after the browser disconnects.
export function fileBody(source: Readable) {
  const chunks = source[Symbol.asyncIterator]();
  let cancelled = false;
  return new ReadableStream<Uint8Array>({
    start(controller) {
      source.once("error", (error) => controller.error(error));
    },
    async pull(controller) {
      const chunk = await chunks.next();
      if (cancelled) return;
      if (chunk.done) controller.close();
      else controller.enqueue(chunk.value);
    },
    cancel() {
      cancelled = true;
      source.destroy();
    },
  });
}
