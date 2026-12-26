import { expect, test } from "bun:test";
import nextConfig from "./next.config";
import { getProjects } from "./src/lib/content";

test("Momentum Trader is gone and its old address goes to Projects", async () => {
  const slugs = (await getProjects()).map((project) => project.slug);
  expect(slugs).toContain("trader");
  expect(slugs).not.toContain("momentum-trader");

  expect(await nextConfig.redirects()).toContainEqual({
    source: "/projects/momentum-trader",
    destination: "/projects",
    permanent: true,
  });
});
