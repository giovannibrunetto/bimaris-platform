import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as ts from "typescript";

// «Pubblica tutti»: runs the real route with local fakes only (no network, no database).
const js = ts.transpileModule(readFileSync(new URL("../app/api/admin/events/publish-all/route.ts", import.meta.url), "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const origin = "https://preview.example.test";
const id = (n) => `${String(n).repeat(8)}-1111-4111-8111-111111111111`;
const future = new Date(Date.now() + 7 * 864e5).toISOString();
const past = new Date(Date.now() - 864e5).toISOString();

async function invoke(events, ids) {
  const updates = [];
  const rpcs = [];
  const db = {
    from: () => ({
      select: () => ({ in: async (_f, wanted) => ({ data: events.filter(e => wanted.includes(e.id)), error: null }) }),
      update(payload) {
        const q = { eqs: [], eq(f, v) { this.eqs.push([f, v]); return this; }, async select() { updates.push({ payload, eqs: this.eqs }); return { data: [{}], error: null }; } };
        return q;
      },
    }),
    rpc: async (name, args) => { rpcs.push([name, args]); return { data: "published", error: null }; },
  };
  const mocks = (name) => {
    if (name === "next/server") return { NextResponse: { redirect: (location, status) => ({ status, location: String(location) }) } };
    if (name === "@/lib/admin-request-origin") return { rejectCrossSiteAdminMutation: () => null };
    if (name === "@/lib/admin-mfa-guard") return { getVerifiedSuperAdmin: async () => ({ userId: "admin-1" }) };
    if (name === "@/lib/supabase/server") return { createServiceClient: () => db };
    throw Error("Unexpected import: " + name);
  };
  const mod = { exports: {} };
  new Function("require", "module", "exports", js)(mocks, mod, mod.exports);
  const body = new URLSearchParams();
  for (const v of ids) body.append("id", v);
  const result = await mod.exports.POST(new Request(origin + "/api/admin/events/publish-all", { method: "POST", body }));
  return { result, updates, rpcs };
}

const base = { verification_status: "pending", published: false, starts_at: future, ends_at: null, metadata: {} };

test("publishes only the listed, still pending, upcoming events without warnings", async () => {
  const events = [
    { ...base, id: id(1), source_type: "admin" },
    { ...base, id: id(2), source_type: "mai" },
    { ...base, id: id(3), source_type: "mai", metadata: { mai_possible_duplicates: [{}] } },
    { ...base, id: id(4), source_type: "admin", starts_at: past },
    { ...base, id: id(5), source_type: "admin", published: true, verification_status: "verified" },
    { ...base, id: id(6), source_type: "admin" },
  ];
  const { result, updates, rpcs } = await invoke(events, [id(1), id(2), id(3), id(4), id(5), "not-a-uuid"]);
  assert.equal(result.status, 303);
  assert.match(result.location, /pubblicati=2&saltati=3&errori=0/);
  assert.equal(updates.length, 1);
  assert.deepEqual(updates[0].eqs, [["id", id(1)], ["verification_status", "pending"], ["published", false]]);
  assert.equal(updates[0].payload.published, true);
  assert.deepEqual(rpcs, [["mai_approve_publish_event", { p_id: id(2), p_actor: "admin-1" }]]);
});

test("no valid ids: nothing is touched", async () => {
  const { result, updates, rpcs } = await invoke([], ["x"]);
  assert.match(result.location, /status=invalid/);
  assert.equal(updates.length + rpcs.length, 0);
});
