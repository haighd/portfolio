// Crawls the built site and fails when an internal link, image, or asset is dead,
// when words run together in the search index,
// when the home page is missing a security header, when `www` doesn't redirect,
// when an unknown address doesn't return the 404 page, or when a check in
// check-browser.mjs fails.
// Run `bun run build` first. External links are never requested.

import { decodeHTML } from "entities";
import { checkInBrowser } from "./check-browser.mjs";

const SITE_URL = "https://danalytics.info";
const START_PATHS = ["/", "/sitemap.xml", "/robots.txt", "/feed.xml"];
const SECURITY_HEADERS = [
  "Strict-Transport-Security",
  "X-Frame-Options",
  "X-Content-Type-Options",
  "Referrer-Policy",
];

// How Pagefind reads a page: it separates words at these tags,
const SEPARATORS = /^(h[1-6]|p|td|div|ul|li|article|section|br)$/;
// leaves these and what pagefind.yml excludes out,
const NOT_INDEXED =
  /^(svg|script|style|noscript|template|form|label|iframe|nav|footer)$/;
// and joins the text around every other tag. Inside a word, these are fine.
const FORMATTING = /^(em|strong|b|i|code|sup|sub)$/;

// Finds words that only a tag separates, such as "Group<span>2018", because
// search results show them as one word.
export function joinedWords(html) {
  const joined = [];
  let text = "";
  let atTag = false;
  let atFormattingEnd = false;
  let skipping = false;
  const passTag = (name, isEnd) => {
    if (SEPARATORS.test(name)) text = "";
    // Two formatted words side by side, such as "<code>bun</code><code>install",
    // aren't one word
    else if (!FORMATTING.test(name) || (atFormattingEnd && !isEnd))
      atTag = true;
    atFormattingEnd = isEnd && FORMATTING.test(name);
  };
  new HTMLRewriter()
    .on("main *", {
      element: (element) => {
        if (skipping) return;
        const name = element.tagName;
        const excluded =
          NOT_INDEXED.test(name) ||
          element.hasAttribute("data-pagefind-ignore") ||
          /(^|\s)sr-only(\s|$)/.test(element.getAttribute("class") ?? "");
        // Pagefind joins the text around an excluded tag, even a <div>
        if (excluded) atTag = true;
        else passTag(name, false);
        if (!element.canHaveContent) return;
        skipping = excluded;
        element.onEndTag(() => {
          skipping = false;
          if (!excluded) passTag(name, true);
        });
      },
    })
    .on("main", {
      text: (chunk) => {
        // Pagefind reads "&eacute;" as the letter it stands for
        const next = decodeHTML(chunk.text);
        if (skipping || !next) return;
        const before = text.match(/[\p{L}\p{N}]+$/u);
        const after = next.match(/^[\p{L}\p{N}]+/u);
        if (atTag && before && after) joined.push(`${before[0]}|${after[0]}`);
        text = next;
        atTag = false;
        atFormattingEnd = false;
      },
    })
    .transform(html);
  return joined;
}

async function extractUrls(response) {
  const type = response.headers.get("content-type") ?? "";
  const urls = [];
  let sharedUrl;
  let canonicalUrl;
  let sharedImage;
  const ids = [];
  let joined = [];

  if (type.includes("xml") && !type.includes("svg")) {
    const body = await response.text();
    for (const match of body.matchAll(/<(?:loc|link)>([^<]+)</g)) {
      urls.push(match[1]);
    }
  } else if (type.includes("html")) {
    const html = await response.text();
    joined = joinedWords(html);
    const collect = (attribute) => ({
      element: (element) => {
        const value = element.getAttribute(attribute);
        if (value) urls.push(value);
      },
    });
    new HTMLRewriter()
      .on("[href]", collect("href"))
      .on("[src]", collect("src"))
      .on("[id]", {
        element: (element) => {
          // Bun 1.3 returns null for an empty id
          ids.push(element.getAttribute("id") ?? "");
        },
      })
      .on('meta[property="og:image"]', {
        element: (element) => {
          sharedImage = element.getAttribute("content");
          if (sharedImage) urls.push(sharedImage);
        },
      })
      .on('meta[name="twitter:image"]', collect("content"))
      .on('link[rel="canonical"]', {
        element: (element) => {
          canonicalUrl = element.getAttribute("href");
        },
      })
      .on('meta[property="og:url"]', {
        element: (element) => {
          sharedUrl = element.getAttribute("content");
        },
      })
      .transform(html);
  } else {
    await response.body?.cancel();
  }

  return {
    urls: urls.map((url) => url.trim().replaceAll("&amp;", "&")),
    sharedUrl,
    canonicalUrl,
    sharedImage: sharedImage?.replaceAll("&amp;", "&"),
    joined,
    repeatedIds: new Set(ids.filter((id, i) => !id || ids.indexOf(id) !== i)),
  };
}

