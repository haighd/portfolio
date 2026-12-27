import { afterAll, beforeAll, expect, mock, test } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

let pathname = "/now";
let act, createElement, Header, navigation, root;
// Not at the top level: a name filter can skip every test here, and then afterAll too
beforeAll(async () => {
  GlobalRegistrator.register();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  navigation = { ...(await import("next/navigation")) };
  mock.module("next/navigation", () => ({
    ...navigation,
    usePathname: () => pathname,
    useRouter: () => ({ push() {} }),
  }));
  ({ act, createElement } = await import("react"));
  const { createRoot } = await import("react-dom/client");
  ({ Header } = await import("./header"));
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterAll(async () => {
  await act(async () => root.unmount());
  mock.module("next/navigation", () => navigation);
  return GlobalRegistrator.unregister();
});

const menuButton = () =>
  document.querySelector('[aria-controls="mobile-menu"]');
const menu = () => document.querySelector("#mobile-menu");

test("Escape closes the phone menu and returns focus to its button", async () => {
  await act(async () => root.render(createElement(Header)));
  const button = menuButton();

  await act(async () => button.click());
  expect(button.getAttribute("aria-expanded")).toBe("true");
  const current = [...menu().querySelectorAll('[aria-current="page"]')];
  expect(current.map((link) => link.getAttribute("href"))).toEqual(["/now"]);

  menu().querySelector("a").focus();
  await act(async () => {
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  });
  expect(menu()).toBeNull();
  expect(document.activeElement).toBe(button);
});

// Test pages have no layout, so this checks the styles that move the buttons down.
test("large text moves the header buttons to a second row, not off the screen", async () => {
  await act(async () => root.render(createElement(Header)));
  const bar = document.querySelector("nav");

  expect(bar.classList.contains("flex-wrap")).toBe(true);
  // A fixed height would cut off the second row
  expect([...bar.classList].filter((name) => name.startsWith("h-"))).toEqual([]);

  // The taller header leaves less room, so the open menu has to shrink and scroll
  await act(async () => menuButton().click());
  expect(menu().parentElement.className).toContain("max-h-[calc(100dvh-1px)]");
  expect(menu().classList.contains("min-h-0")).toBe(true);
  expect(menu().querySelector("ul").classList.contains("overflow-y-auto")).toBe(true);
});

const search = () => document.querySelector('[role="dialog"]');
const visit = async (path) => {
  pathname = path;
  await act(async () => root.render(createElement(Header)));
};
// Starts each test on a page with the menu closed
const openMenu = async () => {
  await act(async () => root.render(null));
  await visit("/now");
  await act(async () => menuButton().click());
  expect(!!menu()).toBe(true);
};
const pressSearchKeys = () =>
  act(async () => {
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "k", metaKey: true })
    );
  });

// The open menu would cover the search box
test.each([
  [
    "its button",
    () =>
      act(async () =>
        menuButton().parentElement.querySelector("button").click()
      ),
  ],
  ["Command+K", pressSearchKeys],
])("opening search with %s closes the phone menu", async (_, openSearch) => {
  await openMenu();
  await openSearch();
  expect(!!search()).toBe(true);
  expect(!!menu()).toBe(false);
});

test("closing search returns focus to the menu button, not the closed menu", async () => {
  await openMenu();
  menu().querySelector("a").focus();
  await pressSearchKeys();
  await act(async () =>
    document.querySelector('[aria-label="Close search"]').click()
  );
  expect(!!search()).toBe(false);
  expect(document.activeElement === menuButton()).toBe(true);
});

// Covers the browser's Back button and links outside the menu
test("moving to another page closes the phone menu", async () => {
  await openMenu();
  await visit("/about");
  expect(!!menu()).toBe(false);
});

test("moving to another page closes search", async () => {
  await act(async () => root.render(null));
  await visit("/now");
  await pressSearchKeys();
  expect(!!search()).toBe(true);
  await visit("/about");
  expect(!!search()).toBe(false);
});

// On the home page, this link doesn't change the page
test("the name link closes the phone menu", async () => {
  await openMenu();
  const link = document.querySelector('nav a[href="/"]');
  link.addEventListener("click", (event) => event.preventDefault());
  await act(async () => link.click());
  expect(!!menu()).toBe(false);
});

