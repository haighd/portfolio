import { afterAll, expect, test } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

GlobalRegistrator.register({
  url: "https://danalytics.info/",
  // The clicks are counted, but the test page stays open
  settings: {
    navigation: {
      disableMainFrameNavigation: true,
      disableFallbackToSetURL: true,
    },
  },
});
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const { act, createElement } = await import("react");
const { createRoot } = await import("react-dom/client");
const { renderToStaticMarkup } = await import("react-dom/server");
const { Footer } = await import("./layout/footer");
const { default: HomePage } = await import("@/app/page");
const { default: AboutPage } = await import("@/app/about/page");
const { default: SkillsPage } = await import("@/app/skills/page");
const { default: ContactPage } = await import("@/app/contact/page");
const { ClickCounts } = await import("./click-counts");

const page = document.body.appendChild(document.createElement("div"));
const root = createRoot(
  document.body.appendChild(document.createElement("div"))
);
await act(async () => root.render(createElement(ClickCounts)));

afterAll(async () => {
  await act(async () => root.unmount());
  return GlobalRegistrator.unregister();
});

/** Clicks something inside every link, and lists what was sent to Umami */
const clickAll = (html) => {
  const sent = [];
  window.umami = { track: (...args) => sent.push(args) };
  page.innerHTML = html;
  for (const link of page.querySelectorAll("a")) {
    const target = link.querySelector("svg, span, h2") ?? link;
    // True means that nothing canceled the click, so the link still works
    expect(
      target.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true })
      )
    ).toBe(true);
  }
  return sent;
};

// Real pages, so a changed address in a link fails here
test.each([
  ["Home", HomePage, ["Resume download"]],
  ["About", AboutPage, ["Resume download"]],
  ["Skills", SkillsPage, ["Resume download"]],
  [
    "Contact",
    ContactPage,
    [
      "Contact: email",
      "Contact: LinkedIn",
      "Contact: GitHub",
      "Contact: email",
      "Resume download",
    ],
  ],
  [
    "the footer",
    Footer,
    ["Contact: GitHub", "Contact: LinkedIn", "Contact: email"],
  ],
])("%s counts only its resume and contact links", async (_, Page, names) => {
  // Only a name is sent, nothing about the visitor
  expect(clickAll(renderToStaticMarkup(await Page()))).toEqual(
    names.map((name) => [name])
  );
});

test("links still work when Umami is blocked", () => {
  delete window.umami;
  page.innerHTML = '<a href="mailto:dan@danalytics.info">Email</a>';
  const errors = [];
  window.addEventListener("error", (event) => errors.push(event));
  page.querySelector("a").click();
  expect(errors).toEqual([]);
});

test("a click outside any element causes no error", () => {
  const errors = [];
  window.addEventListener("error", (event) => errors.push(event));
  document.dispatchEvent(new MouseEvent("click"));
  expect(errors).toEqual([]);
});
