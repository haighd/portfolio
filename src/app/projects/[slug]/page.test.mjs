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

test("a project page shows its screenshot under the header when it has one", async () => {
  const projects = await getProjects();
  expect(projects.some(({ image }) => image)).toBe(true);

  for (const { slug, title, image } of projects) {
    const params = Promise.resolve({ slug });
    const html = renderToStaticMarkup(await ProjectPage({ params }));
    const shown = html.match(/<\/header><img [^>]*>/)?.[0];

    expect([slug, Boolean(shown)]).toEqual([slug, Boolean(image)]);
    if (image) {
      expect(shown).toContain(`alt="Screenshot of ${Bun.escapeHTML(title)}"`);
      expect(shown).toContain(encodeURIComponent(image));
    }
  }
});
