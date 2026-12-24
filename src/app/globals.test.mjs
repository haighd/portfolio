import { expect, test } from "bun:test";
import tailwind from "@tailwindcss/postcss";
import postcss from "postcss";

// The theme button sets a `.dark` class, so `dark:` styles must follow that
// class, not the computer's light/dark setting.
test("dark: styles follow the .dark class", async () => {
  const from = `${import.meta.dir}/globals.css`;
  const css = await Bun.file(from).text();
  const { root } = await postcss([tailwind()]).process(
    `${css}\n@source inline("dark:hidden");`,
    { from }
  );

  const selectors = [];
  const media = [];
  root.walkRules((rule) => {
    if (rule.selector.includes("dark\\:hidden")) selectors.push(rule.selector);
  });
  root.walkAtRules("media", (rule) => media.push(rule.params));

  expect(selectors.join()).toContain(":where(.dark, .dark *)");
  expect(media.join()).not.toContain("prefers-color-scheme");
});
