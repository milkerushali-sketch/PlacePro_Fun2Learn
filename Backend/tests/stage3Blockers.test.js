import assert from "node:assert/strict";
import test from "node:test";
import { app } from "../src/app.js";
import { parseAllowedOrigins, env } from "../src/config/env.js";
import { parseCookies, serializeCookie, serializeClearedCookie } from "../src/utils/cookies.js";
import {
  generateText,
  isCapacityError,
  setGeminiClientForTesting,
} from "../src/services/geminiService.js";

test("parseAllowedOrigins accepts single and comma-separated valid origins and normalizes trailing slashes", () => {
  assert.deepEqual(
    parseAllowedOrigins("https://fun2learn.vercel.app/", "production"),
    ["https://fun2learn.vercel.app"],
  );
  assert.deepEqual(
    parseAllowedOrigins("https://app.fun2learn.edu, https://preview.fun2learn.edu/", "production"),
    ["https://app.fun2learn.edu", "https://preview.fun2learn.edu"],
  );
  assert.deepEqual(
    parseAllowedOrigins("http://localhost:5173, http://localhost:5173/", "development"),
    ["http://localhost:5173"],
  );
});

test("parseAllowedOrigins rejects wildcards, paths, queries, HTTP in production, and missing prod value", () => {
  assert.throws(() => parseAllowedOrigins("", "production"));
  assert.throws(() => parseAllowedOrigins("http://fun2learn.vercel.app", "production"));
  assert.throws(() => parseAllowedOrigins("https://*.vercel.app", "production"));
  assert.throws(() => parseAllowedOrigins("https://fun2learn.vercel.app/app", "production"));
  assert.throws(() => parseAllowedOrigins("https://fun2learn.vercel.app?foo=bar", "production"));
  assert.throws(() => parseAllowedOrigins("not-a-url", "development"));
});

test("serializeCookie and serializeClearedCookie preserve HttpOnly, Secure, and SameSite=None attributes", () => {
  const cookie = serializeCookie("fun2learn_session", "abc123", {
    maxAge: 43200,
    secure: true,
    sameSite: "None",
  });
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.match(cookie, /SameSite=None/);
  assert.match(cookie, /Max-Age=43200/);

  const cleared = serializeClearedCookie("fun2learn_session", {
    secure: true,
    sameSite: "None",
  });
  assert.match(cleared, /Max-Age=0/);
  assert.match(cleared, /Secure/);
  assert.match(cleared, /SameSite=None/);
});

test("parseCookies safely handles malformed percent-encoding without throwing", () => {
  const parsed = parseCookies("bad=%E0%A4%A; good=hello%20world");
  assert.equal(parsed.bad, "%E0%A4%A");
  assert.equal(parsed.good, "hello world");
});

test("GET /api/auth/csrf sets 15-minute cookie for unauthenticated requests and matches configured cookie attrs", async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => server.close());

  const res = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/csrf`, {
    headers: { Cookie: "broken=%E0%A4%A" },
  });
  const body = await res.json();
  const setCookie = res.headers.get("set-cookie");
  assert.equal(res.status, 200);
  assert.equal(typeof body.data.csrfToken, "string");
  assert.match(setCookie, /Max-Age=900/);
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, new RegExp(`SameSite=${env.COOKIE_SAME_SITE}`));
});

test("centralized Gemini service retries HTTP 503 capacity errors and maps exhausted errors to 503 AI_CAPACITY_UNAVAILABLE", async (t) => {
  let calls = 0;
  setGeminiClientForTesting({
    models: {
      async generateContent() {
        calls += 1;
        const err = new Error("This model is currently experiencing high demand.");
        err.status = 503;
        throw err;
      },
    },
  });
  t.after(() => setGeminiClientForTesting(null));

  assert.equal(isCapacityError({ status: 503 }), true);
  assert.equal(isCapacityError({ status: "UNAVAILABLE", message: "temporarily unavailable" }), true);
  assert.equal(isCapacityError({ status: 400, message: "bad request" }), false);

  await assert.rejects(
    generateText({ feature: "test_capacity", prompt: "Hello" }),
    (error) => error.statusCode === 503 && error.code === "AI_CAPACITY_UNAVAILABLE",
  );
  assert.equal(calls, 1 + (env.GEMINI_MAX_RETRIES ?? 2));
});
