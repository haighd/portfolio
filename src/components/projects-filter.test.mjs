import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ProjectsFilter } from "./projects-filter";

test("only offers technology that two or more projects share", () => {
  const project = (slug, techStack) => ({
    slug,
    title: slug,
    description: "About it",
    order: 1,
    techStack,
  });
  const html = renderToStaticMarkup(
    createElement(ProjectsFilter, {
      projects: [
        project("one", ["Python", "React"]),
        project("two", ["Python"]),
      ],
      allTech: ["Python", "React"],
    })
  );

  const filters = [...html.matchAll(/<button[^>]*aria-pressed[^>]*>([^<]+)</g)];
  expect(filters.map(([, name]) => name)).toEqual(["Python"]);
});
