import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

// experience_operators.role is limited by experience_operators_role_check.
// Every route that writes that table must only use roles the constraint accepts,
// otherwise the insert fails at runtime (as happened with "lead").
const migrationsDir = new URL("../../../supabase/migrations/", import.meta.url);

function allowedRoles() {
  let roles = null;
  for (const file of readdirSync(migrationsDir).filter(f => f.endsWith(".sql")).sort()) {
    const sql = readFileSync(new URL(file, migrationsDir), "utf8");
    const re = /add constraint experience_operators_role_check check \(role in \(([^)]*)\)\)/gi;
    for (const m of sql.matchAll(re)) roles = [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
  }
  return roles;
}

const writers = [
  "../app/api/admin/experiences/create/route.ts",
  "../app/api/operator/collaborations/invite/route.ts",
];

test("role check constraint is found in migrations", () => {
  assert.deepEqual(allowedRoles()?.sort(), ["editor", "participant"]);
});

for (const relativePath of writers) {
  test(`experience_operators roles allowed by the DB constraint: ${relativePath}`, () => {
    const allowed = new Set(allowedRoles());
    const source = readFileSync(new URL(relativePath, import.meta.url), "utf8");
    assert.match(source, /from\("experience_operators"\)\.(upsert|insert)\(/);
    const used = [...source.matchAll(/\brole:([^,}]*)/g)].flatMap(m => [...m[1].matchAll(/"([^"]+)"/g)].map(x => x[1]));
    assert.ok(used.length > 0, "no role literal found");
    for (const role of used) assert.ok(allowed.has(role), `role "${role}" is rejected by experience_operators_role_check`);
  });
}

test("admin wizard marks the proposing operator as editor", () => {
  const source = readFileSync(new URL("../app/api/admin/experiences/create/route.ts", import.meta.url), "utf8");
  assert.match(source, /role:i===0\?"editor":"participant"/);
});
