import test from "node:test";
import assert from "node:assert/strict";

import { formatBrandName, handleRequest } from "../src/app.js";

function createEnv(template = "<p>{{brand_name}}</p><span>{{brand_name}}</span>") {
  const calls = [];

  return {
    calls,
    env: {
      ASSETS: {
        async fetch(request) {
          calls.push(request);
          return new Response(template, {
            status: 200,
            headers: {
              "content-type": "text/html; charset=UTF-8",
              etag: "\"asset-etag\"",
            },
          });
        },
      },
    },
  };
}

test("formatBrandName prettifies nested subdomains", () => {
  assert.equal(formatBrandName("shop.example.com"), "Shop Example");
});

test("formatBrandName strips leading www", () => {
  assert.equal(formatBrandName("www.example.com"), "Example");
});

test("formatBrandName falls back when no TLD split exists", () => {
  assert.equal(formatBrandName("localhost"), "Localhost");
});

test("GET / renders the template with the formatted brand name", async () => {
  const { env, calls } = createEnv();
  const response = await handleRequest(new Request("https://shop.example.com/"), env);

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "text/html; charset=UTF-8");
  assert.equal(response.headers.get("etag"), null);
  assert.equal(await response.text(), "<p>Shop Example</p><span>Shop Example</span>");
  assert.equal(calls.length, 1);
  assert.equal(new URL(calls[0].url).pathname, "/index.html");
  assert.equal(calls[0].method, "GET");
});

test("HEAD / returns the same success status without a body", async () => {
  const { env } = createEnv();
  const response = await handleRequest(new Request("https://shop.example.com/", { method: "HEAD" }), env);

  assert.equal(response.status, 200);
  assert.equal(await response.text(), "");
});

test("non-root paths return 404", async () => {
  const { env } = createEnv();
  const response = await handleRequest(new Request("https://shop.example.com/about"), env);

  assert.equal(response.status, 404);
  assert.equal(await response.text(), "Not Found");
});

test("non-GET/HEAD methods on / return 405", async () => {
  const { env } = createEnv();
  const response = await handleRequest(new Request("https://shop.example.com/", { method: "POST" }), env);

  assert.equal(response.status, 405);
  assert.equal(response.headers.get("allow"), "GET, HEAD");
  assert.equal(await response.text(), "Method Not Allowed");
});
