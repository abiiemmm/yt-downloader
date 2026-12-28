import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { PassThrough } from "node:stream";
import { fileBody } from "../app/lib/file-body.ts";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { createJob, deleteJob, getJob, updateJob } from "../app/lib/download-jobs.ts";
import {
  estimateBytes,
  parseDownloadLimits,
  sizeWarning,
  timeLabel,
} from "../app/lib/download-limits.ts";
import { checkStorage, verifyOutput } from "../app/lib/download-storage.ts";
import { attachmentHeader, streamToFile } from "../app/lib/save-file.ts";
import { downloadError } from "../app/lib/ytdlp.ts";

const limits = parseDownloadLimits();
test("limits default to decimal GB and reject invalid or unbounded overrides", () => {
  assert.deepEqual(limits, { maxBytes: 10_000_000_000, timeoutMs: 7_200_000 });
  assert.deepEqual(parseDownloadLimits("1", "1"), { maxBytes: 1e9, timeoutMs: 60_000 });
  assert.deepEqual(parseDownloadLimits("100", "360"), { maxBytes: 1e11, timeoutMs: 21_600_000 });
  assert.equal(timeLabel(limits.timeoutMs), "2 jam");
  assert.equal(timeLabel(90 * 60_000), "90 menit");
  for (const bad of ["", "0", "-1", " 1", "1.5", "1e2", "NaN", "Infinity", "361"]) {
    assert.equal(parseDownloadLimits(bad), null);
    assert.equal(parseDownloadLimits("10", bad), null);
  }
  assert.equal(parseDownloadLimits("101"), null);
});

test("preflight includes audio, handles unknown sizes and accepts the exact limit", () => {
  const format = { hasAudio: false, filesize: 3_800_000_000, totalFilesize: 3_808_008_602 };
  const warning = (f, max = limits.maxBytes) => sizeWarning(f, 4119, "best", max);
  assert.equal(warning(format), "");
  assert.match(warning(format, 1e9), /melebihi batas 1 GB/);
  assert.match(warning(format, format.filesize), /melebihi/);
  assert.equal(warning(format, format.totalFilesize), "");
  assert.match(warning({ ...format, totalFilesize: null }, 1e9), /melebihi/);
  assert.equal(warning({ hasAudio: true, filesize: null }), "");
  assert.match(warning({ hasAudio: true, filesize: limits.maxBytes + 1 }), /melebihi/);
  const audio = { isAudioOnly: true };
  assert.equal(estimateBytes(audio, 0, "320"), null);
  assert.equal(estimateBytes(audio, 100, "best"), null);
  assert.equal(estimateBytes(audio, 100, "192"), 2_400_000);
  assert.match(sizeWarning(audio, 30000, "320", 1e9), /melebihi/);
});

test("download headers preserve Unicode without allowing paths or injected headers", () => {
  const malicious = attachmentHeader('../a\\b\r\nX-Test: "bad"\u202E.exe', false);
  assert.doesNotMatch(malicious, /[\r\n/\\]|%0A|%0D/i);
  assert.match(malicious, /\.exe\.mp4$/);
  assert.match(attachmentHeader("CON.mp3", true), /_CON\.mp3$/);
  assert.match(attachmentHeader("é☺", true), /%C3%A9%E2%98%BA\.mp3$/);
  assert.doesNotThrow(() => attachmentHeader("\ud800", false));
});

test("the server rejects missing, empty, oversized or excessive temporary files", async (t) => {
  const job = createJob("disk", limits, "attachment");
  t.after(() => deleteJob("disk"));
  const path = join(job.dir, "media.mp4");
  await assert.rejects(verifyOutput(path, 4), /Missing/);
  await writeFile(path, "");
  await assert.rejects(verifyOutput(path, 4), /Missing/);
  await writeFile(path, "1234");
  await verifyOutput(path, 4);
  await assert.rejects(verifyOutput(path, 3), /max-filesize/);
  await writeFile(join(job.dir, "video.part"), "1234");
  await checkStorage(job.dir, 4);
  await writeFile(join(job.dir, "audio.part"), "1");
  await assert.rejects(checkStorage(job.dir, 4), /max-filesize/);
  assert.match(downloadError(new Error("ENOSPC")), /penyimpanan/);
  assert.match(downloadError(new Error("Download timeout")), /waktu/);
});

test("successful and interrupted transfers release their folders", async () => {
  for (const end of ["sent", "error"]) {
    const job = createJob(end, limits, "attachment");
    try {
      const events = [];
      job.listeners.add(({ status }) => events.push(status));
      for (const status of ["done", "sending", end]) updateJob(end, { status });
      assert.deepEqual(events, ["done", "sending", end]);
      assert.equal(getJob(end)?.status, end === "sent" ? undefined : "error");
      for (let i = 0; i < 100 && existsSync(job.dir); i++) await sleep(20);
      assert.equal(existsSync(job.dir), false);
    } finally {
      deleteJob(end);
    }
  }
});

test("selected-folder transfers stream chunks and cancel if the destination is unavailable", async (t) => {
  const chunks = [];
  let cancelled = false;
  t.mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(Uint8Array.of(1));
            controller.enqueue(Uint8Array.of(2));
            if (!chunks.length) controller.close();
          },
          cancel() {
            cancelled = true;
          },
        }),
      ),
  );
  await streamToFile(
    "/test",
    {
      createWritable: async () =>
        new WritableStream({
          write(chunk) {
            chunks.push(...chunk);
          },
        }),
    },
    1000,
  );
  assert.deepEqual(chunks, [1, 2]);
  await assert.rejects(
    streamToFile(
      "/test",
      {
        createWritable: async () => {
          throw new Error("denied");
        },
      },
      1000,
    ),
    /izin folder/,
  );
  assert(cancelled);
});

test("cancelling a pending read releases the source without further writes", async () => {
  const source = new PassThrough();
  const reader = fileBody(source).getReader();
  source.write(Buffer.from("first"));
  const first = await reader.read();
  assert.equal(first.value.toString(), "first");
  const pending = reader.read();
  await reader.cancel();
  assert.equal((await pending).done, true);
  assert(source.destroyed);
});

test("a failed source aborts the transfer instead of completing a partial file", async () => {
  const source = new PassThrough();
  const reader = fileBody(source).getReader();
  const read = reader.read();
  source.destroy(new Error("interrupted"));
  await assert.rejects(read, /interrupted/);
});
