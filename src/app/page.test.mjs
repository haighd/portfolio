import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { getExperiences } from "@/lib/content";
import HomePage from "./page";

// toEqual also fails if anything more about Dan is added
test("the home page tells search engines only the name, job title, and profiles", async () => {
  const current = (await getExperiences()).find((job) => !job.endDate);
  const html = renderToStaticMarkup(await HomePage());
  const data = html.match(
    /<script type="application\/ld\+json">(.*?)<\/script>/
  )?.[1];
  const person = JSON.parse(data ?? "null");

  expect(person).toEqual({
    "@context": "https://schema.org",
    "@type": "Person",
    name: "Dan Haight",
    jobTitle: current.role,
    sameAs: ["https://linkedin.com/in/djhaight", "https://github.com/haighd"],
  });
  // The visible introduction shows the same title
  expect(html).toContain(`${renderToStaticMarkup(current.role)} at `);
});
