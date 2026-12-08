import { describe, expect, test } from "bun:test";
import { greeting } from "../src/greeter";

describe("greeting", () => {
  test("greets a supplied name", () => {
    expect(greeting({ name: "faststack" })).toBe("Hello, faststack!");
  });

  test("falls back to world and can shout", () => {
    expect(greeting({ name: " ", shout: true })).toBe("HELLO, WORLD!");
  });
});
