import { afterEach, expect, setSystemTime, test } from "bun:test";
import { GET } from "./route";

afterEach(() => {
  setSystemTime();
});

test("the feed only changes when a post does", async () => {
  setSystemTime(new Date("2026-01-01"));
  const before = await (await GET()).text();
  setSystemTime(new Date("2026-06-01"));
  const after = await (await GET()).text();

  expect(before).toContain("<item>");
  expect(after).toBe(before);
});
