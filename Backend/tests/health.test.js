import assert from "node:assert/strict";
import test from "node:test";
import { app } from "../src/app.js";

test("GET /api/health reports service status without database credentials", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/health`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.data.service, "Fun2Learn Backend");
  assert.ok(["ok", "degraded"].includes(body.data.status));
  assert.ok(typeof body.data.timestamp === "string");
  assert.doesNotMatch(JSON.stringify(body), /DATABASE_URL|postgresql:\/\//);
});

test("unknown API routes use the centralized not-found response", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/unknown`);
  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.success, false);
  assert.equal(body.error.code, "NOT_FOUND");
  assert.equal(typeof body.error.requestId, "string");
});

test("malformed JSON uses a safe 400 response", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/health`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{",
  });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.error.code, "INVALID_JSON");
});

test("disallowed CORS origin uses a safe 403 response", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/health`, {
    headers: { Origin: "https://unapproved.example" },
  });
  const body = await response.json();

  assert.equal(response.status, 403);
  assert.equal(body.error.code, "CORS_ORIGIN_DENIED");
  assert.equal(typeof body.error.requestId, "string");
});
