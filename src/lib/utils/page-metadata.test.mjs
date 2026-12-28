import { expect, test } from "bun:test";
import { tagPageTitle } from "./page-metadata";

test.each([
  ["nextjs", "Next.js"],
  ["tailwindcss", "Tailwind CSS"],
  ["typescript", "TypeScript"],
  ["mdx", "MDX"],
  ["portfolio", "Portfolio"],
  // Tag pages get the tag in lowercase, but labels get it as the post wrote it
  ["Data Science", "Data science"],
  // Every plain object already has something under this name
  ["constructor", "Constructor"],
])("the title of the %s tag page says %s", (tag, name) => {
  expect(tagPageTitle(tag)).toBe(`Posts tagged "${name}"`);
});
