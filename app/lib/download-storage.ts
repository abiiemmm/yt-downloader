import { lstat, readdir, statfs } from "node:fs/promises";
import { join } from "node:path";

const reserveBytes = 1_000_000_000;

export async function checkStorage(dir: string, maxBytes: number) {
  const { bavail, bsize } = await statfs(/* turbopackIgnore: true */ dir);
  if (bavail * bsize < reserveBytes) throw new Error("ENOSPC");

  // Inputs coexist with the merged output. Bound partial files even when
  // the remote source doesn't provide a reliable Content-Length.
  let total = 0;
  const names = await readdir(/* turbopackIgnore: true */ dir);
  for (const name of names) {
    const stat = await lstat(/* turbopackIgnore: true */ join(dir, name)).catch((error) => {
      if (error.code !== "ENOENT") throw error; // A fragment may already have been merged.
    });
    if (!stat) continue;
    if (!stat.isFile()) throw new Error("Unexpected temporary file");
    total += stat.size;
    if (stat.size > maxBytes || total > 2 * maxBytes) throw new Error("Larger than max-filesize");
  }
}

export async function verifyOutput(filePath: string, maxBytes: number) {
  const file = await lstat(/* turbopackIgnore: true */ filePath).catch(() => null);
  if (!file?.isFile() || file.size === 0) throw new Error("Missing output");
  if (file.size > maxBytes) throw new Error("Larger than max-filesize");
}
