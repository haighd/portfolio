import { expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import ExperiencePage from "./experience/page";
import HomePage from "./page";

// toEqual also fails if anything more about Dan is added
test("the home page tells search engines only the name, job title, and profiles", async () => {
  const html = renderToStaticMarkup(await HomePage());
  const data = html.match(
    /<script type="application\/ld\+json">(.*?)<\/script>/
  )?.[1];
  const person = JSON.parse(data ?? "null");

  expect(person).toEqual({
    "@context": "https://schema.org",
    "@type": "Person",
    name: "Dan Haight",
    jobTitle: expect.any(String),
    sameAs: ["https://linkedin.com/in/djhaight", "https://github.com/haighd"],
  });
  // The visible introduction shows the same title
  expect(html).toContain(`>${renderToStaticMarkup(person.jobTitle)} at `);
});

test("search results call the home page Home", async () => {
  const html = renderToStaticMarkup(await HomePage());

  expect(html).toContain('data-pagefind-meta="title:Home"');
});

test("each result opens its role on the Experience page", async () => {
  const home = renderToStaticMarkup(await HomePage());
  const experience = renderToStaticMarkup(await ExperiencePage());
  const links = [...home.matchAll(/href="\/experience#([^"]+)"/g)];
  const roles = links.map(
    ([, id]) => experience.match(`id="${id}"[^>]*>([^<]+)<`)?.[1]
  );

  expect(roles).toEqual([
    "Associate Director, Data Science",
    "Associate Director, Supply Chain Analytics",
    "Associate Director, Business Transformation and Process Optimization",
  ]);
});
