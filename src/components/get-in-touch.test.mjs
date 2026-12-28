import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import BlogPostPage from "@/app/blog/[slug]/page";
import UnitedHealthStoryPage from "@/app/experience/unitedhealth/page";
import ProjectPage from "@/app/projects/[slug]/page";
import { getBlogPosts, getProjects } from "@/lib/content";

// Search leaves the line out, or every page would match "question"
const line =
  /<\/article><p data-pagefind-ignore[^>]*>Have a question about this\? <a [^>]*href="\/contact"[^>]*>Get in touch<\/a>\.<\/p>/g;

test("the story and every post and project page end with a way to get in touch", async () => {
  const pages = [["story", UnitedHealthStoryPage()]];
  for (const [Page, items] of [
    [BlogPostPage, await getBlogPosts()],
    [ProjectPage, await getProjects()],
  ]) {
    expect(items.length).toBeGreaterThan(0);
    for (const { slug } of items) {
      pages.push([slug, await Page({ params: Promise.resolve({ slug }) })]);
    }
  }

  for (const [name, page] of pages) {
    const found = renderToStaticMarkup(page).match(line) ?? [];
    expect([name, found.length]).toEqual([name, 1]);
  }
});
