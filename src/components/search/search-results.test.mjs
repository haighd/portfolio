import { afterAll, beforeAll, expect, mock, spyOn, test } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

const push = mock();
const answers = {};
let act, createElement, useState, SearchDialog, loader, navigation, root;
// Not at the top level: a name filter can skip every test here, and then afterAll too
beforeAll(async () => {
  GlobalRegistrator.register();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  navigation = { ...(await import("next/navigation")) };
  mock.module("next/navigation", () => ({
    ...navigation,
    useRouter: () => ({ push }),
  }));
  ({ act, createElement, useState } = await import("react"));
  const { createRoot } = await import("react-dom/client");
  ({ SearchDialog } = await import("./search-dialog"));
  // The dialog loads Pagefind through Function(). Answer each search by hand.
  loader = spyOn(globalThis, "Function").mockReturnValue(async () => ({
    search: (query) =>
      new Promise((resolve) => {
        answers[query] = (url, excerpt = "", sections = []) =>
          resolve({
            results: [url].flat().map((url) => ({
              data: async () => ({
                url,
                meta: { title: query },
                excerpt,
                sub_results: sections,
              }),
            })),
          });
      }),
  }));
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterAll(async () => {
  await act(async () => root.unmount());
  loader.mockRestore();
  mock.module("next/navigation", () => navigation);
  return GlobalRegistrator.unregister();
});

const enter = (text) =>
  act(async () => {
    const input = document.querySelector("input");
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    ).set.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
const type = async (text) => {
  await enter(text);
  // The dialog waits for a pause in typing before it searches
  for (let i = 0; i < 100 && !answers[text]; i++) {
    await act(() => Bun.sleep(20));
  }
};

test("a slow earlier search can't replace newer results", async () => {
  await act(async () =>
    root.render(createElement(SearchDialog, { open: true, onOpenChange() {} }))
  );
  await type("old");
  await type("new");
  for (const query of ["new", "old"]) {
    await act(async () => {
      answers[query](`/blog/${query}.html`);
      // Time for the dialog to read the results
      await Bun.sleep(20);
    });
  }

  const options = [...document.querySelectorAll('[role="option"]')];
  expect(options).toHaveLength(1);
  expect(options[0].textContent).toContain("new");

  // Pagefind indexes files, but the site's addresses don't end in .html
  await act(async () => options[0].click());
  expect(push.mock.calls).toEqual([["/blog/new"]]);
});

test.each([
  [
    "far",
    "one two three four five six <mark>far</mark> seven <mark>far</mark> eight",
    "… three four five six far seven far eight",
  ],
  ["near", "one two <mark>near</mark> three", "one two near three"],
  [
    "twice",
    "one <mark>twice</mark> a b c d e f <mark>twice</mark> g",
    "one twice a b c d e f twice g",
  ],
  ["edge", "a b c d <mark>edge</mark> e", "a b c d edge e"],
  ["first", "<mark>first</mark> one two", "first one two"],
  ["title", "one two three four five six", "one two three four five six"],
])("the preview starts close to the match: %s", async (query, excerpt, shown) => {
  await type(query);
  await act(async () => {
    answers[query]("/now", excerpt);
    await Bun.sleep(20);
  });
  const preview = document.querySelector('[role="option"] p');
  expect(preview.textContent).toBe(shown);
  // Every match keeps its highlight
  expect(preview.querySelectorAll("mark")).toHaveLength(
    excerpt.split("<mark>").length - 1
  );
});

test("a result opens at the section that matches best", async () => {
  const section = (url, excerpt, ...scores) => ({
    url,
    excerpt,
    weighted_locations: scores.map((balanced_score) => ({
      balanced_score,
    })),
  });
  await type("lehigh");
  await act(async () => {
    answers.lehigh("/experience.html", "whole page", [
      section("/experience.html", "top of page", 1),
      section("/experience.html#education", "best section", 2, 3),
      section("/experience.html#merck", "later section", 4),
    ]);
    await Bun.sleep(20);
  });
  const [option] = document.querySelectorAll('[role="option"]');
  expect(option.querySelector("p").textContent).toBe("best section");
  // The browser itself must go there: router.push() leaves a closed list closed
  const assign = spyOn(window.location, "assign").mockImplementation(() => {});
  await act(async () => option.click());
  const calls = [...assign.mock.calls];
  assign.mockRestore();
  expect(calls).toEqual([["/experience#education"]]);
});

test("closing the dialog doesn't pull focus back after a section opens", async () => {
  const opener = document.body.appendChild(document.createElement("button"));
  const Page = () => {
    const [open, onOpenChange] = useState(true);
    return createElement(SearchDialog, { open, onOpenChange });
  };
  await act(async () => root.render(null));
  opener.focus();
  await act(async () => root.render(createElement(Page)));
  await type("sql");
  await act(async () => {
    answers.sql("/skills#platforms");
    await Bun.sleep(20);
  });

  // Focus must be back on the opener before the browser moves to the section.
  // Later, focusing the opener scrolls the page away from the section.
  let atNavigation;
  const assign = spyOn(window.location, "assign").mockImplementation(() => {
    atNavigation = {
      closed: !document.querySelector('[role="dialog"]'),
      restored: document.activeElement === opener,
    };
  });
  await act(async () => document.querySelector('[role="option"]').click());
  assign.mockRestore();
  opener.remove();
  expect(atNavigation).toEqual({ closed: true, restored: true });
});

const press = (key) =>
  act(async () => {
    document
      .querySelector("input")
      .dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
  });
const openWithResults = async (query, urls) => {
  await act(async () => root.render(null));
  await act(async () =>
    root.render(createElement(SearchDialog, { open: true, onOpenChange() {} }))
  );
  // Otherwise type() stops at an earlier test's search, before this one starts
  delete answers[query];
  await type(query);
  await act(async () => {
    answers[query](urls);
    await Bun.sleep(20);
  });
};

test.each([
  ["new words", "contact"],
  ["an empty search box", ""],
])("Enter doesn't open a result for the old words: %s", async (_, text) => {
  await openWithResults("trader", "/projects/trader");
  expect(document.querySelectorAll('[role="option"]').length).toBe(1);
  push.mockClear();
  await enter(text);
  await press("Enter");
  expect(push).not.toHaveBeenCalled();
});

test("Enter opens the selected result once the search is done", async () => {
  await openWithResults("parcel", "/projects/parcel");
  push.mockClear();
  await press("Enter");
  expect(push.mock.calls).toEqual([["/projects/parcel"]]);
});

// Arrow keys scroll the list under a resting mouse, which "enters" another result
test("only a moving mouse changes the selected result", async () => {
  await openWithResults("many", ["/a", "/b", "/c"]);
  const options = [...document.querySelectorAll('[role="option"]')];
  const selected = () =>
    options.findIndex((o) => o.getAttribute("aria-selected") === "true");
  const mouse = (type) =>
    act(async () => {
      options[2].dispatchEvent(new MouseEvent(type, { bubbles: true }));
    });
  await mouse("mouseover");
  expect(selected()).toBe(0);
  await mouse("mousemove");
  expect(selected()).toBe(2);
});
