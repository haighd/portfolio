import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import AboutPage from "@/app/about/page";
import { BlogPostCard } from "./blog-post-card";
import { ProjectsFilter } from "./projects-filter";

const project = (slug, more) => ({
  slug,
  title: `Project ${slug}`,
  description: "About it",
  techStack: ["Python"],
  order: 1,
  image: `/static/${slug}.webp`,
  ...more,
});
const projects = renderToStaticMarkup(
  createElement(ProjectsFilter, {
    allTech: ["Python"],
    projects: ["one", "two"]
      .map((slug) =>
        project(slug, {
          github: `https://github.com/x/${slug}`,
          liveUrl: `https://${slug}.example.com`,
        })
      )
      .concat(project("three", { private: true })),
  })
);
const posts = ["one", "two"]
  .map((slug) =>
    renderToStaticMarkup(
      createElement(BlogPostCard, {
        post: {
          slug,
          title: `Post ${slug}`,
          description: "About it",
          publishedDate: "2026-01-02",
          readingTime: 3,
          tags: [],
        },
      })
    )
  )
  .join("");

const links = (html) => {
  const found = [];
  // Screen readers skip hidden text, such as the arrows
  html = new HTMLRewriter()
    .on('[aria-hidden="true"]', { element: (element) => void element.remove() })
    .transform(html);
  new HTMLRewriter()
    .on("a", {
      element(element) {
        found.push({
          href: element.getAttribute("href"),
          label: element.getAttribute("aria-label"),
          text: "",
        });
      },
      text(chunk) {
        found.at(-1).text += chunk.text;
      },
    })
    .transform(html);
  return found.map(({ label, ...link }) => ({
    ...link,
    label,
    name: label ?? link.text,
  }));
};

// Screen readers can list links without the text around them.
test.each([
  ["project", projects, 10],
  ["blog", posts, 4],
])("%s cards don't reuse a link name for another page", (_, html, count) => {
  const found = links(html);
  expect(found).toHaveLength(count);
  const pages = Map.groupBy(found, (link) => link.name);
  for (const [name, same] of pages) {
    expect(name).not.toContain("→");
    expect([name, new Set(same.map((link) => link.href)).size]).toEqual([name, 1]);
  }
});

test("labels are only on elements that support them", () => {
  expect(projects).toContain(
    'Private<span class="sr-only"> repository</span>'
  );
  expect(projects).not.toMatch(/<span[^>]*aria-label/);
});

test("the search index skips the project filters", () => {
  expect(projects).toMatch(
    /<div[^>]*aria-label="Project filters"[^>]*data-pagefind-ignore/
  );
});

test("only the first project screenshot loads right away", () => {
  const images = projects.match(/<img[^>]*>/g);
  expect(images.map((image) => image.includes('loading="lazy"'))).toEqual([
    false,
    true,
    true,
  ]);
});

test("the About page's links fit small screens and match their visible text", async () => {
  const html = renderToStaticMarkup(await AboutPage());
  const resume = links(html).find((link) => link.href.endsWith(".pdf"));
  const row = html.match(/<div class="([^"]*)"><a[^>]*href="\/experience"/)[1];

  expect(resume.text).toBe("Download Resume");
  expect(resume.name).toContain(resume.text);
  expect(row.split(" ")).toContain("flex-wrap");
});
