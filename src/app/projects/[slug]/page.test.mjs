import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import ProjectPage from "./page";

test("the Parcel page says that its demo has sample data", async () => {
  const params = Promise.resolve({ slug: "parcel" });
  const html = renderToStaticMarkup(await ProjectPage({ params }));
  const link = html.match(/<a [^>]*href="https:\/\/parcel[^>]*>/)?.[0];

  // Screen readers read the note with the link
  expect(link).toContain(' aria-describedby="live-note"');
  // Under the demo button, still in the page's header
  expect(html).toMatch(
    /Live Demo<\/a><\/div><p id="live-note"[^>]*>[^<]*Load demo shipment data[^<]*<\/p><\/header>/
  );
});
