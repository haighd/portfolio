import { expect, test } from "bun:test";
import { compile } from "tailwindcss";

// The theme button sets a `.dark` class, so `dark:` styles must follow that
// class, not the computer's light/dark setting.
test("dark: styles follow the .dark class", async () => {
  const css = await Bun.file(`${import.meta.dir}/globals.css`).text();
  const { build } = await compile(css, {
    loadStylesheet: async (id, base) => {
      const path = Bun.resolveSync(`${id}/index.css`, import.meta.dir);
      return { path, base, content: await Bun.file(path).text() };
    },
  });
  const output = build(["dark:hidden"]);

  expect(output).toContain("dark\\:hidden");
  expect(output).toContain(":where(.dark, .dark *)");
  expect(output).not.toContain("prefers-color-scheme");
});
