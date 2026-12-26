import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MDXContent } from "@/components/mdx-content";
import { metadata as layout } from "./layout";
import { metadata as notFound } from "./not-found";

test("the 404 page has its own tab title", () => {
  expect(notFound).toMatchObject({
    title: "Page not found",
  });
});

// Missing pages have no address of their own to give search engines
test("only the 404 page has no official address", () => {
  expect(layout.alternates?.canonical).toBe("./");
  expect(notFound.alternates?.canonical).toBeNull();
});

test("pages have a link-preview image by default", () => {
  const image = "https://danalytics.info/api/og";
  expect(layout.openGraph?.images).toMatchObject([{ url: image }]);
  expect(layout.twitter?.images).toEqual([image]);
});

// Next.js copies these to every page, so a shared page would look like the home page
test("the layout leaves link-preview titles and descriptions to each page", () => {
  for (const preview of [layout.openGraph, layout.twitter]) {
    expect(preview).not.toHaveProperty("title");
    expect(preview).not.toHaveProperty("description");
  }
});

test("code blocks can be scrolled with the keyboard", () => {
  const code =
    "const {jsx}=arguments[0];return{default:({components:c})=>jsx(c.pre,{children:'x'})}";
  expect(renderToStaticMarkup(createElement(MDXContent, { code }))).toContain(
    '<pre tabindex="0"'
  );
});
