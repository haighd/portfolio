import { afterEach, beforeAll, beforeEach, expect, test } from "bun:test";
import { getRelatedPosts } from "./content";

let blog;
let published;
// Loaded here, so that a name filter can skip this file before Velite has run
beforeAll(async () => {
  ({ blog } = await import("#site/content"));
  published = [...blog];
});

const usePosts = (...posts) => blog.splice(0, blog.length, ...posts);
const post = (slug, publishedDate, tags) => ({ slug, publishedDate, tags });
const related = async (...args) =>
  (await getRelatedPosts(...args)).map(({ slug }) => slug);

beforeEach(() =>
  usePosts(
    post("current", "2026-01-01", ["Data Science", "career"]),
    post("no-match", "2026-06-01", ["react"]),
    post("one-match", "2026-03-01", ["career"]),
    post("two-matches", "2026-02-01", ["data science", "Career"])
  )
);
afterEach(() => usePosts(...published));

test("related posts share the most tags first, whatever the capital letters", async () => {
  expect(await related("current")).toEqual([
    "two-matches",
    "one-match",
    "no-match",
  ]);
});

test("a tag that a post lists twice counts once", async () => {
  usePosts(...blog, post("repeats", "2025-01-01", ["career", "Career"]));
  expect(await related("current")).toEqual([
    "two-matches",
    "one-match",
    "repeats",
  ]);
});

test("related posts stop at the limit", async () => {
  expect(await related("current", 1)).toEqual(["two-matches"]);
});

test("a post without tags gets the newest other posts", async () => {
  usePosts(...blog, post("untagged", "2026-07-01", []));
  expect(await related("untagged", 2)).toEqual(["no-match", "one-match"]);
});

test("the only post has no related posts", async () => {
  usePosts(blog[0]);
  expect(await related("current")).toEqual([]);
});
