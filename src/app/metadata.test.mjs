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

test("pages have a link-preview image by default", () => {
  const image = "https://danalytics.info/api/og";
  expect(layout.openGraph?.images).toMatchObject([{ url: image }]);
  expect(layout.twitter?.images).toEqual([image]);
});

test("code blocks can be scrolled with the keyboard", () => {
  const code =
    "const {jsx}=arguments[0];return{default:({components:c})=>jsx(c.pre,{children:'x'})}";
  expect(renderToStaticMarkup(createElement(MDXContent, { code }))).toContain(
    '<pre tabindex="0"'
  );
});
