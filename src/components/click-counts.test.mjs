import { afterAll, beforeAll, expect, test } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { renderToStaticMarkup } from "react-dom/server";
import AboutPage from "@/app/about/page";
import ContactPage from "@/app/contact/page";
import HomePage from "@/app/page";
import SkillsPage from "@/app/skills/page";
import { Footer } from "./layout/footer";

// Load and render the pages before the fake browser starts. Next.js modules
// that load inside it stay in browser mode and break later test files.
const html = {};
for (const [name, Page] of Object.entries({
  Home: HomePage,
  About: AboutPage,
  Skills: SkillsPage,
  Contact: ContactPage,
  "the footer": Footer,
})) {
  html[name] = renderToStaticMarkup(await Page());
}

let act, page, root;
// Not at the top level: a name filter can skip every test here, and then afterAll too
beforeAll(async () => {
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
  let createElement;
  ({ act, createElement } = await import("react"));
  const { createRoot } = await import("react-dom/client");
  const { ClickCounts } = await import("./click-counts");
  page = document.body.appendChild(document.createElement("div"));
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root.render(createElement(ClickCounts)));
});

afterAll(async () => {
  await act(async () => root.unmount());
  return GlobalRegistrator.unregister();
});

/** Clicks something inside every link, and lists what was sent to Umami */
const clickAll = (markup) => {
  const sent = [];
  window.umami = { track: (...args) => sent.push(args) };
  page.innerHTML = markup;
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
  ["Home", ["Resume download"]],
  ["About", ["Resume download"]],
  ["Skills", ["Resume download"]],
  [
    "Contact",
    [
      "Contact: email",
      "Contact: LinkedIn",
      "Contact: GitHub",
      "Contact: email",
      "Resume download",
    ],
  ],
  ["the footer", ["Contact: GitHub", "Contact: LinkedIn", "Contact: email"]],
])("%s counts only its resume and contact links", (name, names) => {
  // Only a name is sent, nothing about the visitor
  expect(clickAll(html[name])).toEqual(names.map((event) => [event]));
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
