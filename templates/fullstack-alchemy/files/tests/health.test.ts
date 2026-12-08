import { describe, expect, test } from "bun:test";
import { decodeHealthResponse } from "../shared/health";

describe("health contract", () => {
  test("decodes the worker response shape", () => {
    const health = decodeHealthResponse({ ok: true, worker: "alchemy" });

    expect(health.ok).toBe(true);
    expect(health.worker).toBe("alchemy");
  });

  test("rejects malformed responses", () => {
    expect(() => decodeHealthResponse({ ok: "yes", worker: "alchemy" })).toThrow();
    expect(() => decodeHealthResponse(null)).toThrow();
  });
});
