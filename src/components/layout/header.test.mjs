import { afterAll, expect, mock, test } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register();
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const navigation = { ...(await import("next/navigation")) };
mock.module("next/navigation", () => ({
  ...navigation,
  usePathname: () => "/now",
  useRouter: () => ({ push() {} }),
}));

const { act, createElement } = await import("react");
const { createRoot } = await import("react-dom/client");
const { Header } = await import("./header");

const root = createRoot(
  document.body.appendChild(document.createElement("div"))
);
afterAll(async () => {
  await act(async () => root.unmount());
  mock.module("next/navigation", () => navigation);
  return GlobalRegistrator.unregister();
});

test("Escape closes the phone menu and returns focus to its button", async () => {
  await act(async () => root.render(createElement(Header)));
  const button = document.querySelector('[aria-controls="mobile-menu"]');
  const menu = () => document.querySelector("#mobile-menu");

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
  await act(async () =>
    document.querySelector('[aria-controls="mobile-menu"]').click()
  );
  const menu = document.querySelector("#mobile-menu");
  expect(menu.parentElement.className).toContain("max-h-[calc(100dvh-1px)]");
  expect(menu.classList.contains("min-h-0")).toBe(true);
  expect(menu.querySelector("ul").classList.contains("overflow-y-auto")).toBe(true);
});
