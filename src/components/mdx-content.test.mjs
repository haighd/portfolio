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
  expect(html).toMatch(/<a [^>]*class="text-accent [^"]*hover:decoration-2"/);
  expect(html).toContain("[&amp;_a:hover]:decoration-2");
  expect(html).not.toContain("text-accent/");
});
