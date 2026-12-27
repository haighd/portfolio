import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import AboutPage from "./about/page";
import ContactPage from "./contact/page";
import ExperiencePage from "./experience/page";
import HomePage from "./page";
import SkillsPage from "./skills/page";

// Safari's screen reader doesn't announce a list without bullets as a list
// unless it has this role.
test.each([
  ["Home", HomePage],
  ["About", AboutPage],
  ["Skills", SkillsPage],
  ["Contact", ContactPage],
  ["Experience", ExperiencePage],
])("lists without bullets on %s are announced as lists", async (_, Page) => {
  const html = renderToStaticMarkup(await Page());
  const plain = html
    .match(/<[uo]l\b[^>]*>/g)
    .filter((list) => !/list-(disc|decimal)/.test(list));

  expect(plain.length).toBeGreaterThan(0);
  for (const list of plain) expect(list).toContain('role="list"');
});
