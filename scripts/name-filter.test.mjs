import { expect, test } from "bun:test";

// Bun skips afterAll in a file whose tests are all filtered out. If the file starts
// the fake browser as it loads, not in beforeAll, the browser stays on for later files.
test("a name filter that skips whole files doesn't leave the fake browser on", async () => {
  const preload = "./scripts/fake-browser-left.mjs";
  const run = Bun.spawn(
    [process.execPath, "test", "--preload", preload, "-t", "smooth scrolling"],
    { cwd: `${import.meta.dir}/..`, stdout: "ignore", stderr: "pipe" }
  );
  const output = Bun.stripANSI(await new Response(run.stderr).text());
  expect(output).toMatch(/^ [1-9]\d* pass$/m);
  expect(output).not.toContain("Fake browser left on");
  expect(await run.exited).toBe(0);
}, 30_000);
