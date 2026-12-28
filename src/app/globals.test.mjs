import { createElement } from "react";
import { afterAll, beforeAll, expect, setDefaultTimeout, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { compile } from "tailwindcss";
import { launchBrowser } from "../../scripts/check-browser.mjs";
import { CardTitle } from "../components/ui/card";
import { badgeVariants } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import ContactPage from "./contact/page";
import ProjectsPage from "./projects/page";
import SkillsPage from "./skills/page";

const buildStyles = async (classes) => {
  const css = await Bun.file(`${import.meta.dir}/globals.css`).text();
  const { build } = await compile(css, {
    loadStylesheet: async (id, base) => {
      const path = Bun.resolveSync(`${id}/index.css`, import.meta.dir);
      return { path, base, content: await Bun.file(path).text() };
    },
  });
  return build(classes);
};

// The theme button sets a `.dark` class, so `dark:` styles must follow that
// class, not the computer's light/dark setting.
test("dark: styles follow the .dark class", async () => {
  const output = await buildStyles(["dark:hidden"]);

  expect(output).toContain("dark\\:hidden");
  expect(output).toContain(":where(.dark, .dark *)");
  expect(output).not.toContain("prefers-color-scheme");
});

// Contrast ratio from the Web Content Accessibility Guidelines (WCAG)
const contrast = (...colors) => {
  const [dark, light] = colors
    .map((color) => {
      const [r, g, b] = color.match(/[0-9a-f]{2}/gi).map((hex) => {
        const value = parseInt(hex, 16) / 255;
        return value <= 0.04045
          ? value / 12.92
          : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    })
    .sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
};

test.each([":root", ".dark"])("gray text is readable in %s", async (theme) => {
  const output = await buildStyles([]);
  // One value for each theme, so no later rule replaces these
  expect(output.match(/--muted-foreground: #/g)).toHaveLength(2);
  const block = output.split(`${theme} {`)[1].split("}")[0];
  const color = (name) => block.match(new RegExp(`--${name}: (#\\w{6});`))[1];

  for (const background of ["background", "muted"]) {
    expect(
      contrast(color("muted-foreground"), color(background))
    ).toBeGreaterThanOrEqual(4.5);
  }
});

test("smooth scrolling is only for people who allow motion, and not for keyboard focus", async () => {
  const output = await buildStyles([]);

  expect(output.match(/scroll-behavior/g)).toHaveLength(1);
  expect(output).toMatch(
    /@media \(prefers-reduced-motion: no-preference\) \{\s*html:not\(:has\(:focus-visible\)\) \{\s*scroll-behavior: smooth/
  );
});

test("printed pages keep long code lines and white button labels", async () => {
  const output = await buildStyles([]);
  const print = output.match(/^@media print \{\n[\s\S]*?^\}/m)[0];

  expect(print).toMatch(/\* \{\s*print-color-adjust: exact/);
  expect(print).toMatch(
    /pre \{\s*white-space: pre-wrap;\s*overflow-wrap: anywhere/
  );
  expect(print).toMatch(/h1,\s*h2,\s*h3 \{\s*break-after: avoid/);
});

test("pages print in the light theme", async () => {
  const output = await buildStyles(["dark:hidden"]);
  // Drop each `@media screen` block. What's left is what a printer sees.
  const printed = output.replace(
    /^( *)@media screen \{\n[\s\S]*?^\1\}\n/gm,
    ""
  );

  expect(output).toContain(".dark {");
  expect(printed).toContain("--background: #ffffff");
  expect(printed).not.toContain(".dark");
  // next-themes sets an inline `color-scheme: dark`, which prints black margins.
  expect(printed).toContain("color-scheme: light !important");
});

test("focused links don't hide under the sticky header", async () => {
  const output = await buildStyles([]);
  expect(output).toMatch(/^html \{\s*scroll-padding-top: 5rem;/m);
});

// The browser can take longer than the default 5 seconds to start on a busy computer
setDefaultTimeout(30_000);

let browser;
beforeAll(async () => void (browser = await launchBrowser()));
afterAll(() => browser?.close());

test("a card title that wraps has room between its lines", async () => {
  const html = renderToStaticMarkup(
    createElement(CardTitle, null, "Two lines")
  );
  const css = await buildStyles(html.match(/[^\s"]+/g));
  const page = await browser.newPage();
  try {
    await page.setContent(
      `<!doctype html><style>${css}</style><main style="width: 1px">${html}</main>`
    );
    const lineHeight = await page.locator("h3").evaluate((title) => {
      const fontSize = parseFloat(getComputedStyle(title).fontSize);
      return title.getBoundingClientRect().height / 2 / fontSize;
    });
    expect(lineHeight).toBeGreaterThanOrEqual(1.2);
  } finally {
    await page.close();
  }
});

// Draws each piece of HTML the way a Windows contrast theme shows it
const draw = async (colorScheme, pieces) => {
  const page = await browser.newPage({ forcedColors: "active", colorScheme });
  try {
    const css = await buildStyles(pieces.join(" ").match(/[^\s"]+/g));
    const pictures = [];
    for (const piece of pieces) {
      // Hidden overflow, because the search results list cuts off its results
      await page.setContent(
        `<!doctype html><style>${css}</style><main style="width: 200px; overflow: hidden">${piece}</main>`
      );
      // Pages set this way ignore autofocus
      const focused = page.locator("[autofocus]");
      if (await focused.count()) await focused.focus();
      const picture = await page.locator("main").screenshot();
      pictures.push(picture.toString("base64"));
    }
    return pictures;
  } finally {
    await page.close();
  }
};

for (const mode of ["light", "dark"]) {
  test.each([
    [
      "the selected search result",
      `<button role="option" aria-selected="true" class="w-full px-4 py-3 bg-muted">A</button>`,
      `<button role="option" aria-selected="false" class="w-full px-4 py-3">A</button>`,
    ],
    [
      "the open page in the menu",
      `<a href="/a" aria-current="page" class="text-sm bg-muted text-foreground">A</a>`,
      `<a href="/a" class="text-sm text-muted-foreground">A</a>`,
    ],
    [
      "the section of the open page in the menu",
      `<a href="/a" aria-current="true" class="text-sm text-foreground">A</a>`,
      `<a href="/a" class="text-sm text-muted-foreground">A</a>`,
    ],
    [
      "a chosen project filter",
      `<button aria-pressed="true" class="${badgeVariants({ variant: "default" })}">A</button>`,
      `<button aria-pressed="false" class="${badgeVariants({ variant: "outline" })}">A</button>`,
      // It also lost its shape, and looked like plain text
      `<span class="inline-flex px-2.5 py-0.5 text-xs font-medium">A</span>`,
    ],
  ])(`${mode} contrast theme marks %s`, async (_, marked, ...others) => {
    const [picture, ...rest] = await draw(mode, [marked, ...others]);
    for (const other of rest) expect(picture === other).toBe(false);
  });

  test(`${mode} contrast theme shows focus on the selected search result`, async () => {
    const result = (selected, focus = "") =>
      `<button role="option" aria-selected="${selected}" ${focus} class="w-full px-4 py-3">A</button>`;
    const [focused, ...others] = await draw(mode, [
      result(true, "autofocus"),
      result(true),
      // A focus ring that the list cuts off looks like this
      result(false),
    ]);
    for (const other of others) expect(focused === other).toBe(false);
  });

  test(`${mode} contrast theme picks the colors of a chosen filter`, async () => {
    const filter = (attributes) =>
      `<button aria-pressed="true" ${attributes}>A</button>`;
    const [site, theme] = await draw(mode, [
      filter('class="bg-blue-700 text-white"'),
      filter(
        // Without forced-color-adjust, Chrome paints a box that hides the text
        'style="forced-color-adjust: none !important; background: Highlight !important; color: HighlightText !important"'
      ),
    ]);
    expect(site === theme).toBe(true);
  });
}

test.each([390, 1280])(
  "the Skills heading is as high as the Projects one at %i pixels wide",
  async (width) => {
    const page = await browser.newPage({ viewport: { width, height: 800 } });
    try {
      const tops = [];
      for (const Page of [SkillsPage, ProjectsPage]) {
        const html = renderToStaticMarkup(await Page());
        const css = await buildStyles(html.match(/[^\s"]+/g));
        await page.setContent(`<!doctype html><style>${css}</style>${html}`);
        tops.push((await page.locator("h1").boundingBox()).y);
      }
      expect(tops[0]).toBe(tops[1]);
    } finally {
      await page.close();
    }
  }
);

test.each(["", "dark"])(
  'the gap inside a button\'s focus ring shows the page with class "%s"',
  async (theme) => {
    const html = renderToStaticMarkup(createElement(Button, null, "Go"));
    const css = await buildStyles(html.match(/[^\s"]+/g));
    const page = await browser.newPage();
    try {
      await page.setContent(
        `<!doctype html><html class="${theme}"><style>${css}</style><main style="padding: 20px">${html}</main>`
      );
      await page.keyboard.press("Tab");
      const button = page.locator("button:focus-visible");
      // The ring's color fades in
      await button.evaluate((element) =>
        Promise.all(element.getAnimations().map(({ finished }) => finished))
      );
      const { x, y, height } = await button.boundingBox();
      // The six pixels left of the button: page, ring, then gap, two of each
      const row = await sharp(
        await page.screenshot({
          clip: {
            x: x - 6,
            y: Math.round(y + height / 2),
            width: 6,
            height: 1,
          },
        })
      )
        .removeAlpha()
        .raw()
        .toBuffer();
      const pixel = (index) => [...row.subarray(index * 3, index * 3 + 3)];
      expect(pixel(5)).toEqual(pixel(0));
      expect(pixel(2)).not.toEqual(pixel(0));
    } finally {
      await page.close();
    }
  }
);

test("contact details stay inside their cards when a phone's text is large", async () => {
  const html = renderToStaticMarkup(createElement(ContactPage));
  const css = await buildStyles(html.match(/[^\s"]+/g));
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  try {
    await page.setContent(
      `<!doctype html><style>${css} html { font-size: 200% }</style>${html}`
    );
    const outside = await page.evaluate(() =>
      [...document.querySelectorAll("a:has(h2) p")]
        .filter((text) => {
          const words = document.createRange();
          words.selectNodeContents(text);
          const card = text.closest("a").getBoundingClientRect();
          return words.getBoundingClientRect().right > card.right;
        })
        .map((text) => text.textContent)
    );
    expect(await page.locator("a:has(h2)").count()).toBe(3);
    expect(outside).toEqual([]);
  } finally {
    await page.close();
  }
});
