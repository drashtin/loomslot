import test from "node:test";
import assert from "node:assert/strict";
import { create } from "../src/app.ts";
import { pages, allowed, authPaths } from "../../client/src/routes/paths.ts";
test("direct browser routes serve the app without masking API or asset errors", async (t) => {
  const app = await create();
  const server = app.listen(0);
  t.after(() => server.close());
  const base = `http://localhost:${server.address().port}`;
  for (const path of [
    ...pages.map((p) => p.path),
    ...Object.values(authPaths),
    "/missing-page",
  ]) {
    const response = await fetch(base + path, {
      headers: { accept: "text/html" },
    });
    assert.equal(response.status, 200, path);
    assert.match(await response.text(), /id="root"/, path);
  }
  for (const path of ["/api/unknown/path", "/assets/missing.js"]) {
    const response = await fetch(base + path, {
      headers: { accept: "text/html" },
    });
    assert.equal(response.status, path.startsWith("/api/") ? 401 : 404);
    assert.doesNotMatch(await response.text(), /id="root"/);
  }
});
test("route access matches factory roles", () => {
  for (const role of ["Owner", "Manager", "Supervisor", "Worker"]) {
    assert.equal(allowed("/production", role), true);
    assert.equal(allowed("/team", role), role === "Owner");
    assert.equal(allowed("/orders", role), role === "Owner");
    assert.equal(
      allowed("/factory", role),
      ["Owner", "Manager"].includes(role),
    );
    assert.equal(allowed("/missing", role), false);
  }
});
