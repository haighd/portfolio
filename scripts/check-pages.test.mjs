import { afterAll, expect, test } from "bun:test";
import { crawl, joinedWords, showsNotFound } from "./check-pages.mjs";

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
    "/double-slash": () =>
      html(`<a href="https://danalytics.info//blog">typo</a>`),
    "/loop-a": () => Response.redirect("/loop-b", 308),
    "/loop-b": () => Response.redirect("/loop-a", 308),
    "/to-loop": () => Response.redirect("/loop-a", 308),
    "/wrong-host/sitemap.xml": () =>
      xml("<urlset><loc>http://localhost:3000/blog</loc></urlset>"),
    "/wrong-host/feed.xml": () =>
      xml("<rss><link>http://localhost:3000/blog</link></rss>"),
    "/own-host/sitemap.xml": ({ url }) =>
      xml(`<urlset><loc>${new URL("/good", url)}</loc></urlset>`),
    "/invalid-link": () => html(`<a href="http://[">broken</a>`),
    "/leaves-site": () => Response.redirect("https://example.com/", 308),
    "/shared-as-home": () =>
      html(
        `<meta property="og:url" content="https://danalytics.info"><link rel="canonical" href="https://danalytics.info/shared-as-home">`
      ),
    "/shared-relative": () =>
      html(
        `<meta property="og:url" content="/shared-relative"><link rel="canonical" href="https://danalytics.info/shared-relative">`
      ),
    "/shared-as-itself": () =>
      html(
        `<meta property="og:url" content="https://danalytics.info/shared-as-itself"><link rel="canonical" href="https://danalytics.info/shared-as-itself">`
      ),
    "/no-canonical": () =>
      html(
        `<meta property="og:url" content="https://danalytics.info/no-canonical">`
      ),
    "/wrong-canonical": () =>
      html(
        `<meta property="og:url" content="https://danalytics.info/wrong-canonical"><link rel="canonical" href="https://danalytics.info/good">`
      ),
    "/picture-a": () =>
      html(`<meta property="og:image" content="/good?picture=1">`),
    "/picture-b": () =>
      html(`<meta property="og:image" content="/good?picture=1">`),
    "/picture-c": () =>
      html(`<meta property="og:image" content="/good?picture=2">`),
    "/repeated-id": () =>
      html(`<h2 id="a">1</h2><h3 id="a">2</h3><h2 id="b">3</h2><h2 id="">4</h2>`),
    "/joined": () => html(`<main><p>Group<span>2018</span></p></main>`),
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

test("reports pages that can't be fetched and keeps going", async () => {
  const stopped = Bun.serve({ port: 0, fetch: () => new Response() });
  const { url } = stopped;
  await stopped.stop(true);
  const { dead } = await crawl(url, ["/a", "/b"]);

  expect(dead.map(({ path }) => path)).toEqual(["/a", "/b"]);
});

test("keeps a double-slash path on this site", async () => {
  const { dead } = await crawl(server.url, ["/double-slash"]);

  expect(dead).toEqual([
    { path: "//blog", status: 404, foundOn: "/double-slash" },
  ]);
});

test("reports a redirect loop once", async () => {
  const { dead } = await crawl(server.url, ["/loop-a", "/to-loop"]);

  expect(dead).toEqual([
    { path: "/loop-b", status: "redirect loop", foundOn: "/loop-a" },
  ]);
});

test.each(["/wrong-host/sitemap.xml", "/wrong-host/feed.xml"])(
  "reports an address on another site in %s",
  async (page) => {
    const { dead } = await crawl(server.url, [page]);

    expect(dead).toEqual([
      {
        path: "http://localhost:3000/blog",
        status: "wrong site",
        foundOn: page,
      },
    ]);
  }
);

test("reports a sitemap that lists the test server's address", async () => {
  const { dead } = await crawl(server.url, ["/own-host/sitemap.xml"]);

  expect(dead).toEqual([
    {
      path: new URL("/good", server.url).href,
      status: "wrong site",
      foundOn: "/own-host/sitemap.xml",
    },
  ]);
});

test("reports a link that isn't a valid URL", async () => {
  const { dead } = await crawl(server.url, ["/invalid-link"]);

  expect(dead).toEqual([
    { path: "http://[", status: "invalid URL", foundOn: "/invalid-link" },
  ]);
});

test("ignores a redirect to another site", async () => {
  const { dead } = await crawl(server.url, ["/leaves-site"]);

  expect(dead).toEqual([]);
});

test("reports a page whose link preview points to another page", async () => {
  const { dead } = await crawl(server.url, [
    "/shared-as-home",
    "/shared-relative",
    "/shared-as-itself",
  ]);

  expect(dead).toEqual([
    {
      path: "https://danalytics.info",
      status: "wrong og:url",
      foundOn: "/shared-as-home",
    },
    {
      path: "/shared-relative",
      status: "wrong og:url",
      foundOn: "/shared-relative",
    },
  ]);
});

