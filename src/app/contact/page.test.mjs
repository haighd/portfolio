import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ContactPage from "./page";

test("the Contact page offers the site's resume file", () => {
  const html = renderToStaticMarkup(createElement(ContactPage));
  const link = html.match(/<a [^>]*\.pdf"[^>]*>.*?<\/a>/)?.[0] ?? "";
  const href = "/static/dan-haight-resume.pdf";

  expect(link).toContain(` href="${href}"`);
  expect(link).toContain(' download="Dan Haight - Resume.pdf"');
  expect(link).toEndWith("Download resume</a>");
  expect(existsSync(`${import.meta.dir}/../../../public${href}`)).toBe(true);
});
