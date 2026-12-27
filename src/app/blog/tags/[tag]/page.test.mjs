import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import TagPage, { dynamicParams, generateStaticParams } from "./page";

// Tag pages only list posts, so they would crowd the posts out of search results
test("tag pages are left out of search", async () => {
  const [params] = await generateStaticParams();
  const page = await TagPage({ params: Promise.resolve(params) });

  expect(renderToStaticMarkup(page)).toMatch(
    /^<section[^>]* data-pagefind-ignore="all"/
  );
});

test("a tag with no posts is a missing page", async () => {
  const page = TagPage({ params: Promise.resolve({ tag: "no-such-tag" }) });

  await expect(page).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
});

// Without this, the 404 page stays blank until JavaScript runs
test("an unknown tag gets the finished 404 page", () => {
  expect(dynamicParams).toBe(false);
});