test("reports a page that doesn't name its own address as the official one", async () => {
  const { dead } = await crawl(server.url, [
    "/no-canonical",
    "/wrong-canonical",
    "/shared-as-itself",
  ]);

  expect(dead).toEqual([
    {
      path: "/no-canonical",
      status: "no canonical",
      foundOn: "/no-canonical",
    },
    {
      path: "https://danalytics.info/good",
      status: "wrong canonical",
      foundOn: "/wrong-canonical",
    },
  ]);
});

test("reports a page that reuses another page's preview picture", async () => {
  const { dead } = await crawl(server.url, [
    "/picture-a",
    "/picture-a?again=1",
    "/picture-b",
    "/picture-c",
  ]);

  expect(dead).toEqual([
    {
      path: "/good?picture=1",
      status: "same picture as /picture-a",
      foundOn: "/picture-b",
    },
  ]);
});

test("reports sections that share an id or have an empty one", async () => {
  const { dead } = await crawl(server.url, ["/repeated-id"]);

  expect(dead).toEqual([
    { path: "#a", status: "repeated id", foundOn: "/repeated-id" },
    { path: "#", status: "empty id", foundOn: "/repeated-id" },
  ]);
});

test("reports words that run together in the search index", async () => {
  const { dead } = await crawl(server.url, ["/joined"]);

  expect(dead).toEqual([
    { path: "Group|2018", status: "joined words", foundOn: "/joined" },
  ]);
});

test.each([
  ["<a>Download resume</a><a>Get in touch</a>", ["resume|Get"]],
  ["<a>Download resume</a> <a>Get in touch</a>", []],
  ["<span><time>28, 2026</time></span><span><svg><path /></svg><span>5<!-- --> min</span></span>", ["2026|5"]],
  ["<table><tr><th>Pair</th><th>Orders</th></tr></table>", ["Pair|Orders"]],
  ["<table><tr><th>Pair </th><th>Orders </th></tr></table>", []],
  ["<table><tr><td>Pair</td><td>Orders</td></tr></table>", []],
  ["<p>One</p><p>Two</p><a><div>Three</div></a><a><div>Four</div></a>", []],
  ["One<br>Two", []],
  ["<a>One</a><source><hr>Two", ["One|Two"]],
  ["<strong>Type</strong>Script and <code>box</code>es", []],
  ["<code>bun</code><code>install</code>", ["bun|install"]],
  ["<code>bun</code> <code>install</code>", []],
  ["<strong>Type</strong><em>Script</em>", []],
  ['<a>GitHub<span class="sr-only">opens</span></a><a>Demo</a>', ["GitHub|Demo"]],
  ["<div data-pagefind-ignore><a>One</a><a>Two</a></div>", []],
  ["<span>One</span><div data-pagefind-ignore>Hidden</div><span>Two</span>", ["One|Two"]],
  ["One<strong data-pagefind-ignore>Hidden</strong>Two", ["One|Two"]],
  ["<span>One </span><nav><p>Hidden</p></nav><span>Two</span>", []],
  ["Caf&eacute;<span>Menu</span>", ["Café|Menu"]],
  ["<span>One</span><span>&#201;t&eacute;</span>", ["One|Été"]],
  ["<span>One&nbsp;</span><span>Two</span><span>&amp;</span>", []],
])("knows which words the search index joins: %s", (content, joined) => {
  expect(joinedWords(`<main>${content}</main>`)).toEqual(joined);
});

test("passes when every internal link works", async () => {
  const { checked, dead } = await crawl(server.url, ["/good"]);

  expect(dead).toEqual([]);
  expect(checked).toBe(2);
});

test.each([
  ["<main><h1>Page not found</h1></main>", true],
  ["<main><p>Blank</p></main>", false],
  ["<main><div hidden><h1>Page not found</h1></div></main>", false],
  ["<main><template><h1>Page not found</h1></template></main>", false],
  ["<main></main><div hidden><h1>Page not found</h1></div>", false],
  ["<main><h1>Page <b>not</b> found</h1></main>", true],
  ["<main><h1>Projects</h1></main>", false],
  ["<main><h1></h1><p>Page not found</p></main>", false],
  ['<main><h1 style="display:none">Page not found</h1></main>', false],
  [
    '<main style="color:red; Visibility : hidden"><h1>Page not found</h1></main>',
    false,
  ],
  ['<main style="color:red"><h1>Page not found</h1></main>', true],
])("knows if a page shows the not-found heading without JavaScript: %s", (html, shown) => {
  expect(showsNotFound(html)).toBe(shown);
});
