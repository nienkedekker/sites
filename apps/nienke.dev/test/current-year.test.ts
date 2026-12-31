import { test } from "node:test";
import assert from "node:assert/strict";
import { currentYear } from "../src/lib/current-year.ts";

test("currentYear turns over at midnight in Amsterdam", () => {
  assert.equal(currentYear(new Date("2026-12-31T22:59:59Z")), "2026");
  assert.equal(currentYear(new Date("2026-12-31T23:00:00Z")), "2027");
});
