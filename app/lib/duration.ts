export function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor(seconds / 60) % 60;
  const secs = Math.floor(seconds % 60)
    .toString()
    .padStart(2, "0");
  const prefix = hours ? hours + ":" + String(mins).padStart(2, "0") : mins;
  return prefix + ":" + secs;
}