export async function crawl(baseUrl, startPaths = START_PATHS) {
  const { origin } = new URL(baseUrl);
  const foundOn = new Map(startPaths.map((path) => [path, "start list"]));
  const redirects = new Map();
  const pictures = new Map();
  const dead = [];

  // Queues an internal link and returns its path. Skips external links.
  const enqueue = (link, page) => {
    // Join as text: new URL("//blog", origin) would point to another host.
    const pageUrl = origin + page;
    if (!URL.canParse(link, pageUrl)) {
      dead.push({ path: link, status: "invalid URL", foundOn: page });
      return;
    }
    const url = new URL(link, pageUrl);
    // The sitemap and feed must list only the public address.
    if (/\/(sitemap|feed)\.xml$/.test(page) && url.origin !== SITE_URL) {
      dead.push({ path: link, status: "wrong site", foundOn: page });
      return;
    }
    // Social images and canonical links also use the public address.
    if (url.origin !== origin && url.origin !== SITE_URL) return;
    const path = url.pathname + url.search;
    if (!foundOn.has(path)) foundOn.set(path, page);
    return path;
  };

  const followRedirect = (path, location) => {
    const target = enqueue(location, path);
    if (!target) return;
    let next = target;
    while (next !== path && redirects.has(next)) next = redirects.get(next);
    if (next === path) {
      dead.push({ path, status: "redirect loop", foundOn: foundOn.get(path) });
    } else {
      redirects.set(path, target);
    }
  };

  // A Map visits entries added during iteration, so it doubles as the queue.
  for (const [path, page] of foundOn) {
    try {
      const response = await fetch(origin + path, {
        redirect: "manual",
        signal: AbortSignal.timeout(30_000),
      });
      const location = response.headers.get("location");
      if (response.status >= 300 && response.status < 400 && location) {
        followRedirect(path, location);
      } else if (response.status !== 200) {
        dead.push({ path, status: response.status, foundOn: page });
      } else {
        const {
          urls,
          sharedUrl,
          canonicalUrl,
          sharedImage,
          joined,
          repeatedIds,
        } = await extractUrls(response);
        for (const link of urls) enqueue(link, path);
        for (const words of joined) {
          dead.push({ path: words, status: "joined words", foundOn: path });
        }
        // Search results open a section by its id, so each id needs one owner.
        for (const id of repeatedIds) {
          dead.push({
            path: `#${id}`,
            status: id ? "repeated id" : "empty id",
            foundOn: path,
          });
        }
        // Social sites show and link to og:url instead of the page that was shared.
        const { pathname } = new URL(origin + path);
        if (sharedUrl && URL.parse(sharedUrl)?.href !== SITE_URL + pathname) {
          dead.push({ path: sharedUrl, status: "wrong og:url", foundOn: path });
        }
        // Search engines list the canonical address instead of the page itself.
        if (
          (sharedUrl || canonicalUrl) &&
          (!canonicalUrl ||
            URL.parse(canonicalUrl)?.href !== SITE_URL + pathname)
        ) {
          dead.push({
            path: canonicalUrl || path,
            status: canonicalUrl ? "wrong canonical" : "no canonical",
            foundOn: path,
          });
        }
        // Two pages shouldn't share a link-preview picture.
        if (sharedImage) {
          const owner = pictures.get(sharedImage) ?? pathname;
          pictures.set(sharedImage, owner);
          if (owner !== pathname) {
            dead.push({
              path: sharedImage,
              status: `same picture as ${owner}`,
              foundOn: path,
            });
          }
        }
      }
    } catch (error) {
      dead.push({ path, status: error.message, foundOn: page });
    }
  }

  return { checked: foundOn.size, dead };
}

