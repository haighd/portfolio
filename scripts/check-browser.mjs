// Checks in a real browser what class names can't prove: whether a long search word
// fits in the search box, how project cards print,
// and whether links in long text keep their color under the mouse.
// Uses Playwright's own Chromium, without a window. `bun run setup:browser` downloads it.

import { getDocumentProxy } from "unpdf";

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
    // A click does nothing until React has started, so try again
    for (let tries = 0; tries < 20 && !(await input.isVisible()); tries++) {
      await button.click();
      await input.waitFor({ timeout: 500 }).catch(() => {});
    }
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
    const hasFocus = () =>
      message.evaluate((element) => element === document.activeElement);
    for (let tabs = 0; tabs < 5 && !(await hasFocus()); tabs++)
      await page.keyboard.press("Tab");
    const reached = await hasFocus();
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

export async function checkInBrowser(baseUrl) {
  const browser = await launchBrowser();
  try {
    return [
      ...(await checkPrintedCards(browser, baseUrl)),
      ...(await checkLinkHover(browser, baseUrl)),
      ...(await checkLongSearch(browser, baseUrl)),
    ];
  } finally {
    await browser.close();
  }
}
