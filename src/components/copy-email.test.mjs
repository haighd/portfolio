import {
  afterAll,
  afterEach,
  beforeAll,
  expect,
  mock,
  spyOn,
  test,
} from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";

let act, createElement, root, CopyEmail;
// Not at the top level: a name filter can skip every test here, and then afterAll too
beforeAll(async () => {
  GlobalRegistrator.register({ url: "https://danalytics.info/contact" });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  ({ act, createElement } = await import("react"));
  ({ CopyEmail } = await import("./copy-email"));
});
afterEach(async () => {
  mock.restore();
  await act(async () => root.unmount());
});
afterAll(() => GlobalRegistrator.unregister());

/** Stops time, and returns a function that moves it on. CI's Bun has no such call. */
const stopTime = () => {
  let now = 0;
  let nextId = 1;
  const timers = new Map();
  spyOn(globalThis, "setTimeout").mockImplementation((run, ms = 0) => {
    timers.set(nextId, { run, at: now + ms });
    return nextId++;
  });
  spyOn(globalThis, "clearTimeout").mockImplementation((id) => {
    timers.delete(id);
  });
  return (ms) => {
    now += ms;
    for (const [id, { run, at }] of timers)
      if (at <= now) {
        timers.delete(id);
        run();
      }
  };
};

/** Clicks the button with this clipboard, and returns what it and a screen reader say */
const clickCopy = async (clipboard) => {
  Object.defineProperty(navigator, "clipboard", {
    value: clipboard,
    configurable: true,
  });
  const { createRoot } = await import("react-dom/client");
  document.body.innerHTML = "<div></div>";
  const container = document.body.firstChild;
  root = createRoot(container);
  const email = "dan@danalytics.info";
  await act(async () => root.render(createElement(CopyEmail, { email })));
  const button = container.querySelector("button");
  expect(button.textContent).toBe("Copy email address");
  // Screen readers can miss a message that arrives together with its status box
  const status = container.querySelector("[role=status]");
  expect(status.textContent).toBe("");
  await act(async () => button.click());
  return [button.textContent, status.textContent];
};

test("the button copies the address and says so", async () => {
  const copied = [];
  const said = await clickCopy({ writeText: async (t) => copied.push(t) });
  expect(copied).toEqual(["dan@danalytics.info"]);
  expect(said).toEqual(["Copied", "Copied"]);
});

test.each([
  ["refuses", { writeText: () => Promise.reject(new Error("denied")) }],
  ["has no clipboard", undefined],
])("the button says when the browser %s", async (_, clipboard) => {
  expect(await clickCopy(clipboard)).toEqual([
    "Couldn't copy",
    "Couldn't copy",
  ]);
});

test.each([
  // A real clipboard takes a moment, and React draws the button meanwhile
  [
    "a slow clipboard",
    { writeText: () => new Promise((done) => setTimeout(done, 10)) },
    "Copied",
  ],
  ["an instant clipboard", { writeText: async () => {} }, "Copied"],
  ["no clipboard", undefined, "Couldn't copy"],
])(
  "a second click with %s keeps the message for its full two seconds",
  async (_, clipboard, message) => {
    const advance = stopTime();
    await clickCopy(clipboard);
    const button = document.querySelector("button");
    const status = document.querySelector("[role=status]");
    const wait = (ms) => act(async () => advance(ms));

    await wait(10);
    expect(button.textContent).toBe(message);
    const announced = status.firstChild;
    await wait(1800);
    await act(async () => button.click());
    await wait(10);
    // The same words again are only news to a screen reader in a new element
    expect(status.firstElementChild).not.toBe(announced);
    expect(status.firstElementChild?.textContent).toBe(message);
    await wait(1800);
    expect(button.textContent).toBe(message);
    await wait(300);
    expect(button.textContent).toBe("Copy email address");
    expect(status.textContent).toBe("");
  }
);

test("a slow first click doesn't replace the second click's message", async () => {
  let refuseFirst;
  await clickCopy({
    writeText: () => new Promise((_, refuse) => (refuseFirst = refuse)),
  });
  const button = document.querySelector("button");
  navigator.clipboard.writeText = async () => {};
  await act(async () => button.click());
  expect(button.textContent).toBe("Copied");

  await act(async () => refuseFirst(new Error("denied")));
  expect(button.textContent).toBe("Copied");
});

test("the button still works on a page that the browser translated", async () => {
  await clickCopy(undefined);
  const button = document.querySelector("button");
  // Chrome puts each piece of text in <font> tags
  for (const node of document.querySelectorAll("button, button span"))
    for (const text of [...node.childNodes].filter((n) => n.nodeType === 3)) {
      const font = document.createElement("font");
      text.replaceWith(font);
      font.append("Traducido");
    }
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async () => {} },
    configurable: true,
  });

  await act(async () => button.click());
  expect(button.textContent).toBe("Copied");
});
