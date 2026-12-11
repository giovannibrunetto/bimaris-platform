import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMaiSourceForm, validMaiUrl, newMaiSourceId, normalizeSiteAddress, isPublicIPv4, maiHealth } from "../lib/mai-sources.ts";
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

test("«Aggiungi un sito»: only the address, made https, public sites only", () => {
  assert.equal(normalizeSiteAddress("www.teatrodimessina.it/eventi"), "https://www.teatrodimessina.it/eventi");
  assert.equal(normalizeSiteAddress("  http://a.it/x#top "), "https://a.it/x");
  assert.equal(normalizeSiteAddress("https://A.it"), "https://a.it/");
  for (const bad of ["", "ftp://a.it/", "javascript:alert(1)", "localhost", "https://localhost/", "a b.it", "https://u:p@a.it/", "https://a.it:8080/", "192.168.1.1", "https://x.internal/"]) assert.equal(normalizeSiteAddress(bad), null, bad);
});
test("only public IPv4 addresses are accepted", () => {
  for (const ok of ["93.184.216.34", "8.8.8.8", "151.101.1.1"]) assert.equal(isPublicIPv4(ok), true, ok);
  for (const bad of ["10.0.0.1", "127.0.0.1", "169.254.169.254", "172.16.0.1", "172.31.255.255", "192.168.0.1", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255", "198.18.0.1", "1.2.3", "::1", "300.1.1.1"]) assert.equal(isPublicIPv4(bad), false, bad);
});
test("a site added from the panel shows «in prova» until it gives events", () => {
  const base = { enabled: true, authorization_status: "authorized", origin: "admin", qualification_status: "not_qualified", last_status: null, last_error: null, frequency_hours: 24 };
  assert.match(maiHealth({ ...base, last_run_at: null }).text, /In prova: sarà letta/);
  assert.match(maiHealth({ ...base, last_run_at: new Date().toISOString() }).text, /In prova: letta/);
  assert.equal(maiHealth({ ...base, qualification_status: "qualified_real", last_run_at: new Date().toISOString(), last_status: "completed" }).tone, "ok");
});
test("source id route param is decoded once", async () => {
  const { maiSourceIdParam } = await import("../lib/mai-sources.ts");
  assert.equal(maiSourceIdParam("ADMIN%3Abakeca.it"), "ADMIN:bakeca.it");
  assert.equal(maiSourceIdParam("ADMIN:bakeca.it"), "ADMIN:bakeca.it");
  assert.equal(maiSourceIdParam("bad%E0"), "bad%E0");
});
