import { expect, test } from "bun:test";

// A file whose tests are all skipped never runs its afterAll. If it starts the fake
// browser as it loads, not in beforeAll, the next file that needs one fails.
test("a name filter that skips whole files doesn't break the rest", async () => {
  const run = Bun.spawn([process.execPath, "test", "-t", "smooth scrolling"], {
    stdout: "ignore",
    stderr: "pipe",
  });
  const output = await new Response(run.stderr).text();
  expect(output).toContain(" 0 fail");
  expect(await run.exited).toBe(0);
}, 30_000);
