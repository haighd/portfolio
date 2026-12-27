// Runs before every test file. A crash of the installed Google Chrome would
// interrupt the person using it, so tests can start only Playwright's own browser.

import { chromium } from "playwright-core";

for (const method of ["launch", "launchServer", "launchPersistentContext"]) {
  const start = chromium[method].bind(chromium);
  chromium[method] = (...args) => {
    const options = args.at(-1);
    if (options?.channel || options?.executablePath)
      throw new Error("Tests can start only Playwright's own Chromium");
    return start(...args);
  };
}
