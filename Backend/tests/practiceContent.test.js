import assert from "node:assert/strict";
import test from "node:test";
import { app } from "../src/app.js";

test("GET /api/practice/topics lists real Personality topics without leaking evaluations", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/practice/topics`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.success, true);
  assert.equal(body.data.topics.length, 3);
  assert.deepEqual(
    body.data.topics.map((topic) => topic.slug),
    ["agile-project-management", "career-development-soft-skills", "leadership-mentoring"],
  );
  assert.doesNotMatch(JSON.stringify(body), /correctOptionId|feedbackByOption|"evaluation"/);
});

test("GET /api/practice/topics/:slug returns lessons without answer keys", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/practice/topics/agile-project-management`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.data.topic.lessons.length, 2);
  assert.ok(body.data.topic.objectives.length > 0);
  assert.ok(body.data.topic.lessons[0].content.activity.options.length > 0);
  assert.doesNotMatch(JSON.stringify(body), /correctOptionId|feedbackByOption|"evaluation"/);
});

test("POST /api/practice/topics/:slug/lessons/:lessonSlug/check evaluates answers server-side", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const address = server.address();
  const url = `http://127.0.0.1:${address.port}/api/practice/topics/agile-project-management/lessons/plan-a-small-project/check`;

  const correctRes = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ optionId: "b" }),
  });
  const correctBody = await correctRes.json();
  assert.equal(correctRes.status, 200);
  assert.equal(correctBody.data.result.isCorrect, true);
  assert.ok(correctBody.data.result.feedback.length > 0);

  const wrongRes = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ optionId: "a" }),
  });
  const wrongBody = await wrongRes.json();
  assert.equal(wrongRes.status, 200);
  assert.equal(wrongBody.data.result.isCorrect, false);
  assert.ok(wrongBody.data.result.feedback.length > 0);

  const invalidRes = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ optionId: "z" }),
  });
  assert.equal(invalidRes.status, 400);
});

test("GET /api/practice/topics/:slug returns 404 for topics without content", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/practice/topics/algebra`);
  assert.equal(response.status, 404);
});
