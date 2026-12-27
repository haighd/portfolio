import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  mock,
  spyOn,
  test,
} from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

let act, createElement, createRoot, SearchDialog, loader, navigation, root;
const onOpenChange = mock();
// Not at the top level: a name filter can skip every test here, and then afterAll too
beforeAll(async () => {
  GlobalRegistrator.register();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  navigation = { ...(await import("next/navigation")) };
  mock.module("next/navigation", () => ({
    ...navigation,
    useRouter: () => ({ push() {} }),
  }));
  ({ act, createElement } = await import("react"));
  ({ createRoot } = await import("react-dom/client"));
  ({ SearchDialog } = await import("./search-dialog"));
  // The dialog loads Pagefind through Function(). Keep that load pending.
  loader = spyOn(globalThis, "Function").mockReturnValue(
    () => new Promise(() => {})
  );
});

beforeEach(async () => {
  onOpenChange.mockClear();
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () =>
    root.render(createElement(SearchDialog, { open: true, onOpenChange }))
  );
});
let consoleError;
afterEach(async () => {
  consoleError?.mockRestore();
  await act(async () => root.unmount());
  document.body.innerHTML = "";
});
afterAll(() => {
  loader.mockRestore();
  mock.module("next/navigation", () => navigation);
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

test("Ctrl+K works with Caps Lock on, and leaves Ctrl+Shift+K to the browser", async () => {
  await press("input", { key: "K", ctrlKey: true, shiftKey: true });
  expect(onOpenChange.mock.calls).toEqual([]);
  await press("input", { key: "K", ctrlKey: true });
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

test.each([
  ["2 results", async () => ({ results: [hit("/a"), hit("/b")] }), 2],
  ["1 result", async () => ({ results: [hit("/a")] }), 1],
  ['No results found for "python"', async () => ({ results: [] }), 0],
  [
    "Search isn't working right now. Close search and open it again, or reload the page.",
    async () => {
      throw new Error("offline");
    },
    0,
  ],
])("tells screen readers: %s", async (message, search, count) => {
  consoleError = spyOn(console, "error").mockImplementation(() => {});
  loader.mockReturnValueOnce(async () => ({ search, async destroy() {} }));
  await act(async () =>
    root.render(
      createElement(SearchDialog, { key: "loaded", open: true, onOpenChange })
    )
  );
  const status = document.querySelector('[role="status"]');
  expect(status?.textContent).toBe("");

  await type("python");
  expect(status.textContent).toBe("");
  await act(() => new Promise((resolve) => setTimeout(resolve, 300)));

  // The same element, because screen readers miss a message that arrives with it
  expect(document.querySelector('[role="status"]')).toBe(status);
  expect(status.textContent).toBe(message);
  expect(consoleError).toHaveBeenCalledTimes(message.includes("working") ? 1 : 0);
  // The list already shows sighted people how many results there are
  expect(status.classList.contains("sr-only")).toBe(count > 0);
  const list = document.querySelector('[role="listbox"]');
  expect(list.querySelectorAll('[role="option"]')).toHaveLength(count);
  expect(list.contains(status)).toBe(false);
});

test("a long search is shortened in the message, without splitting an emoji", async () => {
  loader.mockReturnValueOnce(async () => ({
    search: async () => ({ results: [] }),
    async destroy() {},
  }));
  await act(async () =>
    root.render(
      createElement(SearchDialog, { key: "long", open: true, onOpenChange })
    )
  );
  await type(`${"a".repeat(59)}😀${"b".repeat(1000)}`);
  await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
  expect(document.querySelector('[role="status"]').textContent).toBe(
    `No results found for "${"a".repeat(59)}😀…"`
  );
});

function hit(url) {
  return { id: url, data: async () => ({ url, meta: {}, excerpt: "", sub_results: [] }) };
}

test("opening search again retries a search index that didn't load", async () => {
  const consoleWarn = spyOn(console, "warn").mockImplementation(() => {});
  const show = (open) =>
    act(async () =>
      root.render(
        createElement(SearchDialog, { key: "retry", open, onOpenChange })
      )
    );
  loader.mockReturnValueOnce(async () => {
    throw new Error("offline");
  });
  await show(false);
  expect(consoleWarn).toHaveBeenCalledTimes(1);
  consoleWarn.mockRestore();

  let finishRetry;
  loader.mockReturnValueOnce(
    () => new Promise((resolve) => (finishRetry = resolve))
  );
  await show(true);
  // Older Chrome and Firefox never load a failed address again
  const [[first], [retry]] = loader.mock.calls.slice(-2);
  expect(first).toBe('return import("/pagefind/pagefind.js")');
  expect(retry).toBe('return import("/pagefind/pagefind.js?retry=1")');
  await type("python");
  // The retry is still running, so it's too early to say that search doesn't work
  expect(document.querySelector('[role="status"]').textContent).toBe("");
  await act(async () =>
    finishRetry({ search: async () => ({ results: [hit("/a")] }) })
  );
  await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
  expect(document.querySelector('[role="status"]').textContent).toBe("1 result");
});

// Pagefind keeps a failed start, so every later search fails until it's reset
test("search works again after the search index failed to start", async () => {
  consoleError = spyOn(console, "error").mockImplementation(() => {});
  let broken = true;
  loader.mockReturnValueOnce(async () => ({
    search: async () => {
      if (broken) throw new Error("offline");
      return { results: [hit("/a")] };
    },
    destroy: async () => {
      broken = false;
    },
  }));
  await act(async () =>
    root.render(
      createElement(SearchDialog, { key: "reset", open: true, onOpenChange })
    )
  );
  for (const [text, message] of [
    ["python", "Search isn't working right now. Close search and open it again, or reload the page."],
    ["pythons", "1 result"],
  ]) {
    await type(text);
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(document.querySelector('[role="status"]').textContent).toBe(message);
  }
});

// Closing search ignores that search's answer, but Pagefind still keeps the failure
test("search works after it was closed while the search index failed to start", async () => {
  let failStart;
  let broken = true;
  loader.mockReturnValueOnce(async () => ({
    search: () =>
      broken
        ? new Promise((_, reject) => (failStart = reject))
        : Promise.resolve({ results: [hit("/a")] }),
    destroy: async () => {
      // The next search has to wait for this
      await Bun.sleep(50);
      broken = false;
    },
  }));
  const show = (open) =>
    act(async () =>
      root.render(
        createElement(SearchDialog, { key: "closed", open, onOpenChange })
      )
    );
  await show(true);
  await type("python");
  await act(() => Bun.sleep(300));
  await show(false);
  await act(async () => failStart(new Error("offline")));
  await show(true);
  await type("python");
  await act(() => Bun.sleep(400));
  expect(document.querySelector('[role="status"]').textContent).toBe("1 result");
});

test("an old failed load doesn't hide a newer one that is still running", async () => {
  const show = (open) =>
    act(async () =>
      root.render(
        createElement(SearchDialog, { key: "stale", open, onOpenChange })
      )
    );
  let failFirst;
  loader.mockReturnValueOnce(
    () => new Promise((_, reject) => (failFirst = reject))
  );
  await show(false);
  await show(true);
  await type("python");
  await act(async () => failFirst(new Error("offline")));
  await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
  expect(document.querySelector('[role="status"]').textContent).toBe("");
});
