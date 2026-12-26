import { expect, test } from "bun:test";
import { compile } from "tailwindcss";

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

test("smooth scrolling is only for people who allow motion", async () => {
  const output = await buildStyles([]);

  expect(output.match(/scroll-behavior/g)).toHaveLength(1);
  expect(output).toMatch(
    /@media \(prefers-reduced-motion: no-preference\) \{\s*html \{\s*scroll-behavior: smooth/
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
