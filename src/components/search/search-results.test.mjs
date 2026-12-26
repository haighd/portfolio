import { afterAll, expect, mock, spyOn, test } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const push = mock();
const navigation = { ...(await import("next/navigation")) };
mock.module("next/navigation", () => ({
  ...navigation,
  useRouter: () => ({ push }),
}));

const { act, createElement } = await import("react");
const { createRoot } = await import("react-dom/client");
const { SearchDialog } = await import("./search-dialog");

const answers = {};
// The dialog loads Pagefind through Function(). Answer each search by hand.
const loader = spyOn(globalThis, "Function").mockReturnValue(async () => ({
  search: (query) =>
    new Promise((resolve) => {
      answers[query] = (url) =>
        resolve({
          results: [
            {
              data: async () => ({ url, meta: { title: query }, excerpt: "" }),
            },
          ],
        });
    }),
}));

afterAll(() => {
  loader.mockRestore();
  mock.module("next/navigation", () => navigation);
  return GlobalRegistrator.unregister();
});

const type = async (text) => {
  await act(async () => {
    const input = document.querySelector("input");
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    ).set.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  // Longer than the wait between typing and searching
  await act(() => Bun.sleep(300));
};

test("a slow earlier search can't replace newer results", async () => {
  const root = createRoot(
    document.body.appendChild(document.createElement("div"))
  );
  await act(async () =>
    root.render(createElement(SearchDialog, { open: true, onOpenChange() {} }))
  );
  await type("old");
  await type("new");
  await act(async () => answers.new("/blog/new.html"));
  await act(async () => answers.old("/blog/old.html"));

  const options = [...document.querySelectorAll('[role="option"]')];
  expect(options).toHaveLength(1);
  expect(options[0].textContent).toContain("new");

  // Pagefind indexes files, but the site's addresses don't end in .html
  await act(async () => options[0].click());
  expect(push.mock.calls).toEqual([["/blog/new"]]);

  await act(async () => root.unmount());
});
