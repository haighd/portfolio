// Checks in a real browser what class names can't prove: whether a long search word
// fits in the search box, how project cards print,
// and whether links in long text keep their color under the mouse.
// It also checks where the home page's result links land, and that box sizes stay on one line.
// It checks that the header's text is readable over any picture that scrolls under it.
// Uses Playwright's own Chromium, without a window. `bun run setup:browser` downloads it.

import { getDocumentProxy } from "unpdf";
import { contrast } from "./contrast.mjs";

// Debug mode opens windows. Playwright reads the setting once, while it loads.
process.env.PWDEBUG = "0";
const { chromium } = await import("playwright-core");

export const launchBrowser = () => {
  // With this address, Playwright would start an installed Chrome through Selenium.
  // It reads the address at each launch.
  delete process.env.SELENIUM_REMOTE_URL;
  return chromium.launch();
};

async function open(page, path, baseUrl) {
  const response = await page.goto(new URL(path, baseUrl).href);
  // The 404 page has links too, so a moved page could pass by accident
  if (!response.ok()) throw new Error(`${path}: got ${response.status()}`);
}

// Presses Tab until the element has focus. Returns false if it takes more than `limit`.
async function tabTo(page, target, limit) {
  const hasFocus = () =>
    target.evaluate((element) => element === document.activeElement);
  for (let tabs = 0; tabs < limit && !(await hasFocus()); tabs++)
    await page.keyboard.press("Tab");
  return hasFocus();
}

// Clicks the button until the element shows. A click does nothing until React has started.
async function clickToOpen(button, element) {
  for (let tries = 0; tries < 20 && !(await element.isVisible()); tries++) {
    await button.click();
    await element.waitFor({ timeout: 500 }).catch(() => {});
  }
  return element.isVisible();
}

// Prints the page and returns each sheet's text, without spaces, and its link addresses.
async function printSheets(page) {
  const pdf = await getDocumentProxy(
    new Uint8Array(await page.pdf({ format: "Letter" }))
  );
  const sheets = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const sheet = await pdf.getPage(number);
    const { items } = await sheet.getTextContent();
    const text = items.map(({ str }) => str).join("");
    const links = (await sheet.getAnnotations()).map(({ url }) => url);
    sheets.push({ text: text.replace(/\s/g, ""), links });
  }
  return sheets;
}

// Each card's title, text, and links must print together on one sheet.
export async function checkPrintedCards(browser, baseUrl) {
  const page = await browser.newPage();
  try {
    await open(page, "/projects", baseUrl);
    await page.evaluate(async () => {
      // Pictures below the screen load late, and a card without its picture is shorter
      for (const image of document.images) image.loading = "eager";
      await Promise.all([...document.images].map((image) => image.decode()));

      // React can rebuild the cards at any moment, so read them as the print starts
      window.addEventListener("beforeprint", () => {
        let linkNumber = 0;
        window.printedCards = [...document.querySelectorAll("main h3")].map(
          (title) => {
            // The links under the text are the last part of a card
            let card = title;
            while (card && !card.querySelector("a:not(h3 a)")) {
              card = card.parentElement.closest("main *");
            }
            // Without its own links, a card has no end, or grows into the next one
            if (!card || card.querySelectorAll("h3").length > 1) {
              return { title: title.textContent };
            }
            const walker = document.createTreeWalker(
              card,
              NodeFilter.SHOW_TEXT
            );
            let text = "";
            while (walker.nextNode()) {
              const { parentElement, data } = walker.currentNode;
              if (!parentElement.closest(".sr-only")) text += data;
            }
            return {
              title: title.textContent,
              text: text.replace(/\s/g, ""),
              links: [...card.querySelectorAll("a")].map((link) => {
                // Links can share an address, and one link can print as several,
                // so number each one to find it on the printed page
                link.search = `card-link=${++linkNumber}`;
                return link.href;
              }),
            };
          }
        );
      });
    });

    const sheets = await printSheets(page);
    const cards = await page.evaluate(() => window.printedCards);
    if (cards.length === 0) return ["/projects: no project cards found"];

    return cards
      .filter(
        ({ text, links }) =>
          !text ||
          !sheets.some(
            (sheet) =>
              sheet.text.includes(text) &&
              links.every((link) => sheet.links.includes(link))
          )
      )
      .map(
        ({ title }) =>
          `/projects: "${title}" doesn't print with its title, text, and links on one page`
      );
  } finally {
    await page.close();
  }
}

