import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { getJob, deleteJob } from "@/app/lib/download-jobs";
import { cleanupJobFiles } from "@/app/lib/ytdlp-download";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const { jobId } = await params;
  const job = getJob(jobId);

  if (!job || job.status !== "done" || !job.filePath) {
    return NextResponse.json({ error: "Job is not ready yet" }, { status: 409 });
  }

  const filePath = job.filePath;
  const { tmpDir, tmpBase } = job;

  if (!fs.existsSync(/*turbopackIgnore: true*/ filePath)) {
    deleteJob(jobId);
    return NextResponse.json({ error: "File is no longer available" }, { status: 410 });
  }

  const fileSize = fs.statSync(/*turbopackIgnore: true*/ filePath).size;
  const ext = path.extname(filePath).toLowerCase();
  const contentType =
    ext === ".mp4" ? "video/mp4" :
    ext === ".webm" ? "video/webm" :
    ext === ".mkv" ? "video/x-matroska" :
    ext === ".mp3" ? "audio/mpeg" :
    ext === ".m4a" ? "audio/mp4" :
    "application/octet-stream";

  const finish = () => {
    cleanupJobFiles(tmpDir, tmpBase);
    deleteJob(jobId);
  };

  const stream = fs.createReadStream(/*turbopackIgnore: true*/ filePath);
  const webStream = new ReadableStream({
    start(controller) {
      stream.on("data", (chunk) => {
        controller.enqueue(new Uint8Array(chunk as Buffer));
      });
      stream.on("end", () => {
        controller.close();
        finish();
      });
      stream.on("error", (err) => {
        controller.error(err);
        finish();
      });
    },
    cancel() {
      stream.destroy();
      finish();
    },
  });

  return new NextResponse(webStream, {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="video${ext}"`,
      "Content-Length": fileSize.toString(),
    },
  });
}
