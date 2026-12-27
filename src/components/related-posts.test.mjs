import { expect, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RelatedPosts } from "./related-posts";

// Accent and gray text both drop below the readable contrast of 4.5 on an accent
// background, solid or see-through.
test("related posts stay readable while the pointer is on them", () => {
  const html = renderToStaticMarkup(
    createElement(RelatedPosts, {
      posts: [
        {
          slug: "one",
          title: "One",
          description: "About it",
          publishedDate: "2026-01-02",
        },
      ],
    })
  );

  expect(html).toContain("group-hover:text-accent");
  expect(html).not.toContain("hover:bg-accent");
});
