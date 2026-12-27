import assert from "node:assert/strict";
import { test } from "node:test";
import { resolutionLabel, resolutionPixels } from "../app/lib/resolution.ts";

test("quality labels match the available video resolutions", () => {
  for (const [dimensions, label] of [
    ["7680x4320", "4320p (8K)"],
    ["3840x2160", "2160p (4K)"],
    ["2560x1440", "1440p (QHD)"],
    ["1920x1080", "1080p (Full HD)"],
    ["1280x720", "720p (HD)"],
    ["854x480", "480p (SD)"],
    ["640x360", "360p"],
    ["426x240", "240p"],
    ["256x144", "144p"],
  ]) {
    assert.equal(resolutionLabel(dimensions), label);
  }
});

test("Shorts match the equivalent landscape quality for display and playlists", () => {
  assert.equal(resolutionLabel("1080x1920"), "1080p (Full HD)");
  assert.equal(resolutionPixels("720x1280"), 720);
  assert.equal(resolutionPixels("2160x3840"), 2160);
});

test("nonstandard resolutions and saved audio labels remain readable", () => {
  assert.equal(resolutionLabel("1600x900"), "900p");
  assert.equal(resolutionLabel("MP3"), "MP3");
  assert.equal(resolutionLabel("Audio only (MP3)"), "Audio only (MP3)");
});
