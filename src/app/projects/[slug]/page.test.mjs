import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { getProjects } from "@/lib/content";
import ProjectPage from "./page";

test("the Parcel page says that its demo has sample data", async () => {
  const params = Promise.resolve({ slug: "parcel" });
  const html = renderToStaticMarkup(await ProjectPage({ params }));
  const link = html.match(/<a [^>]*href="https:\/\/parcel[^>]*>/)?.[0];

  // Screen readers read the note with the link
  expect(link).toContain(' aria-describedby="live-note"');
  // Under the demo button, still in the page's header
  expect(html).toMatch(
    /Live Demo<\/a><\/div><p id="live-note"[^>]*>[^<]*Load demo shipment data[^<]*<\/p><\/header>/
  );
});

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
