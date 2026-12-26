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

test("pages print in the light theme", async () => {
  const output = await buildStyles(["dark:hidden"]);
  // Drop each `@media screen` block. What's left is what a printer sees.
  const printed = output.replace(/^( *)@media screen \{\n[\s\S]*?^\1\}\n/gm, "");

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
