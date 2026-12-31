import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { create } from "../src/app.ts";
import { day } from "../../shared/model.mjs";

test("all four roles enforce read/write permissions and tenant boundaries", async (t) => {
  const app = await create(process.env.TEST_MONGODB_URI);
  const server = app.listen(0);
  t.after(async () => {
    server.close();
    await app.locals.db?.close();
  });
  const base = `http://localhost:${server.address().port}/api`;
  const request = (path, cookie = "", body) =>
    fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { cookie, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  const prefix = randomUUID();
  const password = "fictional-role-test-password";
  const cookie = (r) => r.headers.get("set-cookie").split(";")[0];
  const owner = cookie(
    await request("/register", "", {
      email: `${prefix}@example.invalid`,
      factory: "Role test mill",
      password,
    }),
  );
  const other = cookie(
    await request("/register", "", {
      email: `${prefix}-other@example.invalid`,
      factory: "Other mill",
      password,
    }),
  );
  const members = {};
  const sessions = { Owner: owner };
  for (const role of ["Manager", "Supervisor", "Worker"]) {
    const member = {
      email: `${prefix}-${role.toLowerCase()}@example.invalid`,
      name: role + " Test",
      role,
      password,
    };
    assert.equal((await request("/team", owner, member)).status, 201);
    members[role] = member;
    const login = await request("/login", "", member);
    assert.equal(login.status, 200);
    sessions[role] = cookie(login);
  }
  const date = day();
  const settings = await (await request("/workspace", owner)).json();
  let slot = 0;
  for (const [role, session] of Object.entries(sessions)) {
    const ownerOnly = role === "Owner";
    const workspace = await (await request("/workspace", session)).json();
    assert.equal(workspace.role, role);
    assert.equal(workspace.team.length, ownerOnly ? 3 : 0);
    assert.equal((await request("/" + date, session)).status, 200);
    for (const path of ["/books", "/audit"])
      assert.equal(
        (await request(path, session)).status,
        ownerOnly ? 200 : 403,
        `${role} ${path}`,
      );
    const books = await (await request("/books", owner)).json();
    assert.equal(
      (
        await request("/books", session, {
          kind: "customer",
          name: "Customer " + role,
          address: "Test address",
          gstin: "",
          version: books.version,
        })
      ).status,
      ownerOnly ? 200 : 403,
    );
    assert.equal(
      (await request("/settings", session, settings)).status,
      ["Owner", "Manager"].includes(role) ? 204 : 403,
    );
    if (!ownerOnly) {
      assert.equal(
        (
          await request("/settings", session, {
            ...settings,
            factory: "Unauthorized rename",
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await request("/team", session, {
            ...members.Worker,
            email: `${prefix}-new@example.invalid`,
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await request("/member", session, {
            ...members[role],
            role: "Manager",
          })
        ).status,
        403,
      );
      assert.equal(
        (await request("/member", session, { ...members.Worker, remove: true }))
          .status,
        403,
      );
    }
    assert.equal(
      (
        await request("", session, {
          date,
          slot,
          job: "Test job",
          tenant: "spoof",
          role: "Owner",
        })
      ).status,
      role === "Worker" ? 403 : 201,
    );
    assert.equal(
      (
        await request("/output", session, {
          date,
          slot: 0,
          metres: 120,
          role: "Owner",
        })
      ).status,
      role === "Worker" ? 403 : 204,
    );
    slot++;
  }
  assert.equal(
    (await request("/team", owner, { ...members.Worker, role: "Owner" }))
      .status,
    400,
  );
  assert.equal(
    (await request("/member", other, { ...members.Worker, remove: true }))
      .status,
    404,
  );
  assert.deepEqual(await (await request("/" + date, other)).json(), []);
  assert.equal(
    (await (await request("/books", other)).json()).customers.length,
    0,
  );
  assert.equal(
    (await request("", other, { date, slot: 10, job: "Other tenant only" }))
      .status,
    201,
  );
  assert.equal(
    (await request("/output", sessions.Manager, { date, slot: 10, metres: 9 }))
      .status,
    404,
  );
  // Permissions come from current membership, not stale session roles.
  assert.equal(
    (await request("/member", owner, { ...members.Manager, role: "Worker" }))
      .status,
    204,
  );
  assert.equal(
    (await request("/settings", sessions.Manager, settings)).status,
    403,
  );
  assert.equal(
    (
      await request("", sessions.Manager, {
        date,
        slot: 12,
        job: "After demotion",
      })
    ).status,
    403,
  );
  assert.equal(
    (await request("/member", owner, { ...members.Worker, remove: true }))
      .status,
    204,
  );
  assert.equal((await request("/workspace", sessions.Worker)).status, 401);
  for (const path of ["/workspace", "/books", "/audit", "/" + date])
    assert.equal((await request(path)).status, 401);
});
