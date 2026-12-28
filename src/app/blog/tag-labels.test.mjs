import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BlogPostCard } from "@/components/blog-post-card";
import { getAllBlogTags, getBlogPosts } from "@/lib/content";
import { capitalizeTag } from "@/lib/utils";
import PostPage, { generateMetadata } from "./[slug]/page";
import BlogPage from "./page";

const allTags = await getAllBlogTags();
const post = (await getBlogPosts()).find(({ tags }) => tags?.length);
const params = Promise.resolve({ slug: post?.slug });
// With no tagged post published, there is no page to check
const testPost = test.skipIf(!post);

// The address and text of each tag link, as they look in HTML
const tagLinks = (html) =>
  [
    ...html.matchAll(/<a[^>]*href="(\/blog\/tags\/[^"]*)"[^>]*>(.*?)<\/a>/gs),
  ].map(([, href, label]) => [href, label.replace(/<[^>]*>/g, "")]);

// The same, with the name that the tag's own page shows
const expected = (tags) =>
  tags.map((tag) =>
    [
      `/blog/tags/${encodeURIComponent(tag.toLowerCase())}`,
      capitalizeTag(tag),
    ].map((text) => renderToStaticMarkup(text))
  );

test("tag labels on a post card use the tag pages' names", () => {
  const tags = ["nextjs", "tailwindcss", "Data Science", "R&D's"];
  const card = createElement(BlogPostCard, {
    post: { slug: "one", publishedDate: "2026-01-02", tags },
  });
  const links = tagLinks(renderToStaticMarkup(card));
  expect(links[0]).toEqual(["/blog/tags/nextjs", "Next.js"]);
  expect(links).toEqual(expected(tags));
});

test("tag labels at the top of the blog page use the tag pages' names", async () => {
  const links = tagLinks(renderToStaticMarkup(await BlogPage()));
  // The post cards below have tags too
  expect(links.slice(0, allTags.length)).toEqual(expected(allTags));
});

testPost("tag labels on a post use the tag pages' names", async () => {
  const html = renderToStaticMarkup(await PostPage({ params }));
  // The post's own text can link to tag pages too
  const header = html.slice(0, html.indexOf("</header>"));
  expect(tagLinks(header)).toEqual(expected(post.tags));
});

testPost("a shared post's tags use the tag pages' names", async () => {
  const { openGraph } = await generateMetadata({ params });
  expect(openGraph.tags).toEqual(post.tags.map(capitalizeTag));
});
