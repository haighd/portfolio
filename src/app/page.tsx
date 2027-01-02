import Image from "next/image";
import Link from "next/link";
import { Download } from "lucide-react";
import { Button } from "@/components/ui";
import { Section } from "@/components/layout";
import { getBlogPostBySlug, getExperiences } from "@/lib/content";

// `role` is the address of the role on the Experience page
const results = [
  {
    result:
      "60+ machine learning and analytics projects across six therapy areas",
    context: "Led and coached 12 data scientists at Merck",
    years: "2023 to 2024",
    role: "merck-co-associate-director-data-science",
  },
  {
    result:
      "About $300,000 saved each year on line\u2011haul shipping at a pilot distribution center",
    context: "Built a 3D bin-packing model at Becton, Dickinson",
    years: "2020 to 2023",
    role: "becton-dickinson-co-associate-director-supply-chain-analytics",
  },
  {
    result: "32 improvement projects worth $50.2 million",
    context: "Led 10+ Black Belts, project managers, and program managers at UnitedHealth Group",
    years: "2018 to 2019",
    role: "unitedhealth-group-associate-director-business-transformation-and-process-optimization",
  },
];

const sideProjects = [
  {
    slug: "parcel",
    title: "Parcel Overpack Simulator",
    summary:
      "Helps find the smallest set of shipping boxes that fits a warehouse\u2019s real orders.",
    liveUrl: "https://parcel.danalytics.info",
  },
  {
    slug: "trader",
    title: "Trader",
    summary:
      "An automated trading system with layered risk controls and a live dashboard.",
  },
];

export default async function HomePage() {
  const experiences = await getExperiences();
  const current = experiences.find((experience) => !experience.endDate);
  const role = current?.role ?? "Director, Continuous Improvement Analytics";
  const company = current?.company ?? "Merck & Co.";

  const post = await getBlogPostBySlug("from-ic-to-director");
  const writing = [
    {
      href: "/blog/from-ic-to-director",
      title: post?.title,
      summary:
        "How my job changed when I went from doing the work myself to leading the people who do it.",
    },
    {
      href: "/experience/unitedhealth",
      title: "Leading a $50.2 million improvement portfolio",
      summary:
        "The process I set up at UnitedHealth Group to take projects from intake to completion, and what the team delivered.",
    },
  ];

  // Hidden data that tells search engines whose site this is
  const person = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: "Dan Haight",
    jobTitle: role,
    sameAs: ["https://linkedin.com/in/djhaight", "https://github.com/haighd"],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(person).replace(/</g, "\\u003c"),
        }}
      />
      {/* Search results would otherwise show the headline as this page's title */}
      <Section className="pt-12 md:pt-20" data-pagefind-meta="title:Home">
        <div className="grid items-center gap-10 md:grid-cols-[3fr_2fr] md:gap-14 print:grid-cols-[3fr_2fr]">
          <div>
            <h1 className="text-4xl leading-[1.1] font-bold tracking-tight text-balance lg:text-5xl">
              I lead teams that use analytics to improve processes.
            </h1>
            <p className="text-muted-foreground mt-6 max-w-[56ch] text-lg leading-8">
              {role} at {company.replace(/\.$/, "")}. I currently lead the
              analytics behind Clinical Trial Operations Continuous Improvement,
              with a team of six Associate Directors.
            </p>
            <p className="mt-4 font-medium">
              Six Sigma Black Belt (ASQ) · MS in Analytics, Georgia Tech
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild className="h-12 px-6 text-base">
                <a
                  href="/static/dan-haight-resume.pdf"
                  download="Dan Haight - Resume.pdf"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download resume
                </a>
              </Button>{" "}
              <Button variant="outline" asChild className="h-12 px-6 text-base">
                <Link href="/contact">Get in touch</Link>
              </Button>
            </div>
          </div>
          <Image
            src="/static/images/headshot.webp"
            alt="Dan Haight"
            width={600}
            height={400}
            sizes="(min-width: 768px) 690px, 150vw"
            priority
            className="aspect-square w-full rounded-lg object-cover object-[50%_20%] md:aspect-[4/5]"
          />
        </div>
      </Section>

      <Section className="py-0 md:py-0">
        <h2 id="results" className="text-3xl font-semibold tracking-tight">
          Results, by role
        </h2>
        <ul role="list" className="divide-border border-border mt-6 divide-y border-y">
          {results.map((item) => (
            <li
              key={item.result}
              className="grid gap-x-10 gap-y-2 py-6 md:grid-cols-[3fr_2fr]"
            >
              <p className="text-xl leading-snug font-semibold tracking-tight text-pretty sm:text-2xl">
                <Link
                  href={`/experience#${item.role}`}
                  className="hover:text-accent decoration-muted-foreground underline decoration-1 underline-offset-4 transition-colors"
                >
                  {item.result}
                </Link>
              </p>
              <p className="text-muted-foreground">
                {item.context}{" "}
                <span className="block">{item.years}</span>
              </p>
            </li>
          ))}
        </ul>
        <Link
          href="/experience"
          className="text-accent mt-3 inline-flex min-h-11 items-center underline-offset-4 hover:underline"
        >
          See my full experience
        </Link>
      </Section>

      <Section className="pb-0 md:pb-0">
        <h2 id="writing" className="text-3xl font-semibold tracking-tight">
          Writing
        </h2>
        <div className="mt-6 grid gap-x-10 gap-y-8 md:grid-cols-2">
          {writing.map((item) => (
            <article key={item.href}>
              <h3 className="text-xl leading-snug font-semibold tracking-tight text-pretty">
                <Link
                  href={item.href}
                  className="hover:text-accent decoration-muted-foreground underline decoration-1 underline-offset-4 transition-colors"
                >
                  {item.title}
                </Link>
              </h3>
              <p className="text-muted-foreground mt-2 leading-relaxed">
                {item.summary}
              </p>
            </article>
          ))}
        </div>
        <Link
          href="/blog"
          className="text-accent mt-3 inline-flex min-h-11 items-center underline-offset-4 hover:underline"
        >
          See all blog posts
        </Link>
      </Section>

      <Section>
        <h2 id="side-projects" className="text-3xl font-semibold tracking-tight">
          Side projects
        </h2>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {sideProjects.map((project) => (
            <article
              key={project.slug}
              className="border-border flex flex-col rounded-lg border p-6"
            >
              <h3 className="text-2xl font-semibold tracking-tight">
                {project.title}
              </h3>
              <p className="text-muted-foreground mt-2 leading-relaxed">
                {project.summary}
              </p>
              <div className="mt-auto flex flex-wrap gap-x-6 pt-4">
                <Link
                  href={`/projects/${project.slug}`}
                  className="text-accent inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                >
                  Project details
                  <span className="sr-only">: {project.title}</span>
                </Link>{" "}
                {project.liveUrl && (
                  <a
                    href={project.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-accent inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                  >
                    Live demo
                    <span className="sr-only">
                      : {project.title} (opens in a new tab)
                    </span>
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
        <Link
          href="/projects"
          className="text-accent mt-3 inline-flex min-h-11 items-center underline-offset-4 hover:underline"
        >
          See all projects
        </Link>
      </Section>
    </>
  );
}
