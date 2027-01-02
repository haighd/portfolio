import { expect, test } from "bun:test";
import { decodeHTML } from "entities";
import { renderToStaticMarkup } from "react-dom/server";
import { getBlogPosts } from "@/lib/content";
import ExperiencePage from "./experience/page";
import UnitedHealthStoryPage from "./experience/unitedhealth/page";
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

test("the Writing section links each piece by its own title", async () => {
  const html = renderToStaticMarkup(await HomePage());
  const section = html.match(/<h2 id="writing".*?<\/section>/)?.[0] ?? "";
  const links = [
    ...section.matchAll(/<h3[^>]*><a [^>]*href="([^"]+)"[^>]*>([^<]+)</g),
  ].map(([, href, title]) => [href, decodeHTML(title)]);
  const post = (await getBlogPosts()).find(
    ({ slug }) => slug === "from-ic-to-director"
  );
  const story = renderToStaticMarkup(UnitedHealthStoryPage());

  expect(links).toEqual([
    ["/blog/from-ic-to-director", post?.title],
    ["/experience/unitedhealth", decodeHTML(story.match(/<h1[^>]*>([^<]+)</)?.[1] ?? "")],
  ]);
  expect(section).toContain('href="/blog"');
});
