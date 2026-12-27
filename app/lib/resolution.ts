const qualityNames: Record<number, string> = {
  4320: "8K",
  2160: "4K",
  1440: "QHD",
  1080: "Full HD",
  720: "HD",
  480: "SD",
};

// A portrait Short and its landscape equivalent share the same quality tier.
export function resolutionPixels(resolution: string): number {
  const match = /^(\d+)x(\d+)$/.exec(resolution);
  return match ? Math.min(Number(match[1]), Number(match[2])) : 0;
}

export function qualityLabel(pixels: number): string {
  const name = qualityNames[pixels];
  return name ? `${pixels}p (${name})` : `${pixels}p`;
}

export function resolutionLabel(resolution: string): string {
  const pixels = resolutionPixels(resolution);
  return pixels ? qualityLabel(pixels) : resolution;
}
