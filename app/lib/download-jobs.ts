import { EventEmitter } from "events";
import { cleanupJobFiles } from "@/app/lib/ytdlp-download";

export type JobStatus = "pending" | "downloading" | "merging" | "done" | "error";

export type JobState = {
  status: JobStatus;
  percent: number;
  tmpDir: string;
  tmpBase: string;
  filePath?: string;
  error?: string;
  createdAt: number;
};

export type JobEvent = { status: JobStatus; percent: number; error?: string };

const jobs = new Map<string, JobState>();
const emitter = new EventEmitter();
emitter.setMaxListeners(0);

const JOB_TTL_MS = 15 * 60 * 1000;

// Sweep stale jobs (e.g. the client navigated away before fetching the file)
// so their temp files and map entries don't accumulate forever.
setInterval(() => {
  const now = Date.now();
  for (const [id, job] of jobs) {
    if (now - job.createdAt > JOB_TTL_MS) {
      cleanupJobFiles(job.tmpDir, job.tmpBase);
      jobs.delete(id);
    }
  }
}, 5 * 60 * 1000).unref?.();

export function createJob(id: string, tmpDir: string, tmpBase: string) {
  jobs.set(id, { status: "pending", percent: 0, tmpDir, tmpBase, createdAt: Date.now() });
}

export function getJob(id: string): JobState | undefined {
  return jobs.get(id);
}

export function updateJob(id: string, patch: Partial<JobState>) {
  const job = jobs.get(id);
  if (!job) return;
  Object.assign(job, patch);
  emitter.emit(id, { status: job.status, percent: job.percent, error: job.error } satisfies JobEvent);
}

export function subscribeJob(id: string, listener: (event: JobEvent) => void) {
  emitter.on(id, listener);
  return () => emitter.off(id, listener);
}

export function deleteJob(id: string) {
  jobs.delete(id);
}
