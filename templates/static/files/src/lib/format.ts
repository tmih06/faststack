export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function readingTimeMinutes(body: string): number {
  const words = body.trim().split(/\s+/).filter(Boolean).length;

  return Math.max(1, Math.ceil(words / 190));
}