// What decides the color that a visitor sees. A faded parent fades the link too.
const visibleColor = (link) =>
  link.evaluate((element) => {
    // Jump to the end of any color change instead of waiting for it
    for (const change of document.getAnimations()) {
      if (change instanceof CSSTransition) change.finish();
    }
    const parts = [getComputedStyle(element).color];
    for (let node = element; node; node = node.parentElement) {
      const { opacity, filter } = getComputedStyle(node);
      parts.push(`${opacity} ${filter}`);
    }
    return parts.join(", ");
  });

// The accent color drops below the readable contrast of 4.5 if it fades.
export async function checkLinkHover(browser, baseUrl) {
  const path = "/blog/building-my-portfolio";
  const problems = [];
  for (const colorScheme of ["light", "dark"]) {
    const page = await browser.newPage({ colorScheme });
    try {
      await open(page, path, baseUrl);
      const links = await page.locator("main p a").all();
      if (links.length === 0)
        problems.push(`${path}: no links found in the text`);
      for (const link of links) {
        await page.mouse.move(0, 0);
        const before = await visibleColor(link);
        await link.hover();
        if ((await visibleColor(link)) !== before) {
          problems.push(
            `${path}: "${await link.innerText()}" changes color under the mouse in ${colorScheme} mode`
          );
        }
      }
    } finally {
      await page.close();
    }
  }
  return problems;
}

// "No results found" repeats what was typed, and one long word has nowhere to break.
// The screen is as small as a sideways phone's at a high zoom level, with large text.
export async function checkLongSearch(browser, baseUrl) {
  const page = await browser.newPage({ viewport: { width: 320, height: 140 } });
  try {
    const devTools = await page.context().newCDPSession(page);
    await devTools.send("Page.setFontSizes", { fontSizes: { standard: 32 } });
    await open(page, "/", baseUrl);
    const button = page.getByRole("button", { name: /search/i }).first();
    const input = page.getByRole("combobox");
    await clickToOpen(button, input);
    const typed = "zq".repeat(1000);
    await input.fill(typed);
    const message = page.getByRole("status").filter({ hasText: "zqzq" });
    const appears = await message.waitFor({ timeout: 5000 }).then(
      () => true,
      () => false
    );
    if (!appears)
      return [
        "/: the search message doesn't appear, or doesn't repeat what was typed",
      ];
    // A keyboard must reach the message, then scroll to its last line
    const reached = await tabTo(page, message, 5);
    await page.keyboard.press("End");
    const fits = await message.evaluate(async (element, typed) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      const lines = () => [...range.getClientRects()];
      // Asks the browser what is at the line's corners, so anything that hides them counts
      const isVisible = ({ left, right, top, bottom }) =>
        [left + 1, right - 1].every((x) =>
          [top + 1, bottom - 1].every(
            (y) => document.elementFromPoint(x, y) === element
          )
        );
      // Scrolling can take a moment
      for (let tries = 0; tries < 20 && !isVisible(lines().at(-1)); tries++)
        await new Promise((resolve) => setTimeout(resolve, 100));
      const showsEnd = isVisible(lines().at(-1));

      const widest = () => lines().sort((a, b) => b.width - a.width)[0];
      element.scrollTop += widest().top - element.getBoundingClientRect().top;
      return (
        element.textContent.includes(typed) &&
        // Chrome says -1 for text that only Chrome lets a keyboard reach
        element.tabIndex === 0 &&
        showsEnd &&
        isVisible(widest()) &&
        element.parentElement.getBoundingClientRect().bottom <=
          window.innerHeight
      );
    }, typed);
    return reached && fits
      ? []
      : ["/: a long word is cut off in the search message"];
  } finally {
    await page.close();
  }
}

