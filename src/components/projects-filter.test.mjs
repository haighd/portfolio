import { afterAll, beforeAll, beforeEach, expect, mock, test } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

let act, createElement, createRoot, navigation, ProjectsFilter;
// Not at the top level: a name filter can skip every test here, and then afterAll too
beforeAll(async () => {
  GlobalRegistrator.register({ url: "https://example.com/projects" });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  navigation = { ...(await import("next/navigation")) };
  mock.module("next/navigation", () => ({
    ...navigation,
    usePathname: () => "/projects",
    useSearchParams: () => new URLSearchParams(window.location.search),
  }));
  ({ act, createElement } = await import("react"));
  ({ createRoot } = await import("react-dom/client"));
  ({ ProjectsFilter } = await import("./projects-filter"));
});

const project = (slug, order, techStack) => ({
  slug,
  title: slug,
  description: "About it",
  order,
  techStack,
});
const props = {
  projects: [
    project("zebra", 1, ["Python", "React", "Astro"]),
    project("mango", 2, ["Python"]),
    { ...project("apple", 3, ["React"]), featured: true },
  ],
  allTech: ["Python", "React", "Astro"],
};

let root;
// Next.js redraws the page when the address changes. Here, open() does.
const open = async (address = window.location.href) => {
  window.history.replaceState(null, "", address);
  await act(async () => root?.unmount());
  document.body.innerHTML = "<div></div>";
  root = createRoot(document.body.firstChild);
  await act(async () => root.render(createElement(ProjectsFilter, props)));
};
const filters = () => [...document.querySelectorAll("button[aria-pressed]")];
const pressed = () =>
  filters()
    .filter((button) => button.getAttribute("aria-pressed") === "true")
    .map((button) => button.textContent);
const shown = () =>
  [...document.querySelectorAll("h3")].map((title) => title.textContent);
const click = (name) =>
  act(async () =>
    [...document.querySelectorAll("button")]
      .find((button) => button.textContent === name)
      .click()
  );
const query = () => window.location.search;

beforeEach(() => open("/projects"));
afterAll(async () => {
  await act(async () => root.unmount());
  mock.module("next/navigation", () => navigation);
  return GlobalRegistrator.unregister();
});

test("only offers technology that two or more projects share", () => {
  expect(filters().map((button) => button.textContent)).toEqual([
    "Python",
    "React",
  ]);
});

test("a link with a filter opens the filtered list", async () => {
  await open("/projects?tech=React&sort=alphabetical");
  expect(pressed()).toEqual(["React"]);
  expect(shown()).toEqual(["apple", "zebra"]);
  expect(document.querySelector("select").value).toBe("alphabetical");
});

test("each choice goes into the address, without adding to the Back history", async () => {
  const entries = window.history.length;
  await click("Python");
  expect(query()).toBe("?tech=Python");
  // A second click before the page redraws keeps the first
  await click("React");
  expect(query()).toBe("?tech=Python&tech=React");
  await open();
  expect(pressed()).toEqual(["Python", "React"]);
  expect(shown()).toEqual(["zebra", "mango", "apple"]);
  await click("Python");
  expect(query()).toBe("?tech=React");
  await open();
  await click("Clear");
  expect(query()).toBe("");
  expect(window.history.length).toBe(entries);
});

test("Clear keeps the rest of the address", async () => {
  await open("/projects?ref=resume&tech=Python&sort=featured#main-content");
  await click("Clear");
  expect(query()).toBe("?ref=resume");
  expect(window.location.hash).toBe("#main-content");
});

test("the chosen order goes into the address and reorders the list", async () => {
  const choose = (value) =>
    act(async () => {
      const select = document.querySelector("select");
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
  await choose("featured");
  expect(query()).toBe("?sort=featured");
  await open();
  expect(shown()).toEqual(["apple", "zebra", "mango"]);
  await choose("default");
  expect(query()).toBe("");
});

test("an unknown filter or order shows every project", async () => {
  await open("/projects?tech=Cobol&tech=Astro&sort=toString");
  expect(pressed()).toEqual([]);
  expect(shown()).toEqual(["zebra", "mango", "apple"]);
  expect(document.querySelector("select").value).toBe("default");
});

// Clear disappears once it's used, and focus would go back to the top of the page
test("Clear moves focus to the sort list", async () => {
  await open("/projects?tech=React");
  await click("Clear");
  expect(query()).toBe("");
  expect(document.activeElement === document.querySelector("select")).toBe(true);
});