async function waitForServer(baseUrl, server) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (server.exitCode !== null || server.signalCode !== null) break;
    try {
      await fetch(baseUrl, { signal: AbortSignal.timeout(5_000) });
      return;
    } catch {
      await Bun.sleep(250);
    }
  }
  throw new Error(
    "The site didn't start. If it isn't built, run `bun run build` first."
  );
}

// `www` must redirect once to the same page on SITE_URL, which must not redirect.
async function checkHosts(baseUrl) {
  const problems = [];
  for (const path of ["/", "/about?a=1&b=2"]) {
    for (const [host, expected] of [
      ["www.danalytics.info", `308 ${new URL(path, SITE_URL).href}`],
      ["danalytics.info", "200 null"],
    ]) {
      const response = await fetch(new URL(path, baseUrl), {
        headers: { Host: host },
        redirect: "manual",
        signal: AbortSignal.timeout(30_000),
      });
      const location = response.headers.get("location");
      const actual = `${response.status} ${location && new URL(location, baseUrl).href}`;
      if (actual !== expected) {
        problems.push(`${host}${path}: expected ${expected}, got ${actual}`);
      }
    }
  }
  return problems;
}

// Whether the main content shows the 404 page's heading before any JavaScript runs.
// Next.js can send content hidden and show it with a script.
export function showsNotFound(html) {
  // Mark what an inline style hides, so that one selector finds everything hidden
  const marked = new HTMLRewriter()
    .on("[style]", {
      element: (element) => {
        const style = element.getAttribute("style") ?? "";
        if (/display\s*:\s*none|visibility\s*:\s*hidden/i.test(style)) {
          element.setAttribute("hidden", "");
        }
      },
    })
    .transform(html);
  let heading = "";
  let hidden = false;
  new HTMLRewriter()
    // The text can arrive in several pieces
    .on("main h1", { text: ({ text }) => void (heading += text) })
    .on("[hidden] h1, template h1, h1[hidden]", {
      element: () => void (hidden = true),
    })
    .transform(marked);
  return heading.trim() === "Page not found" && !hidden;
}

// An unknown address must return the 404 page itself, not a blank page that needs JavaScript.
async function checkUnknownPages(baseUrl) {
  const problems = [];
  for (const path of ["/no-such", "/blog/no-such", "/projects/no-such"]) {
    const response = await fetch(new URL(path, baseUrl), {
      signal: AbortSignal.timeout(30_000),
    });
    const hasHeading = showsNotFound(await response.text());
    if (response.status !== 404 || !hasHeading) {
      problems.push(
        `${path}: expected 404 with the heading "Page not found", got ${response.status} ${hasHeading ? "with" : "without"} it`
      );
    }
  }
  return problems;
}

async function getFreePort() {
  const probe = Bun.serve({ port: 0, fetch: () => new Response() });
  const { port } = probe;
  await probe.stop(true);
  return port;
}

if (import.meta.main) {
  const port = await getFreePort();
  const baseUrl = `http://localhost:${port}`;
  // Start Next.js directly, not through a package script, so that kill() stops it.
  const server = Bun.spawn(
    ["node", "node_modules/next/dist/bin/next", "start", "-p", String(port)],
    { stdout: "ignore", stderr: "inherit" }
  );

  try {
    await waitForServer(baseUrl, server);
    const { checked, dead } = await crawl(baseUrl);
    for (const { path, status, foundOn } of dead) {
      console.error(`${status}  ${path}  (found on ${foundOn})`);
    }
    console.log(`Checked ${checked} pages and files: ${dead.length} dead.`);
    const { headers } = await fetch(baseUrl, {
      signal: AbortSignal.timeout(30_000),
    });
    const missing = SECURITY_HEADERS.filter((name) => !headers.has(name));
    if (missing.length > 0) {
      console.error(`Missing security headers: ${missing.join(", ")}`);
    }
    if (dead.length > 0 || missing.length > 0) process.exitCode = 1;
    for (const check of [checkHosts, checkUnknownPages, checkInBrowser]) {
      for (const problem of await check(baseUrl)) {
        console.error(problem);
        process.exitCode = 1;
      }
    }
  } finally {
    server.kill();
    await server.exited;
  }
}
