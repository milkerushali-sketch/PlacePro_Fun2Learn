import assert from "node:assert/strict";
import test from "node:test";
import { app } from "../src/app.js";

test("public endpoints serve real seeded content without leaking answer keys or secrets", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  const compRes = await fetch(`${base}/api/companies`);
  const compBody = await compRes.json();
  assert.equal(compRes.status, 200);
  assert.equal(compBody.data.companies.length, 9);

  const codingRes = await fetch(`${base}/api/coding/problems`);
  const codingBody = await codingRes.json();
  assert.equal(codingRes.status, 200);
  assert.ok(codingBody.data.problems.length >= 6);
  assert.equal(codingBody.data.executionSandboxAvailable, false);

  const assessRes = await fetch(`${base}/api/assessments`);
  const assessBody = await assessRes.json();
  assert.equal(assessRes.status, 200);
  assert.ok(assessBody.data.assessments.length >= 2);
  assert.ok(assessBody.data.assessments.some((a) => a.examMode === "FORMAL"));
  assert.ok(assessBody.data.assessments.some((a) => a.examMode === "PRACTICE"));
  assert.doesNotMatch(JSON.stringify(assessBody), /correctAnswer|correct_answer_json|GEMINI_API_KEY/);
});

test("all student-owned Stage 1-3 endpoints enforce authentication", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  const protectedGets = [
    "/api/auth/profile",
    "/api/practice/history",
    "/api/coding/submissions",
    "/api/achievements/me",
  ];
  for (const path of protectedGets) {
    const res = await fetch(`${base}${path}`);
    assert.equal(res.status, 401, `Expected 401 for GET ${path}`);
  }

  const protectedWrites = [
    { method: "PATCH", path: "/api/auth/profile", body: { fullName: "Test" } },
    { method: "PUT", path: "/api/companies/tcs/checklist/aptitude", body: { isCompleted: true } },
    { method: "POST", path: "/api/coding/submissions", body: { language: "JavaScript", sourceCode: "console.log(1);" } },
    { method: "POST", path: "/api/assessments/attempts/00000000-0000-4000-8000-000000000001/proctoring-consent", body: {} },
  ];
  for (const req of protectedWrites) {
    const res = await fetch(`${base}${req.path}`, {
      method: req.method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
    });
    assert.equal(res.status, 401, `Expected 401 for ${req.method} ${req.path}`);
  }
});

test("POST /api/auth/register enforces CSRF and strong password policy", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  const noCsrf = await fetch(`${base}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: "Test Student",
      email: "weak@example.com",
      password: "weak",
      confirmPassword: "weak",
    }),
  });
  assert.equal(noCsrf.status, 403);

  const csrfRes = await fetch(`${base}/api/auth/csrf`);
  const csrfBody = await csrfRes.json();
  const cookie = csrfRes.headers.get("set-cookie")?.split(";")[0];

  const weakRes = await fetch(`${base}/api/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookie,
      "X-CSRF-Token": csrfBody.data.csrfToken,
    },
    body: JSON.stringify({
      fullName: "Test Student",
      email: "weak@example.com",
      password: "short",
      confirmPassword: "short",
    }),
  });
  assert.equal(weakRes.status, 400);
});
