import assert from "node:assert/strict";
import test from "node:test";
import argon2 from "argon2";
import { registerSchema, loginSchema } from "../src/services/authService.js";
import { requireRole, requireStudentAccess } from "../src/middleware/auth.js";
import { env } from "../src/config/env.js";
import { DemoAuthProvider } from "../src/auth/providers/demoAuthProvider.js";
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

test("Argon2id password hashes verify and reject wrong passwords", async () => {
  const hash = await argon2.hash("StrongPass!123", { type: argon2.argon2id });
  assert.equal(await argon2.verify(hash, "StrongPass!123"), true);
  assert.equal(await argon2.verify(hash, "WrongPass!123"), false);
  assert.doesNotMatch(hash, /StrongPass/);
});

test("registration rejects weak passwords and duplicate confirmation mismatch", () => {
  const weak = registerSchema.safeParse({
    fullName: "Student One",
    email: "STUDENT@example.com",
    password: "weak",
    confirmPassword: "weak",
  });
  assert.equal(weak.success, false);

  const mismatch = registerSchema.safeParse({
    fullName: "Student One",
    email: "student@example.com",
    password: "StrongPass!123",
    confirmPassword: "Different!123",
  });
  assert.equal(mismatch.success, false);
});

test("login validation normalizes email shape", () => {
  const parsed = loginSchema.safeParse({ email: "  STUDENT@example.com ", password: "notstored" });
  assert.equal(parsed.success, true);
  assert.equal(parsed.data.email, "student@example.com");
});

test("GET /api/auth/me rejects unauthenticated requests", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/me`);
  const body = await response.json();
  assert.equal(response.status, 401);
  assert.equal(body.error.code, "UNAUTHORIZED");
});

test("roadmap progress and roadmap administration remain protected in login-free mode", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const address = server.address();
  const progressResponse = await fetch(`http://127.0.0.1:${address.port}/api/roadmap/progress`);
  const adminResponse = await fetch(`http://127.0.0.1:${address.port}/api/admin/roadmap/nodes`);
  const progressWriteResponse = await fetch(`http://127.0.0.1:${address.port}/api/roadmap/nodes/00000000-0000-4000-8000-000000000000/progress`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "IN_PROGRESS" }),
  });

  assert.equal(progressResponse.status, 401);
  assert.equal((await progressResponse.json()).error.code, "UNAUTHORIZED");
  assert.equal(adminResponse.status, 401);
  assert.equal((await adminResponse.json()).error.code, "UNAUTHORIZED");
  assert.equal(progressWriteResponse.status, 401);
  assert.equal((await progressWriteResponse.json()).error.code, "UNAUTHORIZED");
});

test("state-changing auth routes require CSRF", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "student@example.com", password: "StrongPass!123" }),
  });
  const body = await response.json();
  assert.equal(response.status, 403);
  assert.equal(body.error.code, "CSRF_INVALID");
});

test("GET /api/auth/csrf returns a token and cookie", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/csrf`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(typeof body.data.csrfToken, "string");
  assert.match(response.headers.get("set-cookie"), /fun2learn_csrf=/);
});

test("requireRole rejects STUDENT on ADMIN-only access", () => {
  const middleware = requireRole("ADMIN");
  assert.throws(
    () => middleware({ user: { role: "STUDENT" } }, {}, () => {}),
    (error) => error.statusCode === 403 && error.code === "FORBIDDEN",
  );
});

test("student feature access permits anonymous requests when AUTH_REQUIRED is false", () => {
  const { AUTH_REQUIRED } = env;
  env.AUTH_REQUIRED = false;
  let continued = false;
  requireStudentAccess({}, {}, () => { continued = true; });
  env.AUTH_REQUIRED = AUTH_REQUIRED;
  assert.equal(continued, true);
});

test("student feature access still requires a student session when AUTH_REQUIRED is true", () => {
  const { AUTH_REQUIRED } = env;
  env.AUTH_REQUIRED = true;
  assert.throws(
    () => requireStudentAccess({}, {}, () => {}),
    (error) => error.statusCode === 401 && error.code === "UNAUTHORIZED",
  );
  env.AUTH_REQUIRED = AUTH_REQUIRED;
});

test("unimplemented student API paths are not mistaken for anonymous success", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/v1/dashboard`);
  const body = await response.json();
  assert.equal(response.status, 404);
  assert.equal(body.error.code, "NOT_FOUND");
});

test("demo login rejects credentials safely", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const address = server.address();
  const csrf = await fetch(`http://127.0.0.1:${address.port}/api/auth/csrf`);
  const csrfBody = await csrf.json();
  const setCookie = csrf.headers.get("set-cookie");
  const cookie = setCookie?.split(";")[0];

  const response = await fetch(`http://127.0.0.1:${address.port}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Cookie": cookie,
      "X-CSRF-Token": csrfBody.data.csrfToken,
    },
    body: JSON.stringify({ email: "student@example.com", password: "StrongPass!123" }),
  });
  const body = await response.json();
  assert.equal(response.status, 401);
  assert.equal(body.error.code, "INVALID_CREDENTIALS");
});

test("demo provider accepts matching credentials and rejects wrong credentials", async () => {
  env.DEMO_STUDENT_EMAIL = "student@placepro.edu";
  env.DEMO_STUDENT_PASSWORD = "TestOnly-Password!123";
  env.DEMO_STUDENT_EXTERNAL_ID = "test-demo-student";
  env.DEMO_STUDENT_NAME = "Test Student";
  const provider = new DemoAuthProvider();
  const identity = await provider.authenticate({
    email: "STUDENT@PLACEPRO.EDU",
    password: "TestOnly-Password!123",
  });
  assert.equal(identity.provider, "demo");
  assert.equal(identity.externalStudentId, "test-demo-student");
  await assert.rejects(
    provider.authenticate({ email: "student@placepro.edu", password: "wrong-password" }),
    (error) => error.statusCode === 401 && error.code === "INVALID_CREDENTIALS",
  );
});
