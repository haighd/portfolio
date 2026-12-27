import { expect, test } from "bun:test";
import { tagPageTitle } from "./page-metadata";

test.each([
  ["nextjs", "Next.js"],
  ["tailwindcss", "Tailwind CSS"],
  ["typescript", "TypeScript"],
  ["mdx", "MDX"],
  ["portfolio", "Portfolio"],
])("the title of the %s tag page says %s", (tag, name) => {
  expect(tagPageTitle(tag)).toBe(`Posts tagged "${name}"`);
});
