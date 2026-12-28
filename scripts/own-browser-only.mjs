// Runs before every test file. A crash of the installed Google Chrome would
// interrupt the person using it, and so would a window. Tests can start only
// Playwright's own browser, without a window.

// This turns off Playwright's debug mode, so it must finish before Playwright
// loads. Two `import` lines wouldn't wait for each other.
await import("./check-browser.mjs");
const { chromium, firefox, webkit } = await import("playwright-core");

for (const engine of [chromium, firefox, webkit]) {
  for (const method of ["launch", "launchServer", "launchPersistentContext"]) {
    const start = engine[method].bind(engine);
    engine[method] = (...args) => {
      const options = args.at(-1);
      if (
        engine !== chromium ||
        options?.channel ||
        options?.executablePath ||
        options?.headless === false
      )
        throw new Error(
          "Tests can start only Playwright's own Chromium, without a window"
        );
      // Playwright would start an installed Chrome through Selenium
      delete process.env.SELENIUM_REMOTE_URL;
      return start(...args);
    };
  }
}
