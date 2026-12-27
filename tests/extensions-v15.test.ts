import { describe, it, expect } from "bun:test";
import { auditAntiSlopCopy } from "../packages/emdash-seo/src/index.js";

describe("AntiSlop smoke check", () => {
  it("returns clean report for direct copy", () => {
    const res = auditAntiSlopCopy(
      "Edge rendering compiles head metadata in 0.08ms.",
    );
    expect(res.clean).toBe(true);
  });
});
