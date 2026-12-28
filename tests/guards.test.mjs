import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { parseYouTubeUrl, formatIdPattern } from "../app/lib/validate-url.ts";
import { readInput } from "../app/lib/request.ts";
import { rateLimit, getClientIp } from "../app/lib/rate-limit.ts";
import { buildFilename } from "../app/lib/save-file.ts";
import { createJob, updateJob, getJob, deleteJob } from "../app/lib/download-jobs.ts";
import { downloadError } from "../app/lib/ytdlp.ts";

const id = "abcdEF_12-3";
const url = "https://www.youtube.com/watch?v=" + id;

test("canonical video links drop tracking parameters and playlist context", () => {
  for (const link of [
    url + "&list=PL123456789&si=example",
    "youtu.be/" + id + "?t=20",
    "https://m.youtube.com/shorts/" + id,
    "http://music.youtube.com/watch?v=" + id,
    "https://www.youtube-nocookie.com/embed/" + id,
  ]) {
    assert.deepEqual(parseYouTubeUrl(link), { type: "video", id, url });
  }
});

test("playlist URLs keep only the list ID", () => {
  const link = "https://www.youtube.com/playlist?list=PL0123456789";
  assert.equal(parseYouTubeUrl(link + "&index=1").url, link);
  assert.equal(parseYouTubeUrl(link).type, "playlist");
});

test("rejects malformed URLs, credentials, ports and unrelated paths", () => {
  for (const value of [
    null,
    {},
    1,
    "",
    "ftp://youtu.be/" + id,
    "https://user@youtu.be/" + id,
    "https://youtube.com:9000/watch?v=" + id,
    "youtube.com.example/watch?v=" + id,
    "https://youtube.com/redirect?v=" + id,
    "youtu.be/short",
    "youtu.be/" + id + "/extra",
    "https://youtube.com/watch?v=abcdefghij%2F",
    url + "a".repeat(2048),
  ])
    assert.equal(parseYouTubeUrl(value), null);
});

test("video format IDs do not accept arbitrary selectors", () => {
  for (const value of ["18", "137", "251-1"]) assert(formatIdPattern.test(value));
  for (const value of ["all", "best", "18+137", "22/18", "--help", ""])
    assert(!formatIdPattern.test(value));
});

function input(body, headers = {}) {
  return readInput(
    new Request("http://localhost/api/info", {
      method: "POST",
      body,
      headers: { "content-type": "application/json", host: "localhost", ...headers },
    }),
  );
}

test("accepts JSON objects only and enforces the byte limit without Content-Length", async () => {
  assert.deepEqual(await input(JSON.stringify({ url })), { url });
  for (const body of ["[]", "null", "{", "12", ""]) assert.equal((await input(body)).status, 400);
  assert.equal((await input("{}", { "content-type": "text/plain" })).status, 415);
  assert.equal((await input(JSON.stringify({ url: "é".repeat(4096) }))).status, 413);
  assert.equal((await input("{}", { "content-length": "9999" })).status, 413);
});

test("rejects other browser origins", async () => {
  assert.equal((await input("{}", { origin: "https://example.org" })).status, 403);
  assert.equal((await input("{}", { "sec-fetch-site": "cross-site" })).status, 403);
  assert.deepEqual(await input("{}", { origin: "http://localhost" }), {});
});

test("rate limits return the remaining cooldown and ignore untrusted proxy headers", () => {
  const old = process.env.TRUST_PROXY_HEADERS;
  try {
    delete process.env.TRUST_PROXY_HEADERS;
    const req = new Request(url, { headers: { "x-forwarded-for": "192.0.2.1" } });
    assert.equal(getClientIp(req), "unknown");
    process.env.TRUST_PROXY_HEADERS = "true";
    assert.equal(getClientIp(req), "192.0.2.1");
    assert.equal(rateLimit("test", 1, 30_000), 0);
    assert.equal(rateLimit("test", 1, 30_000), 30);
  } finally {
    if (old === undefined) delete process.env.TRUST_PROXY_HEADERS;
    else process.env.TRUST_PROXY_HEADERS = old;
  }
});

test("file names preserve literal titles and safe extensions", () => {
  const name = (title) => buildFilename("{title}.{ext}", { title, resolution: "720p", ext: "mp4" });
  assert.equal(name("$& {ext}"), "$& {ext}.mp4");
  assert.equal(name("CON"), "_CON.mp4");
  assert.equal(name("a/b:c"), "a-b-c.mp4");
  assert(Buffer.byteLength(name("🎥".repeat(120))) < 255);
});

test("internal command output stays private", () => {
  const message = downloadError(new Error("failed to read /private/path/secret"));
  assert(!message.includes("secret"));
});

test("isolated jobs limit concurrency, report completion and clean up directories", async () => {
  const start = (id) =>
    createJob(id, { maxBytes: 10_000_000_000, timeoutMs: 7_200_000 }, "attachment");
  const a = start("a"),
    b = start("b");
  try {
    assert.notEqual(a.dir, b.dir);
    assert.equal(start("c"), null);
    const events = [];
    a.listeners.add((event) => events.push(event.status));
    updateJob("a", { status: "downloading", percent: 20 });
    updateJob("a", { status: "done", percent: 100 });
    assert.deepEqual(events, ["downloading", "done"]);
    assert.equal(getJob("a").percent, 100);
  } finally {
    deleteJob("a");
    deleteJob("b");
    deleteJob("c");
  }
  for (let i = 0; i < 50 && existsSync(a.dir); i++) await sleep(20);
  assert.equal(existsSync(a.dir), false);
});
