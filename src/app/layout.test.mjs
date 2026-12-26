import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import RootLayout from "./layout";

// globals.css turns on smooth scrolling. Without this attribute, Next.js leaves
// it on while it changes pages, and pages with several sections open partway
// down or at the bottom.
test("Next.js turns off smooth scrolling while it changes pages", () => {
  const html = renderToStaticMarkup(RootLayout({ children: null }));

  expect(html).toMatch(/^<html[^>]* data-scroll-behavior="smooth"/);
});
