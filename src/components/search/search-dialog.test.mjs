import {
  afterAll,
  afterEach,
  beforeEach,
  expect,
  mock,
  spyOn,
  test,
} from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
mock.module("next/navigation", () => ({ useRouter: () => ({ push() {} }) }));

const { act, createElement } = await import("react");
const { createRoot } = await import("react-dom/client");
const { SearchDialog } = await import("./search-dialog");

let root;
const onOpenChange = mock();
// The dialog loads Pagefind through Function(). Keep that load pending.
const loader = spyOn(globalThis, "Function").mockReturnValue(
  () => new Promise(() => {})
);

beforeEach(async () => {
  onOpenChange.mockClear();
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () =>
    root.render(createElement(SearchDialog, { open: true, onOpenChange }))
  );
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = "";
});
afterAll(() => {
  loader.mockRestore();
  return GlobalRegistrator.unregister();
});

const press = (selector, init) =>
  act(async () => {
    document.querySelector(selector).dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        ...init,
      })
    );
  });

test.each(["input", '[aria-label="Close search"]', "body"])(
  "Escape closes search when focus is on %s",
  async (selector) => {
    await press(selector, { key: "Escape" });
    expect(onOpenChange.mock.calls).toEqual([[false]]);
  }
);

test("the search box takes focus as soon as search opens", () => {
  expect(document.activeElement).toBe(document.querySelector("input"));
});

test("Command+K closes search from the search box", async () => {
  await press("input", { key: "k", metaKey: true });
  expect(onOpenChange.mock.calls).toEqual([[false]]);
});

const type = (text) =>
  act(async () => {
    const input = document.querySelector("input");
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    ).set.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });

test("shows loading, not a lack of results, before the search has run", async () => {
  await type("python");
  expect(document.querySelector("input").value).toBe("python");
  expect(document.querySelector(".animate-spin")).not.toBeNull();
  expect(document.body.textContent).not.toContain("No results found");
});

test("stops loading as soon as the search box is cleared", async () => {
  await type("python");
  await type("");
  expect(document.querySelector(".animate-spin")).toBeNull();
});
