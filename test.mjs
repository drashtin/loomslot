import { create } from "./server.ts";
import { day } from "./model.mjs";
import test from "node:test";
import assert from "node:assert/strict";
test("owner authentication, isolation and reservation conflicts", async (t) => {
  const server = (await create()).listen(0);
  t.after(() => server.close());
  const request = (path, cookie = "", body) =>
    fetch("http://localhost:" + server.address().port + "/api" + path, {
      method: body ? "POST" : "GET",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify(body),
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
  assert.equal((await request("/logout", a, {})).status, 204);
});
