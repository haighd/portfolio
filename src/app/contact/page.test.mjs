import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ContactPage from "./page";

test("the Contact page offers the site's resume file", () => {
  const html = renderToStaticMarkup(createElement(ContactPage));
  const [, href, download, content] = html.match(
    /<a[^>]*href="([^"]*\.pdf)"[^>]*download="([^"]*)"[^>]*>(.*?)<\/a>/
  );

  expect(existsSync(`${import.meta.dir}/../../../public${href}`)).toBe(true);
  expect(download).toBe("Dan Haight - Resume.pdf");
  expect(content).toEndWith("Download resume");
});
