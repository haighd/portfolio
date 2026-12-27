import { afterAll, beforeAll, expect, test } from "bun:test";
import {
  checkLinkHover,
  checkPrintedCards,
  launchBrowser,
} from "./check-browser.mjs";

let browser;
beforeAll(async () => void (browser = await launchBrowser()));
afterAll(() => browser.close());

// Serves one page at every address and returns what `check` reports for it.
const problemsIn = async (check, body) => {
  const server = Bun.serve({
    port: 0,
    fetch: () =>
      new Response(`<!doctype html><main>${body}</main>`, {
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
const cards = (style) => `
  <style>.sr-only { position: absolute; clip-path: inset(50%) } ${style}</style>
  <section>${["One", "Two"]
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

test("reports a projects page without cards", async () => {
  expect(await problemsIn(checkPrintedCards, "")).toEqual([
    "/projects: no project cards found",
  ]);
});

const link = (style) =>
  `<style>a { color: teal; transition: all 5s } ${style}</style><p><a href="/x">x</a></p>`;
const faded = (mode) =>
  `/blog/building-my-portfolio: "x" changes color under the mouse in ${mode} mode`;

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
