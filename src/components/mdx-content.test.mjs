import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MDXContent } from "./mdx-content";
import { Prose } from "./ui";

// The accent color fades below the readable contrast of 4.5 if it's see-through
test("links in long text keep their color under the mouse", () => {
  const code = `const { jsx } = arguments[0];
    return { default: ({ components }) => jsx(components.a, { href: "/x", children: "x" }) };`;
  const html = renderToStaticMarkup(
    createElement(Prose, null, createElement(MDXContent, { code }))
  );

  expect(html).toContain('href="/x"');
  const [prose, link] = [...html.matchAll(/<(?:div|a) [^>]*class="([^"]*)"/g)].map(
    (match) => match[1].replaceAll("&amp;", "&").split(" ")
  );
  expect(link).toContain("text-accent");
  expect(prose).toContain("[&_a]:text-accent");
  // Nothing else may change under the mouse, such as the opacity
  const hover = (classes) => classes.filter((name) => name.includes("hover"));
  expect(hover(link)).toEqual(["hover:decoration-2"]);
  expect(hover(prose)).toEqual(["[&_a:hover]:decoration-2"]);
});

test("a wide table scrolls by itself, and a keyboard can reach it", () => {
  const code = `const { jsx } = arguments[0];
    return { default: ({ components }) => jsx(components.table, { children: null }) };`;
  const html = renderToStaticMarkup(createElement(MDXContent, { code }));

  expect(html).toMatch(/^<div role="group" aria-label="Scrollable table" tabindex="0" class="[^"]*overflow-x-auto[^"]*"><table/);
});
