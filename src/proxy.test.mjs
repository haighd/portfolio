import { expect, test } from "bun:test";
import { AsyncLocalStorage } from "node:async_hooks";
import { NextRequest } from "next/server";
import { config, proxy } from "./proxy";

// Next.js expects this global, as in its own server. Set it before Next.js loads.
globalThis.AsyncLocalStorage ??= AsyncLocalStorage;
const { unstable_doesMiddlewareMatch: matches } =
  await import("next/experimental/testing/server");

const site = "https://danalytics.info";

test("a tag address with capital letters goes to the lowercase page", () => {
  const url = `${site}/blog/tags/Data-Science?a=B`;
  expect(matches({ config, url })).toBe(true);

  const response = proxy(new NextRequest(url));
  expect(response.status).toBe(308);
  expect(response.headers.get("location")).toBe(
    `${site}/blog/tags/data-science?a=B`
  );
});

test("a lowercase tag address doesn't redirect", () => {
  expect(proxy(new NextRequest(`${site}/blog/tags/data-science`))).toBe(
    undefined
  );
});

test.each(["/", "/blog", "/blog/Any-Post", "/resume/Dan-Haight-Resume.pdf"])(
  "%s is left alone",
  (path) => {
    expect(matches({ config, url: site + path })).toBe(false);
  }
);
