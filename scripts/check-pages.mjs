// Crawls the built site and fails when an internal link, image, or asset is dead.
// Run `bun run build` first. External links are never requested.

const SITE_URL = "https://danalytics.info";
const START_PATHS = ["/", "/sitemap.xml", "/robots.txt", "/feed.xml"];

async function extractUrls(response) {
  const type = response.headers.get("content-type") ?? "";
  const urls = [];

  if (type.includes("xml") && !type.includes("svg")) {
    const body = await response.text();
    // The sitemap and feed list only this site's pages, whatever the address.
    for (const match of body.matchAll(/<(?:loc|link)>([^<]+)</g)) {
      const { pathname, search } = new URL(match[1]);
      urls.push(pathname + search);
    }
  } else if (type.includes("html")) {
    const collect = (attribute) => ({
      element: (element) => {
        const value = element.getAttribute(attribute);
        if (value) urls.push(value);
      },
    });
    new HTMLRewriter()
      .on("[href]", collect("href"))
      .on("[src]", collect("src"))
      .on('meta[property="og:image"]', collect("content"))
      .on('meta[name="twitter:image"]', collect("content"))
      .transform(await response.text());
  } else {
    await response.body?.cancel();
  }

  return urls.map((url) => url.trim().replaceAll("&amp;", "&"));
}

export async function crawl(baseUrl, startPaths = START_PATHS) {
  const base = new URL(baseUrl);
  const foundOn = new Map(startPaths.map((path) => [path, "start list"]));
  const dead = [];

  const enqueue = (link, page) => {
    if (!URL.canParse(link, new URL(page, base))) {
      dead.push({ path: link, status: "invalid URL", foundOn: page });
      return;
    }
    const url = new URL(link, new URL(page, base));
    // Social images and canonical links use the public address.
    if (url.origin !== base.origin && url.origin !== SITE_URL) return;
    const path = url.pathname + url.search;
    if (!foundOn.has(path)) foundOn.set(path, page);
  };

  // A Map visits entries added during iteration, so it doubles as the queue.
  for (const [path, page] of foundOn) {
    try {
      const response = await fetch(new URL(path, base), {
        redirect: "manual",
        signal: AbortSignal.timeout(30_000),
      });
      const location = response.headers.get("location");
      if (response.status >= 300 && response.status < 400 && location) {
        enqueue(location, path);
      } else if (response.status !== 200) {
        dead.push({ path, status: response.status, foundOn: page });
      } else {
        for (const link of await extractUrls(response)) enqueue(link, path);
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

function getFreePort() {
  const probe = Bun.serve({ port: 0, fetch: () => new Response() });
  const { port } = probe;
  probe.stop(true);
  return port;
}

if (import.meta.main) {
  const port = getFreePort();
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
      console.error(`${status}  ${path}  (linked from ${foundOn})`);
    }
    console.log(`Checked ${checked} pages and files: ${dead.length} dead.`);
    if (dead.length > 0) process.exitCode = 1;
  } finally {
    server.kill();
    await server.exited;
  }
}
