import { expect, test } from "bun:test";
import { AsyncLocalStorage } from "node:async_hooks";
import nextConfig from "./next.config";
import { getProjects } from "./src/lib/content";

test("Momentum Trader is gone and its old address goes to Projects", async () => {
  const slugs = (await getProjects()).map((project) => project.slug);
  expect(slugs).toContain("trader");
  expect(slugs).not.toContain("momentum-trader");

  expect(await nextConfig.redirects()).toContainEqual({
    source: "/projects/momentum-trader",
    destination: "/projects",
    permanent: true,
  });
});

// Next.js expects this global, as in its own server. Set it before Next.js loads.
globalThis.AsyncLocalStorage ??= AsyncLocalStorage;
const { unstable_getResponseFromNextConfig: respond } =
  await import("next/experimental/testing/server");

const visit = (url) =>
  respond({ url, nextConfig, headers: { host: new URL(url).host } });

test("www sends visitors to the same page on danalytics.info", async () => {
  const response = await visit("https://www.danalytics.info/about?a=1");
  expect(response.status).toBe(308);
  expect(response.headers.get("location")).toBe(
    "https://danalytics.info/about?a=1"
  );
});

test.each([
  ["/resume", "/static/dan-haight-resume.pdf"],
  ["/rss", "/feed.xml"],
])("the short address %s goes to %s", async (path, target) => {
  const response = await visit(`https://danalytics.info${path}`);
  expect(response.status).toBe(307);
  expect(new URL(response.headers.get("location")).pathname).toBe(target);
});

// Saved link previews still ask for the pictures under their old names
test.each([
  ["nextjs", "next-js"],
  ["tailwindcss", "tailwind-css"],
])("the old %s tag picture goes to the new one", async (before, after) => {
  const picture = (name) =>
    `https://danalytics.info/api/og/posts-tagged-${name}.png`;
  const response = await visit(picture(before));
  expect(response.status).toBe(308);
  expect(response.headers.get("location")).toBe(picture(after));
});

test.each([
  "https://danalytics.info/",
  "https://danalytics.info/blog/any-post",
  "https://danalytics.info/api/og",
])("%s doesn't redirect and has the security headers", async (url) => {
  const { status, headers } = await visit(url);
  expect(status).toBe(200);
  expect(Object.fromEntries(headers)).toMatchObject({
    "strict-transport-security": expect.stringMatching(/^max-age=[1-9]\d{6,}$/),
    "x-frame-options": "DENY",
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
  });
});

test("responses don't name the framework", () => {
  expect(nextConfig.poweredByHeader).toBe(false);
});
