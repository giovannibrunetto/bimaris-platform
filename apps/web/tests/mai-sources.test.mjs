import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMaiSourceForm, validMaiUrl, newMaiSourceId } from "../lib/mai-sources.ts";
import { romeLocalToIso } from "../lib/rome-time.ts";

const form = (o) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

test("only public https URLs are accepted", () => {
  assert.equal(validMaiUrl("https://www.associazionepfm.it/escursioni/events/"), "https://www.associazionepfm.it/escursioni/events/");
  for (const bad of ["http://a.it/", "https://user:pw@a.it/", "https://a.it:8443/", "https://localhost/", "https://x.internal/", "https://a.it/#x", "ftp://a.it/"]) assert.equal(validMaiUrl(bad), null, bad);
});
test("new admin source gets a stable id and stays disabled unless authorized", () => {
  assert.equal(newMaiSourceId("https://www.comune.messina.it/eventi"), "ADMIN:comune.messina.it");
  const ok = parseMaiSourceForm(form({ name: "Comune", url: "https://www.comune.messina.it/eventi", family: "ics", frequency_hours: "24" }));
  assert.ok(ok.ok); assert.equal(ok.value.enabled, false); assert.equal(ok.value.authorization_status, "not_authorized");
  const refused = parseMaiSourceForm(form({ name: "Comune", url: "https://www.comune.messina.it/eventi", enabled: "on" }));
  assert.deepEqual(refused, { ok: false, error: "enabled_requires_authorization" });
  assert.equal(parseMaiSourceForm(form({ name: "X", url: "https://a.it/" })).ok, false);
  assert.equal(parseMaiSourceForm(form({ name: "Comune", url: "https://a.it/", family: "scraper" })).error, "family");
  assert.equal(parseMaiSourceForm(form({ name: "Comune", url: "https://a.it/", frequency_hours: "1" })).error, "frequency");
});
test("Rome local time conversion handles CET and CEST", () => {
  assert.equal(romeLocalToIso("2026-12-13T08:30"), "2026-12-13T07:30:00.000Z");
  assert.equal(romeLocalToIso("2027-07-01T20:00"), "2027-07-01T18:00:00.000Z");
  assert.equal(romeLocalToIso("13/12/2026"), null);
});
