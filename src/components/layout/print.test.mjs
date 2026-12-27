import { afterAll, expect, mock, test } from "bun:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const navigation = { ...(await import("next/navigation")) };
mock.module("next/navigation", () => ({
  ...navigation,
  usePathname: () => "/",
  useRouter: () => ({ push() {} }),
}));
afterAll(() => mock.module("next/navigation", () => navigation));

const { default: HomePage } = await import("../../app/page");
const { Header } = await import("./header");
const { ProjectCard } = await import("../project-card");

// Walks the markup and returns the classes of every element around `tag`.
const ancestorClasses = async (html, tag) => {
  const open = [];
  const found = [];
  await new HTMLRewriter()
    .on("*", {
      element(element) {
        if (element.tagName === tag) found.push(open.join(" "));
        if (!element.canHaveContent || element.selfClosing) return;
        open.push(element.getAttribute("class") ?? "");
        element.onEndTag(() => void open.pop());
      },
    })
    .transform(new Response(html))
    .text();
  return found;
};

test("header buttons don't print", async () => {
  const buttons = await ancestorClasses(
    renderToStaticMarkup(createElement(Header)),
    "button"
  );

  expect(buttons.length).toBeGreaterThan(0);
  for (const classes of buttons) expect(classes).toContain("print:hidden");
});

// In one column, the photo doesn't fit under the introduction and starts page 2.
test("the home photo prints beside the introduction", async () => {
  const [photo] = await ancestorClasses(
    renderToStaticMarkup(await HomePage()),
    "img"
  );

  expect(photo).toContain("print:grid-cols-[3fr_2fr]");
});

// A card split between two printed pages lost its title, text, and links.
test("a project card prints on one page", () => {
  const card = renderToStaticMarkup(
    createElement(ProjectCard, {
      project: { slug: "a", title: "A", description: "B", image: "/a.png" },
    })
  );

  const classes = card.match(/^<div class="([^"]*)"/)[1].split(" ");
  expect(classes).toContain("break-inside-avoid");
  // Side by side, two cards fit on page 1. Stacked, page 1 is half blank.
  // On small paper, such as A6, that cuts off the text, so those cards stay stacked.
  expect(classes).toContain("flex-col");
  const wide = "print:min-[30rem]:";
  expect(classes).toContain(`${wide}flex-row-reverse`);
  const image = card.match(/<img [^>]*class="([^"]*)"/)[1].split(" ");
  expect(image).toContain(`${wide}w-2/5`);
  const printed = [...classes, ...image].filter((c) => c.startsWith("print:"));
  expect(printed.filter((c) => !c.startsWith(wide))).toEqual([]);
});