// Tab scrolls the home page to a result. Pressing Enter before that scroll ends must
// still stop the Experience page at the role, not under the header.
export async function checkResultLinks(browser, baseUrl) {
  const viewport = { width: 390, height: 900 };
  const problems = [];
  // Each link needs a fresh page, and the first page gives the real count
  let count = 1;
  let scrolled = false;
  for (let index = 0; index < count; index++) {
    const page = await browser.newPage({
      viewport,
      reducedMotion: "no-preference",
    });
    try {
      await open(page, "/", baseUrl);
      // Before React has started, a link loads a whole new page, which hides the problem
      await page.waitForLoadState("networkidle");
      const links = page.locator('main a[href^="/experience#"]');
      count = await links.count();
      if (count === 0) return ["/: no result links found"];
      const link = links.nth(index);
      const href = await link.getAttribute("href");
      if (!(await tabTo(page, link, 40))) {
        problems.push(`/: the Tab key doesn't reach ${href}`);
        continue;
      }
      // The middle of a smooth scroll, where it moves fastest
      await page.waitForTimeout(100);
      const scrollY = await page.evaluate(() => {
        window.isHomeDocument = true;
        return window.scrollY;
      });
      if (scrollY > 0) scrolled = true;
      await page.keyboard.press("Enter");
      const opens = await page.waitForURL(`**${href}`, { timeout: 5000 }).then(
        () => true,
        () => false
      );
      if (!opens) {
        problems.push(`/: Enter doesn't open ${href}`);
        continue;
      }
      if (!(await page.evaluate(() => window.isHomeDocument))) {
        problems.push(`/: ${href} loads a whole new page`);
        continue;
      }
      const off = await page.evaluate(async () => {
        const wait = () => new Promise((resolve) => setTimeout(resolve, 500));
        let before;
        do {
          before = scrollY;
          await wait();
        } while (scrollY !== before);
        const role = document.getElementById(location.hash.slice(1));
        if (!role) return null;
        const { scrollPaddingTop } = getComputedStyle(document.documentElement);
        return Math.round(
          role.getBoundingClientRect().top - (parseFloat(scrollPaddingTop) || 0)
        );
      });
      if (off === null) problems.push(`/: ${href} has no matching role`);
      else if (Math.abs(off) > 1)
        problems.push(`/: ${href} stops ${off}px away from its role`);
    } finally {
      await page.close();
    }
  }
  // Without a scroll to interrupt, the check above proves nothing
  if (!scrolled) problems.push("/: Tab never scrolls to a result link");
  return problems;
}

// A size such as "14 x 12 x 8" is hard to read when it's split over two lines.
export async function checkBoxSizes(browser, baseUrl) {
  const path = "/blog/fewest-box-sizes";
  const problems = [];
  const page = await browser.newPage();
  try {
    await open(page, path, baseUrl);
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 900 });
      const { sizes, split, scrolls } = await page.evaluate(() => {
        const sizes = [];
        const split = [];
        // Text in the same block, such as a paragraph, reads as one line of text,
        // even when bold text or a link divides it into more than one text node.
        const blocks = [];
        const walker = document.createTreeWalker(
          document.querySelector("main"),
          NodeFilter.SHOW_TEXT
        );
        let lastBlock;
        while (walker.nextNode()) {
          let block = walker.currentNode.parentElement;
          while (/^(inline|contents)/.test(getComputedStyle(block).display))
            block = block.parentElement;
          if (block !== lastBlock) blocks.push([]);
          blocks.at(-1).push(walker.currentNode);
          lastBlock = block;
        }
        for (const texts of blocks) {
          const find = (offset) => {
            let i = 0;
            for (; offset >= texts[i].length; i++) offset -= texts[i].length;
            return [texts[i], offset];
          };
          const blockText = texts.map((text) => text.data).join("");
          for (const { 0: size, index } of blockText.matchAll(
            /\d+\s*x\s*\d+\s*x\s*\d+/g
          )) {
            const range = document.createRange();
            const [last, offset] = find(index + size.length - 1);
            range.setStart(...find(index));
            range.setEnd(last, offset + 1);
            const [first, ...others] = range.getClientRects();
            if (!first) continue; // Hidden text
            sizes.push(size);
            const middle = (first.top + first.bottom) / 2;
            if (others.some(({ top }) => top > middle))
              split.push(size.replace(/\s/g, " "));
          }
        }
        const { scrollWidth, clientWidth } = document.documentElement;
        return { sizes, split, scrolls: scrollWidth > clientWidth };
      });
      if (sizes.length === 0) problems.push(`${path}: no box sizes found`);
      for (const size of split)
        problems.push(`${path}: "${size}" is split at ${width}px`);
      if (scrolls) problems.push(`${path}: scrolls sideways at ${width}px`);
    }
  } finally {
    await page.close();
  }
  return problems;
}

