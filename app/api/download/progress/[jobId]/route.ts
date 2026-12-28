import { getJob, type JobEvent } from "@/app/lib/download-jobs";

export async function GET(request: Request, { params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  const job = getJob(jobId);
  if (!job) return new Response("Unduhan tidak ditemukan", { status: 404 });
  if (job.listeners.size >= 4) return new Response(null, { status: 429 });

  const followTransfer = new URL(request.url).searchParams.get("transfer") === "1";
  const encoder = new TextEncoder();
  let unsubscribe: () => void;
  const stream = new ReadableStream({
    start(controller) {
      const emit = ({ status, percent, error }: JobEvent) => {
        const event =
          status === "error"
            ? "failed"
            : status === "sent" || (status === "done" && !followTransfer)
              ? "done"
              : status === "done"
                ? "ready"
                : status === "sending"
                  ? "sending"
                  : "progress";
        const data = event === "failed" ? { message: error } : { status, percent };
        if (event !== "progress" || (controller.desiredSize ?? 0) > 0) {
          controller.enqueue(
            encoder.encode("event: " + event + "\ndata: " + JSON.stringify(data) + "\n\n"),
          );
        }
        if (event === "done" || event === "failed") {
          unsubscribe();
          controller.close();
        }
      };
      const heartbeat = setInterval(() => {
        if ((controller.desiredSize ?? 0) > 0) controller.enqueue(encoder.encode(": ping\n\n"));
      }, 15_000);
      unsubscribe = () => {
        clearInterval(heartbeat);
        job.listeners.delete(emit);
        request.signal.removeEventListener("abort", unsubscribe);
      };
      request.signal.addEventListener("abort", unsubscribe, { once: true });
      job.listeners.add(emit);
      emit(job);
    },
    cancel() {
      unsubscribe();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "private, no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
