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

test.each([
  ["../%74ags/NextJS", "nextjs"],
  ["%4EextJS", "nextjs"],
  ["CAF%C3%89", "caf%C3%A9"],
  ["C%2B%2B", "c%2B%2B"],
])("%s goes to %s", (tag, lowercase) => {
  const response = proxy(new NextRequest(`${site}/blog/tags/${tag}`));
  expect(response.headers.get("location")).toBe(
    `${site}/blog/tags/${lowercase}`
  );
});

// Links on the site write special characters as codes with capital letters
test.each(["data-science", "c%2B%2B", "caf%C3%A9"])(
  "%s doesn't redirect",
  (tag) => {
    expect(proxy(new NextRequest(`${site}/blog/tags/${tag}`))).toBe(undefined);
  }
);

test("a broken code is a bad request", () => {
  const response = proxy(new NextRequest(`${site}/blog/tags/%E0%A4%A`));
  expect(response.status).toBe(400);
});

test.each(["/", "/blog", "/blog/Any-Post", "/resume/Dan-Haight-Resume.pdf"])(
  "%s is left alone",
  (path) => {
    expect(matches({ config, url: site + path })).toBe(false);
  }
);