// Pictures show through the header while they scroll under it. The worst color is
// the one that brings the header closest to its text, so this tries every gray.
export async function checkHeaderContrast(browser, baseUrl) {
  const problems = [];
  for (const colorScheme of ["light", "dark"]) {
    const page = await browser.newPage({ colorScheme });
    try {
      await open(page, "/", baseUrl);
      const check = async (place, root) => {
        const texts = await page.evaluate((root) => {
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = 1;
          const context = canvas.getContext("2d", { willReadFrequently: true });
          // Paints the colors over each other, as the screen does
          const paint = (...colors) => {
            for (const color of colors) {
              context.fillStyle = color;
              context.fillRect(0, 0, 1, 1);
            }
            return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
          };
          const grays = Array.from(
            { length: 256 },
            (_, i) => `rgb(${i} ${i} ${i})`
          );
          return [...document.querySelectorAll(`${root}, ${root} *`)]
            .filter(
              (element) =>
                element.checkVisibility() &&
                [...element.childNodes].some(
                  (node) => node.nodeType === Node.TEXT_NODE && node.data.trim()
                )
            )
            .map((element) => {
              const backgrounds = [];
              for (let node = element; ; node = node.parentElement) {
                backgrounds.unshift(getComputedStyle(node).backgroundColor);
                if (node.matches("header")) break;
              }
              const { color } = getComputedStyle(element);
              return {
                text: element.textContent.trim(),
                pairs: grays.map((picture) => [
                  paint(picture, ...backgrounds),
                  paint(picture, ...backgrounds, color),
                ]),
              };
            });
        }, root);
        if (texts.length === 0) problems.push(`/: no text found in ${place}`);
        for (const { text, pairs } of texts) {
          const ratio = Math.min(...pairs.map((pair) => contrast(...pair)));
          // WCAG 2.2 AA asks for 4.5 to 1
          if (ratio < 4.5)
            problems.push(
              `/: "${text}" in ${place} can drop to ${ratio.toFixed(2)}:1 over a picture in ${colorScheme} mode`
            );
        }
      };
      await page.setViewportSize({ width: 1440, height: 900 });
      await check("the header", "header");
      await page.setViewportSize({ width: 390, height: 844 });
      await check("the phone header", "header");
      const button = page.locator('header [aria-controls="mobile-menu"]');
      if (!(await clickToOpen(button, page.locator("#mobile-menu"))))
        return [...problems, "/: the phone menu doesn't open"];
      await check("the phone menu", "#mobile-menu");
    } finally {
      await page.close();
    }
  }
  return problems;
}

export async function checkInBrowser(baseUrl) {
  const browser = await launchBrowser();
  try {
    return [
      ...(await checkPrintedCards(browser, baseUrl)),
      ...(await checkLinkHover(browser, baseUrl)),
      ...(await checkLongSearch(browser, baseUrl)),
      ...(await checkResultLinks(browser, baseUrl)),
      ...(await checkBoxSizes(browser, baseUrl)),
      ...(await checkHeaderContrast(browser, baseUrl)),
    ];
  } finally {
    await browser.close();
  }
}
