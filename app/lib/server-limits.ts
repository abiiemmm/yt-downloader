import { parseDownloadLimits } from "@/app/lib/download-limits";

export function getDownloadLimits() {
  return parseDownloadLimits(process.env.MAX_DOWNLOAD_GB, process.env.DOWNLOAD_TIMEOUT_MINUTES);
}
