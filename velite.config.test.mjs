import { afterAll, beforeAll, expect, test } from "bun:test";
import { cp, mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import config from "./velite.config";

const root = import.meta.dir;
// The content step of the real build script, so the test covers its flags.
const { scripts } = await Bun.file(join(root, "package.json")).json();
const contentBuild = scripts.build.split("&&")[0].trim();
let site;

// Build a copy of the real config and content, inside the repo so that
// the config can still import Velite.
beforeAll(async () => {
  const cache = join(root, "node_modules/.cache");
  await mkdir(cache, { recursive: true });
  site = await mkdtemp(join(cache, "velite-test-"));
  await cp(join(root, "velite.config.ts"), join(site, "velite.config.ts"));
  await cp(join(root, "src/content"), join(site, "src/content"), {
    recursive: true,
  });
});

afterAll(async () => {
  if (site) await rm(site, { recursive: true, force: true });
});

const frontmatter = `---
title: "Test post"
description: "A test post."
slug: "test-post"
publishedDate: "2026-01-01"
---
`;

async function buildWithPost(filename, content) {
  const post = join(site, "src/content/blog", filename);
  await Bun.write(post, content);
  try {
    const build = Bun.spawn(["sh", "-c", contentBuild], {
      cwd: site,
      env: {
        ...process.env,
        PATH: `${join(root, "node_modules/.bin")}:${process.env.PATH}`,
      },
      stdout: "ignore",
      stderr: "pipe",
    });
    const output = await new Response(build.stderr).text();
    return { exitCode: await build.exited, output };
  } finally {
    await rm(post);
  }
}

const builtSlugs = async () =>
  (await Bun.file(join(site, ".velite/blog.json")).json()).map((p) => p.slug);

test("publishes a valid post", async () => {
  const post = `${frontmatter}Text.`;
  expect(await buildWithPost("test.mdx", post)).toMatchObject({ exitCode: 0 });
  expect(await builtSlugs()).toContain("test-post");
}, 30_000);

test("skips a draft whose filename starts with _", async () => {
  const draft = `${frontmatter}[Broken](/)`;
  expect(await buildWithPost("_test.mdx", draft)).toMatchObject({
    exitCode: 0,
  });
  expect(await builtSlugs()).not.toContain("test-post");
}, 30_000);

test("fails when a post has a link that Velite can't process", async () => {
  const post = `${frontmatter}[Broken](/)`;
  const { exitCode, output } = await buildWithPost("test.mdx", post);
  expect(output).toContain("EISDIR");
  expect(exitCode).toBe(1);
}, 30_000);

test("fails when a post is missing required details", async () => {
  const post = `---\ntitle: "Test post"\n---\nText.`;
  const { exitCode, output } = await buildWithPost("test.mdx", post);
  expect(output).toContain("publishedDate");
  expect(exitCode).toBe(1);
}, 30_000);

const { blog, now } = config.collections;
const post = blog.schema.innerType().shape;

// JavaScript reads "2026-02-31" as March 3 and shows some others as "Invalid Date"
test.each([
  ["publishedDate", post.publishedDate],
  ["updatedDate", post.updatedDate],
  ["lastUpdated", now.schema.shape.lastUpdated],
])("%s must be a real date, so a typo stops the build", (_, field) => {
  expect(field.safeParse("2026-01-30").success).toBe(true);
  for (const typo of ["2026-02-31", "2026-13-01", "2026-1-5", "Jan 30", ""]) {
    expect([typo, field.safeParse(typo).success]).toEqual([typo, false]);
  }
});
