import {
  afterAll,
  beforeAll,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from "bun:test";
import { chromium, firefox, webkit } from "playwright-core";
import {
  checkBoxSizes,
  checkHeaderContrast,
  checkLinkHover,
  checkLongSearch,
  checkPrintedCards,
  checkResultLinks,
  launchBrowser,
} from "./check-browser.mjs";

// The browser can take longer than the default 5 seconds to start on a busy computer
setDefaultTimeout(30_000);

let browser;
beforeAll(async () => void (browser = await launchBrowser()));
afterAll(() => browser?.close());

// `own-browser-only.mjs` stops these before anything starts
test.each([
  ["launch", { channel: "not-a-browser" }],
  ["launch", { executablePath: "/not-a-browser" }],
  // The wrong type of `args` stops Playwright if the guard doesn't
  ["launch", { headless: false, args: "none" }],
  ["launchServer", { channel: "not-a-browser" }],
  ["launchPersistentContext", "", { channel: "not-a-browser" }],
])(
  "tests can't start an installed or visible browser with %s",
  (method, ...args) => {
    expect(() => chromium[method](...args)).toThrow("only Playwright's own");
  }
);

test.each([firefox, webkit])("tests can't start other browsers", (engine) => {
  expect(() => engine.launch({ args: "none" })).toThrow(
    "only Playwright's own"
  );
});

// In an empty folder no browser can start, and the error names the one it looked for
const launchError = async (script, env) => {
  const run = Bun.spawn(
    [
      process.execPath,
      "-e",
      `${script}.catch((error) => console.log(error.message));`,
    ],
    {
      cwd: `${import.meta.dir}/..`,
      env: {
        ...process.env,
        PWDEBUG: undefined,
        ...env,
        PLAYWRIGHT_BROWSERS_PATH: "/not-a-folder",
      },
    }
  );
  return new Response(run.stdout).text();
};

// How the page check and the tests start a browser. Tests load Playwright last.
const starts = {
  "the page check": ["check-browser.mjs", "launchBrowser()"],
  "a test": ["own-browser-only.mjs", "chromium.launch()"],
};
const startScript = (who, beforeLaunch = "") => {
  const [file, launch] = starts[who];
  return `const { launchBrowser } = await import("./scripts/${file}");
    const { chromium } = await import("playwright-core");
    ${beforeLaunch}
    await ${launch}`;
};

describe.each(Object.keys(starts))("%s", (who) => {
  test.each([
    // Debug mode opens a window
    ["PWDEBUG", "1"],
    ["npm_config_pwdebug", "1"],
    // Selenium starts an installed Chrome
    ["SELENIUM_REMOTE_URL", "http://127.0.0.1:9"],
  ])(
    "starts its own browser without a window, whatever %s says",
    async (name, value) => {
      expect(await launchError(startScript(who), { [name]: value })).toContain(
        "headless_shell"
      );
    }
  );

  // Playwright reads the address at each launch
  test("ignores a Selenium address that is set later", async () => {
    const script = startScript(
      who,
      `process.env.SELENIUM_REMOTE_URL = "http://127.0.0.1:9";`
    );
    expect(await launchError(script)).toContain("headless_shell");
  });
});

// Serves one page at every address and returns what `check` reports for it.
const problemsIn = async (check, body, status = 200) => {
  const server = Bun.serve({
    port: 0,
    fetch: () =>
      new Response(`<!doctype html><main>${body}</main>`, {
        status,
        headers: { "Content-Type": "text/html" },
      }),
  });
  try {
    return await check(browser, server.url.href);
  } finally {
    await server.stop(true);
  }
};

// The second card starts near the end of the first sheet.
const cards = (style, names = ["One", "Two"]) => `
  <style>.sr-only { position: absolute; clip-path: inset(50%) } ${style}</style>
  <section>${names
    .map(
      (name) => `<div class="card">
        <h3><a href="/projects/${name}">${name}</a></h3><p>About ${name}</p>
        <div style="height: 500px"></div>
        <a class="more" href="/projects/${name}">View<span class="sr-only">: ${name}</span></a>
        <a class="code" href="https://example.com/${name}"><svg width="16" height="16"></svg></a>
      </div>`
    )
    .join("")}</section>`;
const whole = ".card { break-inside: avoid }";
const split = (name) =>
  `/projects: "${name}" doesn't print with its title, text, and links on one page`;

test("accepts cards that print whole", async () => {
  expect(await problemsIn(checkPrintedCards, cards(whole))).toEqual([]);
});

test("tells a single card from the rest of the page", async () => {
  const page = `<h1>Projects</h1><div style="break-after: page">All</div>${cards(whole, ["One"])}`;
  expect(await problemsIn(checkPrintedCards, page)).toEqual([]);
});

test("reports a card that is split between two printed pages", async () => {
  expect(await problemsIn(checkPrintedCards, cards(""))).toEqual([
    split("Two"),
  ]);
});

test.each(["h3", "p", ".more", ".code"])(
  "reports cards that print without their %s",
  async (part) => {
    const style = `${whole} @media print { ${part} { display: none } }`;
    expect(await problemsIn(checkPrintedCards, cards(style))).toEqual([
      split("One"),
      split("Two"),
    ]);
  }
);

test.each([
  ["another card has them", '<div><a href="/b">View</a></div>'],
  ["no card has them", ""],
])("reports a card without links under its text when %s", async (_, more) => {
  const card = (name, links) => `<div><h3>${name}</h3>${links}</div>`;
  const page = `<section>${card("One", "")}${card("Two", more)}</section>`;
  const problems = await problemsIn(checkPrintedCards, page);
  expect(problems).toEqual(
    more ? [split("One")] : [split("One"), split("Two")]
  );
});

// Otherwise the first card's link would hide that the second card's is missing.
test("reports a missing link when another card has the same address", async () => {
  const page = (style) =>
    cards(`${whole} .card > div { display: none } ${style}`).replaceAll(
      /https:\/\/example.com\/\w+/g,
      "/projects"
    );
  expect(await problemsIn(checkPrintedCards, page(""))).toEqual([]);
  const style = "@media print { .card + .card .code { display: none } }";
  expect(await problemsIn(checkPrintedCards, page(style))).toEqual([
    split("Two"),
  ]);
});

// A title on two lines prints as two links, which can't stand in for a missing one
test("reports a missing link when the title wraps", async () => {
  const page = (style) =>
    cards(`h3 { width: 40px } ${style}`, ["One two"]).replace(
      "https://example.com/One two",
      "/projects/One two"
    );
  expect(await problemsIn(checkPrintedCards, page(""))).toEqual([]);
  const style = "@media print { .code { display: none } }";
  expect(await problemsIn(checkPrintedCards, page(style))).toEqual([
    split("One two"),
  ]);
});

// The real page rebuilds its cards once React starts, which can be at any moment
test("accepts cards that the page rebuilds before it prints", async () => {
  const page = `${cards(whole)}<script>
    const section = document.querySelector("section");
    const html = section.innerHTML;
    setInterval(() => (section.innerHTML = html));
  </script>`;
  expect(await problemsIn(checkPrintedCards, page)).toEqual([]);
});

test("reports a projects page without cards", async () => {
  expect(await problemsIn(checkPrintedCards, "")).toEqual([
    "/projects: no project cards found",
  ]);
});

const link = (style) =>
  `<style>a { color: teal; transition: all 5s } ${style}</style><p><a href="/x">x</a></p>`;
const faded = (mode, name = "x") =>
  `/blog/building-my-portfolio: "${name}" changes color under the mouse in ${mode} mode`;

test("accepts a link that only changes its underline", async () => {
  const style = "a:hover { text-decoration-thickness: 2px }";
  expect(await problemsIn(checkLinkHover, link(style))).toEqual([]);
});

test.each([
  "a:hover { color: red }",
  "a:hover { opacity: 0.8 }",
  "p:hover { opacity: 0.8 }",
])("reports a link that fades: %s", async (style) => {
  expect(await problemsIn(checkLinkHover, link(style))).toEqual([
    faded("light"),
    faded("dark"),
  ]);
});

// The middle of this link's box is empty: "x" ends one line and "yyyy" starts the next
test("reaches a link that wraps over two lines", async () => {
  const wrapped = `<style>
      p { width: 260px; font: 20px/3 monospace }
      span { padding-left: 200px }
      a:hover { color: red }
    </style><p><span></span><a href="/x">x yyyy</a></p>`;
  expect(await problemsIn(checkLinkHover, wrapped)).toEqual([
    faded("light", "x yyyy"),
    faded("dark", "x yyyy"),
  ]);
});

test("checks dark mode separately", async () => {
  const style =
    "@media (prefers-color-scheme: dark) { a:hover { color: red } }";
  expect(await problemsIn(checkLinkHover, link(style))).toEqual([
    faded("dark"),
  ]);
});

test("reports a post without links", async () => {
  const none = "/blog/building-my-portfolio: no links found in the text";
  expect(await problemsIn(checkLinkHover, "")).toEqual([none, none]);
});

test.each([checkPrintedCards, checkLinkHover])(
  "%p doesn't accept an error page",
  async (check) => {
    const body = cards(whole) + link("");
    await expect(problemsIn(check, body, 404)).rejects.toThrow("got 404");
  }
);

const scrolls =
  "p { margin: 0; max-height: 80px; overflow: auto; overflow-wrap: anywhere }";
test.each([
  ["accepts", scrolls, 0],
  ["reports", "p { max-height: 80px; overflow: auto }", 0],
  ["reports", `${scrolls} p { width: max-content }`, 0],
  ["reports", `${scrolls} body { width: max-content }`, 0],
  // Narrower than one letter
  ["reports", `${scrolls} p { width: 5px }`, 0],
  // Runs off the bottom of the screen
  ["reports", `${scrolls} p { max-height: none }`, 0],
  // Runs off the bottom of the box around it
  ["reports", `${scrolls} main { height: 90px; overflow: clip }`, 0],
  // The same, one level further out
  [
    "reports",
    `${scrolls} html { overflow: auto } body { height: 90px; overflow: clip }`,
    0,
  ],
  // Shortens what was typed
  ["reports", scrolls, 0, 'maxlength="10"'],
  // The rest can't be reached, at all or with a keyboard
  ["reports", `${scrolls} p { overflow: hidden }`, 0],
  ["reports", scrolls, -1],
  // Chrome lets a keyboard reach any scrolling text, but other browsers may not.
  // "none" isn't a number, so it counts as no tabindex.
  ["reports", scrolls, "none"],
  // Tab never leaves the search box, even if the last line shows without it
  [
    "reports",
    scrolls,
    0,
    `onkeydown="if (event.key === 'Tab') { event.preventDefault(); message.scrollTop = 9999 }"`,
  ],
])(
  "%s a search message with the style '%s', tabindex %p, and input attributes %p",
  async (verb, style, tabIndex, attributes = "") => {
    // Like the site, the button does nothing at first, and the search box fits the
    // screen. Linux's default box is wider, so the page would scroll sideways.
    const page = `<style>input { width: 100px } ${style}</style><button>Search</button>
    <script>setTimeout(() => {
      document.querySelector("button").onclick = () => (search.hidden = false);
    }, 300)</script>
    <input id="search" hidden role="combobox" ${attributes} oninput="message.textContent = 'No results found for ' + value">
    <p id="message" role="status" tabindex="${tabIndex}"></p>`;
    expect(await problemsIn(checkLongSearch, page)).toEqual(
      verb === "accepts"
        ? []
        : ["/: a long word is cut off in the search message"]
    );
  }
);

// Thrown instead, it would hide the problems that the other checks found
test("reports a search message that never appears", async () => {
  const page = `<button>Search</button>
    <input role="combobox" maxlength="3" oninput="message.textContent = value">
    <p id="message" role="status" tabindex="0"></p>`;
  expect(await problemsIn(checkLongSearch, page)).toEqual([
    "/: the search message doesn't appear, or doesn't repeat what was typed",
  ]);
});

// Like Next.js, the script opens the link without loading a new page.
const role = (script = "", id = "role", style = "") => `
  <style>html { scroll-padding-top: 80px } ${style}</style>
  <div style="height: 2000px"></div><a href="/experience#role">Result</a>
  <div style="height: 2000px"></div><h2 id="${id}">Role</h2>
  <div style="height: 2000px"></div>
  <script>onclick = (event) => {
    event.preventDefault();
    history.pushState(null, "", event.target.href);
    document.documentElement.style.scrollBehavior = "auto";
    document.getElementById("role")?.scrollIntoView();
    ${script}
  }</script>`;

test("accepts a result link that stops at its role", async () => {
  expect(await problemsIn(checkResultLinks, role())).toEqual([]);
});

test("reports a result link that stops too far down", async () => {
  const late = "setTimeout(() => scrollBy(0, 40), 100);";
  expect(await problemsIn(checkResultLinks, role(late))).toEqual([
    "/: /experience#role stops -40px away from its role",
  ]);
});

test("reports a result link opened while the page still scrolls", async () => {
  const smooth = "html { scroll-behavior: smooth }";
  const problems = await problemsIn(checkResultLinks, role("", "role", smooth));
  expect(problems).toHaveLength(1);
  expect(problems[0]).toMatch(/^\/: \/experience#role stops -?\d+px away/);
});

test("reports a result link that Enter doesn't open", async () => {
  const body = `<div style="height: 2000px"></div>
    <a href="/experience#role" onclick="return false">Result</a>`;
  expect(await problemsIn(checkResultLinks, body)).toEqual([
    "/: Enter doesn't open /experience#role",
  ]);
});

test("reports result links that Tab reaches without scrolling", async () => {
  const body = role().replace("height: 2000px", "height: 0");
  expect(await problemsIn(checkResultLinks, body)).toEqual([
    "/: Tab never scrolls to a result link",
  ]);
});

test("reports a result link without a matching role", async () => {
  expect(await problemsIn(checkResultLinks, role("", "other"))).toEqual([
    "/: /experience#role has no matching role",
  ]);
});

test("reports a result link that loads a whole new page", async () => {
  const body = `<div style="height: 2000px"></div>
    <a href="/experience#role">Result</a><h2 id="role">Role</h2>`;
  expect(await problemsIn(checkResultLinks, body)).toEqual([
    "/: /experience#role loads a whole new page",
  ]);
});

test("reports a result link that the Tab key can't reach", async () => {
  const body = '<a href="/experience#role" tabindex="-1">Result</a>';
  expect(await problemsIn(checkResultLinks, body)).toEqual([
    "/: the Tab key doesn't reach /experience#role",
    "/: Tab never scrolls to a result link",
  ]);
});

test("reports a home page without result links", async () => {
  expect(await problemsIn(checkResultLinks, "")).toEqual([
    "/: no result links found",
  ]);
});

const sizes = (cell) =>
  `<table style="width: 60px"><tr><td>${cell}</td></tr></table>`;
const post = "/blog/fewest-box-sizes";

test("accepts box sizes that stay on one line", async () => {
  const cell =
    "14&nbsp;x&nbsp;12&nbsp;x&nbsp;8 and 18&nbsp;x&nbsp;16&nbsp;x&nbsp;8";
  expect(await problemsIn(checkBoxSizes, sizes(cell))).toEqual([]);
});

test("reports a box size that is split", async () => {
  expect(await problemsIn(checkBoxSizes, sizes("14 x 12 x 8"))).toEqual([
    `${post}: "14 x 12 x 8" is split at 320px`,
    `${post}: "14 x 12 x 8" is split at 390px`,
  ]);
});

test.each(["p", "li"])(
  "reports a split box size in running text: %s",
  async (tag) => {
    const text = `<${tag} style="width: 90px">An 18 x 16 x 8 inch box</${tag}>`;
    expect(await problemsIn(checkBoxSizes, text)).toEqual([
      `${post}: "18 x 16 x 8" is split at 320px`,
      `${post}: "18 x 16 x 8" is split at 390px`,
    ]);
  }
);

test("doesn't join numbers from separate paragraphs into a box size", async () => {
  const kept = "<p>8&nbsp;x&nbsp;6&nbsp;x&nbsp;4</p>";
  const text = `<ul><li><p>Choose 18 x 16 x </p><p>8 orders</p>${kept}</li></ul>`;
  expect(await problemsIn(checkBoxSizes, text)).toEqual([]);
});

test("reports a split box size once when its list item has paragraphs", async () => {
  const text = `<ul><li><p style="width: 90px">An 18 x 16 x 8 inch box</p></li></ul>`;
  expect(await problemsIn(checkBoxSizes, text)).toEqual([
    `${post}: "18 x 16 x 8" is split at 320px`,
    `${post}: "18 x 16 x 8" is split at 390px`,
  ]);
});

test("reports a box size with a line break in it", async () => {
  const text = "<p>18 x 16 x<br />8</p>";
  expect(await problemsIn(checkBoxSizes, text)).toEqual([
    `${post}: "18 x 16 x8" is split at 320px`,
    `${post}: "18 x 16 x8" is split at 390px`,
  ]);
});

test("reports a split box size that has an inline block in it", async () => {
  const cell = '18 x 16 x <span style="display: inline-block">8</span>';
  expect(await problemsIn(checkBoxSizes, sizes(cell))).toEqual([
    `${post}: "18 x 16 x 8" is split at 320px`,
    `${post}: "18 x 16 x 8" is split at 390px`,
  ]);
});

test("reports a split box size that has display: contents in it", async () => {
  const cell = '18 x 16 x <span style="display: contents">8</span>';
  expect(await problemsIn(checkBoxSizes, sizes(cell))).toEqual([
    `${post}: "18 x 16 x 8" is split at 320px`,
    `${post}: "18 x 16 x 8" is split at 390px`,
  ]);
});

test("measures box sizes in cells with bold text", async () => {
  const kept = "<b>Best:</b> <b>14</b>&nbsp;x&nbsp;12&nbsp;x&nbsp;<b>8</b>";
  expect(await problemsIn(checkBoxSizes, sizes(kept))).toEqual([]);
  const split = "<b>Best:</b> <b>14</b> x 12 x <b>8</b>";
  expect(await problemsIn(checkBoxSizes, sizes(split))).toEqual([
    `${post}: "14 x 12 x 8" is split at 320px`,
    `${post}: "14 x 12 x 8" is split at 390px`,
  ]);
});

test("reports a post that scrolls sideways or has no box sizes", async () => {
  const wide = '<div style="width: 350px">x</div>';
  expect(await problemsIn(checkBoxSizes, wide)).toEqual([
    `${post}: no box sizes found`,
    `${post}: scrolls sideways at 320px`,
    `${post}: no box sizes found`,
  ]);
});

// Like the site, the header follows the color scheme, and the menu button does
// nothing at first.
const header = (opacity, menu = "<a>Blog</a>") => `
  <style>
    header { background: rgb(255 255 255 / ${opacity}); color: #666 }
    @media (prefers-color-scheme: dark) {
      header { background: rgb(10 10 10 / ${opacity}); color: #a3a3a3 }
    }
  </style>
  <header>
    <button aria-controls="mobile-menu" style="color: inherit; background: none"><svg width="16" height="16"></svg></button>
    <a>About</a><div id="mobile-menu" hidden>${menu}</div>
  </header>
  <script>setTimeout(() => {
    document.querySelector("button").onclick = () =>
      (document.getElementById("mobile-menu").hidden = false);
  }, 300)</script>`;

test("accepts a header that is readable over any picture", async () => {
  expect(await problemsIn(checkHeaderContrast, header("90%"))).toEqual([]);
});

test("reports header text that a picture can make hard to read", async () => {
  const problems = await problemsIn(checkHeaderContrast, header("80%"));
  expect(problems.map((problem) => problem.replace(/[\d.]+:1/, "N"))).toEqual([
    '/: "About" in the header can drop to N over a picture in light mode',
    '/: "About" in the phone header can drop to N over a picture in light mode',
    '/: "Blog" in the phone menu can drop to N over a picture in light mode',
    '/: "About" in the header can drop to N over a picture in dark mode',
    '/: "About" in the phone header can drop to N over a picture in dark mode',
    '/: "Blog" in the phone menu can drop to N over a picture in dark mode',
  ]);
});

test("reports header text that only a gray picture hides", async () => {
  const page = header("0%").replaceAll(/color: #\w+/g, "color: #757575");
  const problems = await problemsIn(checkHeaderContrast, page);
  expect(problems[0]).toBe(
    '/: "About" in the header can drop to 1.00:1 over a picture in light mode'
  );
});

test("counts a menu link's own background", async () => {
  const menu = '<a style="background: #777; color: #666">Blog</a>';
  const problems = await problemsIn(checkHeaderContrast, header("90%", menu));
  expect(problems).toHaveLength(2);
  expect(problems[0]).toContain('"Blog" in the phone menu');
});

test("reports an open menu without text", async () => {
  const menu = '<div style="height: 50px"></div>';
  expect(await problemsIn(checkHeaderContrast, header("90%", menu))).toEqual([
    "/: no text found in the phone menu",
    "/: no text found in the phone menu",
  ]);
});

test("reports a header without text and a menu that doesn't open", async () => {
  const page = `<header><button aria-controls="mobile-menu"><svg width="16" height="16"></svg></button></header>`;
  expect(await problemsIn(checkHeaderContrast, page)).toEqual([
    "/: no text found in the header",
    "/: no text found in the phone header",
    "/: the phone menu doesn't open",
  ]);
});
