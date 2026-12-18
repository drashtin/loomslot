import { create } from "./server.ts";
import { day } from "./model.mjs";
import test from "node:test";
import assert from "node:assert/strict";
test("owner authentication, isolation and reservation conflicts", async (t) => {
  const app = await create(process.env.TEST_MONGODB_URI);
  const server = app.listen(0);
  t.after(async () => {
    await app.locals.db?.close();
  });
  t.after(() => server.close());
  const request = (path, cookie = "", body) =>
    fetch("http://localhost:" + server.address().port + "/api" + path, {
      method: body ? "POST" : "GET",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  const health = await fetch("http://localhost:" + server.address().port + "/healthz");
  assert.deepEqual(await health.json(), { storage: process.env.TEST_MONGODB_URI ? "mongodb" : "memory" });
  const owner = {
    factory: "Mill A",
    email: "a@example.com",
    password: "example-pass",
  };
  const cookie = (r) => r.headers.get("set-cookie").split(";")[0];
  const a = cookie(await request("/register", "", owner));
  const b = cookie(
    await request("/register", "", {
      ...owner,
      email: "b@example.com",
      factory: "Mill B",
    }),
  );
  assert.equal(
    (await request("/login", "", { ...owner, password: "incorrect123" }))
      .status,
    401,
  );
  assert.equal((await request("/login", "", owner)).status, 200);
  const date = day();
  assert.equal((await request("/" + date)).status, 401);
  const reserve = async (c) =>
    (await request("", c, { date, slot: 1, job: "Silk", tenant: "spoof" }))
      .status;
  assert.deepEqual(
    (await Promise.all([reserve(a), reserve(a)])).sort(),
    [201, 409],
  );
  assert.deepEqual(await (await request("/" + date, b)).json(), []);
  assert.equal(await reserve(b), 201);
  const worker = {
    name: "Arun",
    role: "Worker",
    email: "staff@example.org",
    password: "demo-staff-pass",
  };
  assert.equal((await request("/team", a, worker)).status, 201);
  const staff = cookie(await request("/login", "", worker));
  assert.equal(await reserve(staff), 403);
  const output = { date, slot: 1, metres: 120 };
  assert.equal((await request("/output", staff, output)).status, 403);
  assert.equal((await request("/member", b, worker)).status, 404);
  assert.equal(
    (await request("/member", a, { ...worker, role: "Supervisor" })).status,
    204,
  );
  assert.equal((await request("/output", staff, output)).status, 204);
  assert.equal((await (await request("/" + date, a)).json())[0].metres, 120);
  assert.equal(
    (await (await request("/" + date, b)).json())[0].metres,
    undefined,
  );
  const info = await (await request("/workspace", a)).json();
  info.looms.push({ name: "Loom 7", status: "Maintenance" });
  assert.equal((await request("/settings", staff, info)).status, 403);
  assert.equal((await request("/settings", a, info)).status, 204);
  assert.equal(
    (await request("", a, { date, slot: 18, job: "Test" })).status,
    409,
  );
  info.looms[6].status = "Ready";
  assert.equal((await request("/settings", a, info)).status, 204);
  assert.equal(
    (await request("", a, { date, slot: 18, job: "Test" })).status,
    201,
  );
  assert.equal(
    (await request("/member", a, { ...worker, remove: true })).status,
    204,
  );
  assert.equal((await request("/workspace", staff)).status, 401);
  assert.equal((await request("/logout", a, {})).status, 204);
});
