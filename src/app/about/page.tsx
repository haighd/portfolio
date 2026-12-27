import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Download } from "lucide-react";
import { Section } from "@/components/layout";
import { Badge, Button } from "@/components/ui";
import { getSkillsSummary } from "@/data/skills";
import { getAboutContent, getExperiences } from "@/lib/content";
import { MDXContent } from "@/components/mdx-content";
import { pageMetadata } from "@/lib/utils";

export const metadata = pageMetadata(
  "About",
  "Analytics leader with hands-on technical depth in Python, SQL, and ML/AI."
);

const skills = getSkillsSummary();

// Fallback content for when the about content is not available
const fallbackBio = (
  <>
    <p className="text-lg">
      I worked as a paramedic in New Jersey from 2007 to 2019 while moving into
      operations, process improvement, and then analytics.
    </p>
    <p>
      That path took me through Saint Clare&apos;s Health System, Quest
      Diagnostics, UnitedHealth Group, and Becton, Dickinson before I joined
      Merck in 2023. My specialty is analytics, process improvement, and team
      leadership.
    </p>
    <p>
      Currently, I lead the analytics behind Clinical Trial Operations
      Continuous Improvement at Merck, where I develop data models, dashboards,
      and an application for business process optimization and partner with
      cross-functional teams to drive data-informed decision making.
    </p>
    <p>
      Outside of work, I build side projects that let me explore new
      technologies and stay sharp on the technical side. From algorithmic
      trading systems to full-stack web applications, these projects keep me
      connected to the craft of building software.
    </p>
  </>
);

export default async function AboutPage() {
  const [about, experiences] = await Promise.all([
    getAboutContent(),
    getExperiences(),
  ]);

  // Current role is the experience without an endDate
  const currentExperience = experiences.find((exp) => !exp.endDate);

  const title = about?.title ?? "About Me";
  // Derive current role/company from experiences (source of truth), fall back to about content, then hardcoded
  const currentRole =
    currentExperience?.role ??
    about?.currentRole ??
    "Director, Continuous Improvement Analytics";
  const currentCompany =
    currentExperience?.company ??
    about?.currentCompany ??
    "Merck & Co.";
  const focusAreas = about?.focusAreas ?? ["ML/AI", "Analytics", "Leadership"];
  const location = about?.location ?? "Roxbury Township, NJ";

  return (
    <>
      <Section className="pt-24 md:pt-32" data-pagefind-meta="type:page">
        <div className="grid gap-12 md:grid-cols-3">
          <div className="md:col-span-2">
            <h1 className="text-4xl font-bold tracking-tight">
              {title}
              <span className="mt-2 block h-1 w-16 rounded-full bg-foreground/20" />
            </h1>
            <div className="mt-6 space-y-4 text-muted-foreground">
              {about?.body ? (
                <MDXContent code={about.body} />
              ) : (
                fallbackBio
              )}
            </div>
            <div className="mt-8 flex flex-wrap gap-4">
              <Button asChild>
                <Link href="/experience">
                  View Experience
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/projects">See Projects</Link>
              </Button>
            </div>
          </div>
          <div className="space-y-6">
            {/* Headshot */}
            <div className="overflow-hidden rounded-lg border border-border">
              <Image
                src="/static/images/headshot.webp"
                alt="Dan Haight"
                width={600}
                height={400}
                className="w-full object-cover"
                priority
              />
            </div>
            {/* Resume Download */}
            <Button variant="outline" className="w-full" asChild>
              <a
                href="/static/dan-haight-resume.pdf"
                download="Dan Haight - Resume.pdf"
              >
                <Download className="h-4 w-4" />
                Download Resume
              </a>
            </Button>
            <div className="rounded-lg border border-border p-6">
              <h2 id="current-role" className="font-semibold">
                Current Role
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">{currentRole}</p>
              <p className="text-sm text-muted-foreground">{currentCompany}</p>
            </div>
            <div className="rounded-lg border border-border p-6">
              <h2 id="location" className="font-semibold">
                Location
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">{location}</p>
            </div>
            <div className="rounded-lg border border-border p-6">
              <h2 id="focus-areas" className="font-semibold">
                Focus Areas
              </h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {focusAreas.map((area) => (
                  <Badge key={area} variant="secondary">
                    {area}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Section>

      <Section className="relative border-t border-border bg-muted/30">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-foreground/20 to-transparent" />
        <h2 id="skills" className="text-2xl font-semibold tracking-tight">
          Skills & Technologies
          <span className="mt-2 block h-1 w-12 rounded-full bg-foreground/20" />
        </h2>
        <p className="mt-2 text-muted-foreground">
          Technical skills I use in my work and side projects.
        </p>
        <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(skills).map(([category, items]) => (
            <div key={category}>
              <h3 className="flex items-center gap-2 font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-foreground/40" />
                {category}
              </h3>
              <ul role="list" className="mt-3 space-y-2">
                {items.map((skill) => (
                  <li key={skill} className="text-sm text-muted-foreground">
                    {skill}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <Section>
        <div className="mx-auto max-w-2xl text-center">
          <h2 id="connect" className="text-2xl font-semibold tracking-tight">
            Let&apos;s Connect
          </h2>
          <p className="mt-4 text-muted-foreground">
            Interested in discussing analytics, data science, or potential
            opportunities? I&apos;d love to hear from you.
          </p>
          <Button asChild className="mt-6">
            <Link href="/contact">Get in Touch</Link>
          </Button>
        </div>
      </Section>
    </>
  );
}
