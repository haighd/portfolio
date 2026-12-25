import { expect, test } from "bun:test";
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
