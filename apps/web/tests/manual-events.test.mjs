import test from "node:test";
import assert from "node:assert/strict";
import { validateManualEvent, readManualEventsCsv, parseCsv, possibleDuplicates, parseItalianDate, parseItalianPrice, MANUAL_CSV_TEMPLATE } from "../lib/manual-events.ts";

const today = "2026-12-09";

test("a complete appointment is accepted and stored in Rome time", () => {
  const r = validateManualEvent({ titolo: "Concerto di Natale", data_inizio: "20/12/2026", ora_inizio: "21:00", luogo: "Teatro Vittorio Emanuele", comune: "Messina", prezzo: "10,50", link: "www.esempio.it/concerto" }, today);
  assert.equal(r.ok, true);
  assert.equal(r.value.starts_at, "2026-12-20T20:00:00.000Z");
  assert.equal(r.value.start_precision, "datetime");
  assert.equal(r.value.price_eur, 10.5);
  assert.equal(r.value.source_url, "https://www.esempio.it/concerto");
  assert.equal(r.value.location, "Teatro Vittorio Emanuele, Messina");
});

test("date-only and multi-day appointments", () => {
  const r = validateManualEvent({ titolo: "Mercatino", data_inizio: "2026-12-19", data_fine: "20/12/2026", comune: "Messina", prezzo: "gratuito" }, today);
  assert.equal(r.ok, true);
  assert.equal(r.value.start_precision, "date");
  assert.equal(r.value.price_eur, 0);
  assert.ok(r.value.ends_at > r.value.starts_at);
});

test("every problem is explained in Italian, without blocking on the first one", () => {
  const r = validateManualEvent({ titolo: "", data_inizio: "31/02/2026", ora_inizio: "25:00", prezzo: "tanto", link: "javascript:alert(1)" }, today);
  assert.equal(r.ok, false);
  assert.equal(r.errors.length, 5);
  assert.match(r.errors.join(" "), /Manca il titolo/);
  assert.match(r.errors.join(" "), /GG\/MM\/AAAA/);
});

test("past dates and end before start are refused", () => {
  assert.match(validateManualEvent({ titolo: "Vecchio", data_inizio: "01/12/2026" }, today).errors[0], /già passata/);
  assert.match(validateManualEvent({ titolo: "Al contrario", data_inizio: "20/12/2026", ora_inizio: "21:00", ora_fine: "20:00" }, today).errors[0], /precedente/);
});

test("CSV from Italian Excel (semicolon, quotes, BOM) is read; invalid rows do not block valid ones", () => {
  const csv = "﻿Titolo;Data;Ora;Luogo\r\n\"Concerto; jazz\";20/12/2026;21:00;\"Piazza \"\"Duomo\"\"\"\r\nSenza data;;;\r\n";
  const read = readManualEventsCsv(csv);
  assert.equal(read.ok, true);
  assert.equal(read.rows.length, 2);
  assert.equal(read.rows[0].titolo, "Concerto; jazz");
  assert.equal(read.rows[0].luogo, 'Piazza "Duomo"');
  const results = read.rows.map(r => validateManualEvent(r, today));
  assert.deepEqual(results.map(r => r.ok), [true, false]);
});

test("the downloadable template is itself valid", () => {
  const read = readManualEventsCsv(MANUAL_CSV_TEMPLATE);
  assert.equal(read.ok, true);
  assert.ok(read.rows.every(r => validateManualEvent(r, today).ok));
});

test("CSV without the required header gets a clear message", () => {
  const read = readManualEventsCsv("nome evento,quando\nA,B\n");
  assert.equal(read.ok, false);
  assert.match(read.error, /titolo/);
  assert.deepEqual(parseCsv("a,b\n1,2\n"), [["a", "b"], ["1", "2"]]);
});

test("possible duplicates: same Rome day and a distinctive word in common", () => {
  const existing = [
    { id: "1", title: "Concerto Gospel al Vittorio", starts_at: "2026-12-20T19:30:00Z", verification_status: "pending", published: false, source_label: "MAI" },
    { id: "2", title: "Gospel in piazza", starts_at: "2026-12-21T19:30:00Z", verification_status: "verified", published: true, source_label: null },
  ];
  const dups = possibleDuplicates({ title: "Gospel di Natale", starts_at: "2026-12-20T20:00:00.000Z" }, existing);
  assert.deepEqual(dups.map(d => d.id), ["1"]);
});

test("date and price parsers", () => {
  assert.equal(parseItalianDate("5/1/27"), "2027-01-05");
  assert.equal(parseItalianDate("29/02/2027"), null);
  assert.equal(parseItalianPrice("€ 12"), 12);
  assert.equal(parseItalianPrice("ingresso libero"), 0);
});
