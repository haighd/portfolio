import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import ProjectPage from "./page";

test("the Parcel page says that its demo has sample data", async () => {
  const params = Promise.resolve({ slug: "parcel" });
  const html = renderToStaticMarkup(await ProjectPage({ params }));
  const demo = html.indexOf("Live Demo");

  expect(demo).toBeGreaterThan(0);
  // Right under the demo button, before the case study
  expect(html.slice(demo, html.indexOf("Case Study"))).toContain(
    "Load demo shipment data"
  );
});
