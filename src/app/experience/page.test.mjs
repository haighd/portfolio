import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import ExperiencePage from "./page";

test("the Experience page lists each degree as the resume words it", async () => {
  const html = renderToStaticMarkup(await ExperiencePage());
  const section = html.split(">Education</h2>")[1]?.split("</ul>")[0] ?? "";
  const degrees = section
    .split("</li>")
    .slice(0, -1)
    .map((item) => item.replaceAll("&amp;", "&").match(/(?<=>)[^<>]+?(?= ?<)/g));

  expect(degrees).toEqual([
    [
      "Master of Science (M.S.), Analytics",
      "Georgia Institute of Technology, Atlanta, GA",
      "Jul 2018 – Aug 2020",
    ],
    [
      "Master of Engineering (M.Eng.), Healthcare Systems Engineering",
      "Lehigh University, Bethlehem, PA",
      "Jul 2015 – May 2018",
    ],
    [
      "Bachelor of Science (B.S.), Applied Science & Technical Studies",
      "Thomas Edison State University, Trenton, NJ",
      "Jan 2014 – Mar 2015",
    ],
  ]);
  expect(section).toContain('<ul role="list"');
  // Search results would otherwise read "GAJul 2018"
  expect(section).toContain("Atlanta, GA <span");
});

// Search results open a section by its id, so two sections can't share one
test("search can find Education by degree and open each role", async () => {
  const html = renderToStaticMarkup(await ExperiencePage());
  const education = html.match(/<h2 [^>]*id="education"[^>]*>/)?.[0];

  expect(education).toContain('data-search-words="Degrees"');
  expect(education).toContain('data-pagefind-index-attrs="data-search-words"');

  const ids = [...html.matchAll(/<h2 [^>]*id="([^"]+)"/g)].map(([, id]) => id);
  expect(ids).toHaveLength(html.match(/<h2\b/g).length);
  expect(new Set(ids).size).toBe(ids.length);
});
