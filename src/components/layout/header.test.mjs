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
