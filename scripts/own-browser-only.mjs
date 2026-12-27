// Runs before every test file. A crash of the installed Google Chrome would
// interrupt the person using it, so tests can start only Playwright's own browser.

import { chromium } from "playwright-core";

const launch = chromium.launch.bind(chromium);
chromium.launch = (options) => {
  if (options?.channel || options?.executablePath)
    throw new Error("Tests can start only Playwright's own Chromium");
  return launch(options);
};
