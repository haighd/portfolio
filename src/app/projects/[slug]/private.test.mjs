import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { getProjects } from "@/lib/content";
import ProjectPage from "./page";

test("a private project says so in words, without a button that does nothing", async () => {
  const projects = await getProjects();
  expect(projects.some((project) => project.private)).toBe(true);

  for (const project of projects) {
    const params = Promise.resolve({ slug: project.slug });
    const html = renderToStaticMarkup(await ProjectPage({ params }));

    expect(html).not.toMatch(/<button[^>]* disabled/);
    expect([
      project.slug,
      html.includes("The code for this project is private."),
    ]).toEqual([project.slug, Boolean(project.private)]);
  }
});
