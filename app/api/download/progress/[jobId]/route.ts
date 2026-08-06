import { NextRequest } from "next/server";
import { getJob, subscribeJob, type JobEvent } from "@/app/lib/download-jobs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;

  if (!getJob(jobId)) {
    return new Response("Job not found", { status: 404 });
  }

  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      const emit = (evt: JobEvent) => {
        if (evt.status === "done") {
          send("done", {});
          unsubscribe?.();
          controller.close();
        } else if (evt.status === "error") {
          send("failed", { message: evt.error || "Download failed" });
          unsubscribe?.();
          controller.close();
        } else {
          send("progress", { status: evt.status, percent: evt.percent });
        }
      };

      const current = getJob(jobId);
      if (current) emit({ status: current.status, percent: current.percent, error: current.error });

      if (current && current.status !== "done" && current.status !== "error") {
        unsubscribe = subscribeJob(jobId, emit);
      }
    },
    cancel() {
      unsubscribe?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
