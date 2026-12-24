import { afterAll, expect, test } from "bun:test";
import { crawl } from "./check-pages.mjs";

const html = (body) =>
  new Response(body, { headers: { "Content-Type": "text/html" } });
const xml = (body) =>
  new Response(body, { headers: { "Content-Type": "application/xml" } });

const server = Bun.serve({
  port: 0,
  routes: {
    "/": () =>
      html(`<a href="/ok">ok</a><a href="/moved">moved</a>
        <a href="https://example.com/missing">external</a>
        <a href="mailto:a@example.com">mail</a><img src="/missing.png?a=1&amp;b=2">`),
    "/ok": () => html(`<a href="/missing#part">dead</a><a href="/">home</a>`),
    "/moved": () => Response.redirect("/missing-target", 308),
    "/sitemap.xml": () =>
      xml("<urlset><loc>https://danalytics.info/missing-page</loc></urlset>"),
    "/unreadable": () => xml("<loc>not a URL</loc>"),
    "/good": () => html(`<a href="#top">top</a><a href="/good?x=1">self</a>`),
  },
  fetch: () => new Response("Not found", { status: 404 }),
});

afterAll(() => server.stop(true));

test("reports each dead internal link and the page it's on", async () => {
  const { dead } = await crawl(server.url, ["/", "/sitemap.xml"]);

  expect(dead).toHaveLength(4);
  expect(dead).toContainEqual({
    path: "/missing",
    status: 404,
    foundOn: "/ok",
  });
  expect(dead).toContainEqual({
    path: "/missing.png?a=1&b=2",
    status: 404,
    foundOn: "/",
  });
  expect(dead).toContainEqual({
    path: "/missing-target",
    status: 404,
    foundOn: "/moved",
  });
  expect(dead).toContainEqual({
    path: "/missing-page",
    status: 404,
    foundOn: "/sitemap.xml",
  });
});

test("reports a page that can't be read and keeps going", async () => {
  const { dead } = await crawl(server.url, ["/unreadable", "/missing"]);

  expect(dead.map(({ path }) => path)).toEqual(["/unreadable", "/missing"]);
});

test("passes when every internal link works", async () => {
  const { checked, dead } = await crawl(server.url, ["/good"]);

  expect(dead).toEqual([]);
  expect(checked).toBe(2);
});
