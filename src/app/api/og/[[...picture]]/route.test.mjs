import { expect, test } from "bun:test";
import sharp from "sharp";
import { getProjects } from "@/lib/content";
import { pictureName } from "@/lib/utils";
import { contrast } from "../../../../../scripts/contrast.mjs";
import { GET, generateStaticParams } from "./route";

const draw = (picture, query = "") =>
  GET(new Request(`https://danalytics.info/api/og${query}`), {
    params: Promise.resolve({ picture }),
  });
const bytes = async (response) => Buffer.from(await response.arrayBuffer());

test("draws a different picture for every listed name", async () => {
  const list = await generateStaticParams();
  const pictures = await Promise.all(
    list.map(async ({ picture }) =>
      (await bytes(await draw(picture))).toString("base64")
    )
  );

  expect(new Set(pictures).size).toBe(list.length);
});

test("ignores words in the address", async () => {
  const plain = await bytes(await draw(undefined));
  const custom = await bytes(await draw(undefined, "?title=Made+up"));

  expect(custom.equals(plain)).toBe(true);
});

test("has no picture for a page that doesn't exist", async () => {
  expect((await draw(["made-up.png"])).status).toBe(404);
});

const isPlain = async (picture, area) => {
  const cut = await sharp(picture).extract(area).png().toBuffer();
  const { channels } = await sharp(cut).stats();
  return channels.every(({ stdev }) => stdev === 0);
};

test("shows Dan's photo beside his name on the home page's picture", async () => {
  const picture = await bytes(await draw(undefined));
  const face = { left: 830, top: 90, width: 200, height: 280 };
  const gap = { left: 640, top: 0, width: 60, height: 630 };

  expect(await isPlain(picture, face)).toBe(false);
  // The words stop before the photo
  expect(await isPlain(picture, gap)).toBe(true);
});

test("shows a project's screenshot beside its name when it has one", async () => {
  // Above the name and right of it, where a picture without a screenshot is plain
  const corner = { left: 540, top: 110, width: 560, height: 100 };
  const rightEdge = { left: 1145, top: 0, width: 55, height: 630 };
  const projects = await getProjects();
  expect(projects.some(({ image }) => image)).toBe(true);

  for (const { title, image } of projects) {
    const picture = await bytes(await draw([pictureName(title)]));
    expect([title, await isPlain(picture, corner)]).toEqual([title, !image]);
    // The screenshot stops before the edge
    expect([title, await isPlain(picture, rightEdge)]).toEqual([title, true]);
  }
});

// The contrast between the lightest and darkest color in part of a picture
const contrastIn = async (picture, area) => {
  const pixels = await sharp(picture)
    .extract(area)
    .removeAlpha()
    .raw()
    .toBuffer();
  const colors = [];
  for (let i = 0; i < pixels.length; i += 3)
    colors.push([...pixels.subarray(i, i + 3)]);
  const black = [0, 0, 0];
  colors.sort((a, b) => contrast(a, black) - contrast(b, black));
  return contrast(colors[0], colors.at(-1));
};

test("keeps the small text on a post's picture readable", async () => {
  const title = "How Few Box Sizes Can You Get Away With?";
  const picture = await bytes(await draw([pictureName(title)]));
  // Inside the label, away from its round corners
  const label = { left: 70, top: 66, width: 100, height: 28 };
  // The "DH" inside its circle
  const initials = { left: 70, top: 532, width: 28, height: 28 };
  const address = { left: 980, top: 525, width: 160, height: 45 };

  // WCAG 2.2 AA asks for 4.5 to 1
  expect(await contrastIn(picture, label)).toBeGreaterThanOrEqual(4.5);
  expect(await contrastIn(picture, initials)).toBeGreaterThanOrEqual(4.5);
  expect(await contrastIn(picture, address)).toBeGreaterThanOrEqual(4.5);
});
