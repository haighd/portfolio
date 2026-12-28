import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { GetInTouch } from "@/components/get-in-touch";
import { Section } from "@/components/layout";
import { headingId, pageMetadata } from "@/lib/utils";

export const metadata = pageMetadata(
  "Leading a $50.2 Million Improvement Portfolio",
  "How a UnitedHealth Group team of 10 or more completed 32 improvement projects worth $50.2 million."
);

const years = [
  { year: "2018", projects: "14 projects", value: "$20.1 million" },
  { year: "2019", projects: "18 projects", value: "$30.1 million" },
];

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2
        id={headingId(title)}
        className="text-2xl font-semibold tracking-tight"
      >
        {title}
      </h2>
      <div className="text-muted-foreground mt-4 space-y-4 leading-7">
        {children}
      </div>
    </section>
  );
}

export default function UnitedHealthStoryPage() {
  return (
    <Section className="pt-24 md:pt-32" containerSize="narrow">
      <Link
        href="/experience"
        className="text-muted-foreground hover:text-foreground -mt-3 mb-5 inline-flex items-center gap-2 py-3 text-sm transition-colors"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to experience
      </Link>

      <article data-pagefind-meta="type:page">
        <h1 className="text-4xl font-bold tracking-tight text-balance">
          Leading a $50.2 million improvement portfolio
        </h1>
        <p className="text-muted-foreground mt-4 text-lg">
          Associate Director, Business Transformation and Process Optimization,
          UnitedHealth Group. July 2018 to November 2019.
        </p>

        <dl className="divide-border border-border mt-8 divide-y border-y">
          {years.map((item) => (
            <div
              key={item.year}
              className="flex flex-wrap items-baseline justify-between gap-x-6 py-4"
            >
              <dt className="text-muted-foreground">
                {item.year}, {item.projects}
              </dt>
              <dd className="text-2xl font-semibold tracking-tight">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>

        <Part title="My role">
          <p>
            I became Associate Director in July 2018 and led a team of 10 or
            more Six Sigma Black Belts, project managers, and program managers.
          </p>
          <p>
            Before that I was a Black Belt at the same company, and I led
            improvement projects myself. One of them, in a call center, saved
            $2.1 million a year.
          </p>
        </Part>

        <Part title="What I did">
          <p>
            I developed the process for managing the portfolio and put it in
            place. It covered each project from intake through prioritization to
            completion.
          </p>
          <p>
            I also introduced a customer complaint dashboard, which gave
            operational leaders a concise view of performance that they could
            share with internal and external customers.
          </p>
        </Part>

        <Part title="The result">
          <p>
            The team completed 32 projects worth $50.2 million across 2018 and
            2019. The 2018 projects brought in $20.1 million in savings, and the
            2019 projects brought in $30.1 million in value.
          </p>
        </Part>
      </article>

      <GetInTouch />
    </Section>
  );
}
