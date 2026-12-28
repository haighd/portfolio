import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BlogPostCard } from "@/components/blog-post-card";
import { getAllBlogTags, getBlogPosts } from "@/lib/content";
import PostPage, { generateMetadata } from "./[slug]/page";
import BlogPage from "./page";
import TagPage from "./tags/[tag]/page";

const post = (await getBlogPosts()).find(({ tags }) => tags.includes("nextjs"));
const params = Promise.resolve({ slug: post.slug });

const tagUrl = (tag) => `/blog/tags/${encodeURIComponent(tag.toLowerCase())}`;

// Each tag's address and the name its page shows
const pages = new Map();
for (const tag of await getAllBlogTags()) {
  const html = renderToStaticMarkup(
    await TagPage({ params: Promise.resolve({ tag }) })
  );
  pages.set(tagUrl(tag), html.match(/<h1[^>]*>.*?“(.*?)”<\/h1>/s)[1]);
}

test.each([
  ["blog page", async () => BlogPage()],
  ["post card", async () => createElement(BlogPostCard, { post })],
  ["post page", async () => PostPage({ params })],
])("tag labels on the %s match the tag pages", async (_, render) => {
  const html = renderToStaticMarkup(await render());
  const labels = [
    ...html.matchAll(/<a[^>]*href="(\/blog\/tags\/[^"]*)"[^>]*>(.*?)<\/a>/gs),
  ].map(([, href, label]) => [href, label.replace(/<[^>]*>/g, "")]);

  expect(labels).toContainEqual(["/blog/tags/nextjs", "Next.js"]);
  expect(labels).toEqual(labels.map(([href]) => [href, pages.get(href)]));
});

test("a shared post's tags match the tag pages", async () => {
  const { openGraph } = await generateMetadata({ params });
  // The names above come from HTML, so write these as HTML too
  expect(openGraph.tags.map((tag) => renderToStaticMarkup(tag))).toEqual(
    post.tags.map((tag) => pages.get(tagUrl(tag)))
  );
});
