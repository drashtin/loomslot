import { create } from "../src/app.ts";
import { day } from "../../shared/model.mjs";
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
  const health = await fetch(
    "http://localhost:" + server.address().port + "/healthz",
  );
  assert.deepEqual(await health.json(), {
    storage: process.env.TEST_MONGODB_URI ? "mongodb" : "memory",
  });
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
  assert.equal((await request("/books", staff)).status, 403);
  assert.equal((await request("/books", staff, {})).status, 403);
  let version = 0;
  const add = async (body, status = 200) => {
    const r = await request("/books", a, { ...body, version });
    assert.equal(r.status, status);
    if (status === 200) {
      const b = await r.json();
      assert.equal(b.version, ++version);
      return b;
    }
  };
  await add({ kind: "customer", name: "Test", address: "Surat", gstin: "" });
  assert.equal(
    (
      await request("/books", a, {
        kind: "expense",
        item: "Power",
        amount: 100,
        date,
        version: 0,
      })
    ).status,
    409,
  );
  await add({
    kind: "order",
    customer: 1,
    hsn: "5208",
    item: "Denim",
    price: 50,
    qty: 20,
    due: date,
    tax: 5,
    inter: false,
  });
  await add({ kind: "stage", id: 1, stage: "Delivered" });
  await add({ kind: "stock", date, item: "Cotton", kg: 5 });
  await add({ kind: "stock", date, item: "cotton", kg: -6 }, 400);
  await add({ kind: "expense", date, item: "Yarn", amount: 12.5 });
  const mark = {
    kind: "attendance",
    email: worker.email,
    date,
    units: 1,
    rate: 800,
  };
  await add(mark);
  const result = await add({ ...mark, units: 0.5 });
  assert.equal(result.attendance.length, 1);
  assert.equal(result.attendance[0].units, 0.5);
  assert.equal(result.orders[0].stage, "Delivered");
  assert.equal((await (await request("/books", b)).json()).version, 0);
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
  const forgot = await request("/forgot-password", "", { email: owner.email });
  assert.equal(forgot.status, 200);
  const recovery = await forgot.json();
  const resetToken = recovery.resetToken;
  const missingRecovery = await request("/forgot-password", "", { email: "missing-account@example.invalid" });
  assert.equal(missingRecovery.status, forgot.status);
  assert.deepEqual(await missingRecovery.json(), { message: recovery.message });
  assert.equal(
    (await request("/reset-password", "", {
      email: owner.email,
      token: resetToken,
      password: "new-owner-pass",
    })).status,
    204,
  );
  const fresh = await request("/login", "", { ...owner, password: "new-owner-pass" });
  const freshCookie = cookie(fresh);
  assert.equal(fresh.status, 200);
  assert.equal((await request("/resend-verification", "", { email: owner.email })).status, 204);
  assert.equal((await request("/reset-password", "", {
    email: owner.email,
    token: resetToken,
    password: "another-pass",
  })).status, 400);
  assert.equal((await request("/logout", freshCookie, {})).status, 204);
  assert.equal((await request("/workspace", freshCookie)).status, 401);
  assert.equal((await request("/login", "", { ...owner, password: "new-owner-pass" })).status, 200);
});
