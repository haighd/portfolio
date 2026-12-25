import { expect, test } from "bun:test";
import sitemap from "./sitemap";

test("only the Now page and blog posts have a last-changed date", async () => {
  const dated = (await sitemap()).filter((page) => page.lastModified);

  expect(dated.length).toBeGreaterThan(0);
  for (const { url } of dated) {
    expect(url).toMatch(/\/now$|\/blog\/[^/]+$/);
  }
});
