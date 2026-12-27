import { mkdtempSync } from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export type JobEvent = {
  status: "pending" | "downloading" | "merging" | "done" | "error";
  percent: number;
  error?: string;
};

type Job = JobEvent & {
  dir: string;
  filePath?: string;
  streaming?: boolean;
  listeners: Set<(event: JobEvent) => void>;
};

// Route bundles in one Next.js process must share the same jobs.
const shared = globalThis as typeof globalThis & { downloadJobs?: Map<string, Job> };
const jobs = (shared.downloadJobs ??= new Map<string, Job>());

export function createJob(id: string) {
  if (
    jobs.size >= 5 ||
    [...jobs.values()].filter((j) => !["done", "error"].includes(j.status)).length >= 2
  ) {
    return null;
  }
  const dir = mkdtempSync(join(tmpdir(), "yt-download-"));
  const job: Job = { dir, status: "pending", percent: 0, listeners: new Set() };
  jobs.set(id, job);
  return job;
}

export function getJob(id: string) {
  return jobs.get(id);
}

function cleanup(dir: string) {
  void rm(/* turbopackIgnore: true */ dir, { recursive: true, force: true, maxRetries: 3 }).catch(
    () => console.warn("Gagal menghapus folder unduhan sementara."),
  );
}

export function deleteJob(id: string) {
  const job = jobs.get(id);
  if (!job) return;
  jobs.delete(id);
  cleanup(job.dir);
}

export function updateJob(id: string, patch: Partial<JobEvent> & { filePath?: string }) {
  const job = jobs.get(id);
  if (!job) return;
  Object.assign(job, patch);
  const { status, percent, error } = job;
  for (const listener of job.listeners) listener({ status, percent, error });
  if (status === "error" || status === "done") {
    if (status === "error") cleanup(job.dir);
    // Expire only after processing, never halfway through a file transfer.
    setTimeout(
      () => {
        if (!job.streaming) deleteJob(id);
      },
      status === "done" ? 15 * 60_000 : 30_000,
    ).unref();
  }
}
