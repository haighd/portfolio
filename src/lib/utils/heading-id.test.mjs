import { expect, test } from "bun:test";
import { headingId } from "./heading-id";

test.each([
  ["Key Features", "key-features"],
  ["What's Next?", "whats-next"],
  ["Merck & Co. Director, Analytics", "merck-co-director-analytics"],
  ["  1. Setup  ", "1-setup"],
])("%s becomes %s", (heading, id) => {
  expect(headingId(heading)).toBe(id);
});