// The open menu would cover the page's links
test("tabbing past the phone menu closes it", async () => {
  await openMenu();
  const outside = document.body.appendChild(document.createElement("button"));
  const scrolls = [];
  outside.scrollIntoView = (options) => scrolls.push([!!menu(), options]);
  document.body.scrollIntoView = () => scrolls.push("body");
  const releaseTab = (element) =>
    act(async () => {
      if (element === document.body) document.activeElement.blur();
      else element.focus();
      element.dispatchEvent(
        new KeyboardEvent("keyup", { key: "Tab", bubbles: true })
      );
    });

  await releaseTab(menu().querySelector("a"));
  expect(!!menu()).toBe(true);
  // For example, Ctrl+Tab back to this browser tab, with no link focused
  await releaseTab(document.body);
  expect(!!menu()).toBe(true);
  await releaseTab(outside);
  expect(!!menu()).toBe(false);
  // Scrolls once the menu is gone, because that moves the page
  expect(scrolls).toEqual([[false, { block: "center", behavior: "instant" }]]);
  expect(document.activeElement === outside).toBe(true);
  outside.remove();
  delete document.body.scrollIntoView;
});

// The header comes later in the page, so at the same level it would cover search
// and take taps on the menu button.
test("search opens in front of the header", async () => {
  await act(async () => root.render(null));
  await visit("/now");
  await pressSearchKeys();
  const level = (element) => Number(element.className.match(/\bz-(\d+)\b/)[1]);
  expect(level(search())).toBeGreaterThan(
    level(document.querySelector("header"))
  );
});

// Going from /now#part back to /now keeps the same path
test("Back within a page closes the phone menu and search", async () => {
  const goBack = () =>
    act(async () => window.dispatchEvent(new PopStateEvent("popstate")));

  await openMenu();
  await goBack();
  expect(!!menu()).toBe(false);

  await pressSearchKeys();
  expect(!!search()).toBe(true);
  await goBack();
  expect(!!search()).toBe(false);
});

// Safari's own Tab skips buttons, so it would leave search for the page behind it
test("Tab moves through every control in search and stays there", async () => {
  await act(async () => root.render(null));
  await visit("/now");
  await pressSearchKeys();
  const input = search().querySelector("input");
  const close = search().querySelector('[aria-label="Close search"]');
  const pressTab = (shiftKey = false) => {
    const event = new KeyboardEvent("keydown", {
      key: "Tab",
      shiftKey,
      bubbles: true,
      cancelable: true,
    });
    document.activeElement.dispatchEvent(event);
    // Otherwise the browser would move focus too
    expect(event.defaultPrevented).toBe(true);
    return document.activeElement;
  };

  expect(document.activeElement === input).toBe(true);
  expect(pressTab() === close).toBe(true);
  expect(pressTab() === input).toBe(true);
  expect(pressTab(true) === close).toBe(true);
  expect(pressTab(true) === input).toBe(true);

  // Clicking the dialog's text focuses the dialog itself
  const dialog = search().querySelector('[tabindex="-1"]');
  dialog.focus();
  expect(pressTab() === input).toBe(true);
  dialog.focus();
  expect(pressTab(true) === close).toBe(true);
});

test.each([
  ["/blog", "/blog", "page"],
  ["/blog/building-my-portfolio", "/blog", "true"],
  ["/blog/tags/nextjs", "/blog", "true"],
  ["/projects/parcel", "/projects", "true"],
  ["/blogging", undefined, undefined],
])("on %s, both menus mark %s", async (path, href, mark) => {
  await act(async () => root.render(null));
  await visit(path);
  await act(async () => menuButton().click());

  const lists = document.querySelectorAll("header ul");
  expect(lists.length).toBe(2);
  for (const list of lists) {
    const marked = [...list.querySelectorAll("a")].filter(
      (link) =>
        link.hasAttribute("aria-current") ||
        link.classList.contains("text-foreground")
    );
    expect(
      marked.map((link) => [
        link.getAttribute("href"),
        link.getAttribute("aria-current"),
        link.classList.contains("text-foreground"),
      ])
    ).toEqual(href ? [[href, mark, true]] : []);
  }
});
