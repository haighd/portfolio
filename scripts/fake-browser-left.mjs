// Loaded before the tests by name-filter.test.mjs. Fails a run that ends with the
// fake browser still on.
import { afterAll } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

afterAll(() => {
  if (GlobalRegistrator.isRegistered) throw new Error("Fake browser left on");
});
