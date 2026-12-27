import { afterAll, afterEach, beforeAll, expect, test } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

let act, createElement, root, CopyEmail;
// Not at the top level: a name filter can skip every test here, and then afterAll too
beforeAll(async () => {
  GlobalRegistrator.register({ url: "https://danalytics.info/contact" });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  ({ act, createElement } = await import("react"));
  ({ CopyEmail } = await import("./copy-email"));
});
afterEach(async () => {
  await act(async () => root.unmount());
});
afterAll(() => GlobalRegistrator.unregister());

/** Clicks the button with this clipboard, and returns what it and a screen reader say */
const clickCopy = async (clipboard) => {
  Object.defineProperty(navigator, "clipboard", {
    value: clipboard,
    configurable: true,
  });
  const { createRoot } = await import("react-dom/client");
  const container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  const email = "dan@danalytics.info";
  await act(async () => root.render(createElement(CopyEmail, { email })));
  const button = container.querySelector("button");
  expect(button.textContent).toBe("Copy email address");
  await act(async () => button.click());
  return [
    button.textContent,
    container.querySelector("[role=status]").textContent,
  ];
};

test("the button copies the address and says so", async () => {
  const copied = [];
  const said = await clickCopy({ writeText: async (t) => copied.push(t) });
  expect(copied).toEqual(["dan@danalytics.info"]);
  expect(said).toEqual(["Copied", "Copied"]);
});

test.each([
  ["refuses", { writeText: () => Promise.reject(new Error("denied")) }],
  ["has no clipboard", undefined],
])("the button says when the browser %s", async (_, clipboard) => {
  expect(await clickCopy(clipboard)).toEqual([
    "Couldn't copy",
    "Couldn't copy",
  ]);
});
