import { afterAll, beforeAll, expect, setSystemTime, test } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

let act, hydrateRoot, renderToString, Footer;
// Not at the top level: a name filter can skip every test here, and then afterAll too
beforeAll(async () => {
  GlobalRegistrator.register();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  ({ act } = await import("react"));
  ({ hydrateRoot } = await import("react-dom/client"));
  ({ renderToString } = await import("react-dom/server"));
  ({ Footer } = await import("./footer"));
});

afterAll(() => {
  setSystemTime();
  return GlobalRegistrator.unregister();
});

// Pages are built once per deploy, which can be long before a visit
test("the copyright year follows the visitor's clock, not the build's", async () => {
  setSystemTime(new Date("2026-12-15T12:00:00Z"));
  // Called once, like the server component it is
  const footer = Footer();
  const page = document.body.appendChild(document.createElement("div"));
  page.innerHTML = renderToString(footer);
  expect(page.textContent).toContain("© 2026 Dan Haight");

  setSystemTime(new Date("2027-01-15T12:00:00Z"));
  const errors = [];
  const root = await act(async () =>
    hydrateRoot(page, footer, {
      onRecoverableError: (error) => errors.push(error),
    })
  );
  expect(page.textContent).toContain("© 2027 Dan Haight");
  expect(errors).toEqual([]);
  await act(async () => root.unmount());
});
