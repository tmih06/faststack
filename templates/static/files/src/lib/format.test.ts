import { describe, expect, test } from "vite-plus/test";

import { isoDay, readingTimeMinutes } from "./format";

describe("content formatting", () => {
  test("formats dates as stable ISO days", () => {
    expect(isoDay(new Date("2026-12-08T10:30:00.000Z"))).toBe("2026-12-08");
  });

  test("estimates reading time with a one minute floor", () => {
    expect(readingTimeMinutes("short note")).toBe(1);
    expect(readingTimeMinutes(`${"word ".repeat(420)}end`)).toBe(3);
  });
});
