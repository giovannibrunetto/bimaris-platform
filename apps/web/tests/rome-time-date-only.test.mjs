import test from "node:test";
import assert from "node:assert/strict";
import { formatRomeWhen, isRomeMidnight } from "../lib/rome-time.ts";

test("date-only events (00:00 in Rome) are shown without a time", () => {
  assert.equal(isRomeMidnight("2027-01-28T23:00:00Z"), true);
  assert.equal(formatRomeWhen("2027-01-28T23:00:00Z", { dateStyle: "full", timeStyle: "short" }), "venerdì 29 gennaio 2027");
  assert.equal(formatRomeWhen("2027-08-05T22:00:00Z", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }), "ven 06 ago");
});

test("events with a time keep it", () => {
  assert.equal(isRomeMidnight("2026-12-11T15:00:00Z"), false);
  assert.match(formatRomeWhen("2026-12-11T15:00:00Z", { dateStyle: "full", timeStyle: "short" }), /venerdì 11 dicembre 2026.*16:00/);
});
