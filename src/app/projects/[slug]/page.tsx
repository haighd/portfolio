import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  Github,
  Lightbulb,
  Lock,
  Target,
  TrendingUp,
} from "lucide-react";
import { Section } from "@/components/layout";
import { Badge, Button } from "@/components/ui";
import { MDXContent } from "@/components/mdx-content";
import { CaseStudySection } from "@/components/case-study-section";
import { GetInTouch } from "@/components/get-in-touch";
import { getProjectBySlug, getProjects } from "@/lib/content";
import { pageMetadata } from "@/lib/utils";

interface ProjectPageProps {
  params: Promise<{ slug: string }>;
}

// Unknown addresses get the finished 404 page, which works without JavaScript
export const dynamicParams = false;

export async function generateStaticParams() {
  const projects = await getProjects();
  return projects.map((project) => ({ slug: project.slug }));
}

export async function generateMetadata({
  params,
}: ProjectPageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);

  if (!project) {
    return { title: "Project Not Found" };
  }

  return pageMetadata(project.title, project.description);
}

export default async function ProjectPage({ params }: ProjectPageProps) {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);

  if (!project) {
    notFound();
  }

  return (
    <Section className="pt-24 md:pt-32" containerSize="narrow">
      <Link
        href="/projects"
        className="-mt-3 mb-5 inline-flex items-center gap-2 py-3 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to projects
      </Link>

      <header className="mb-12">
        <h1 className="text-4xl font-bold tracking-tight">{project.title}</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          {project.description}
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          {project.techStack?.map((tech) => (
            <Badge key={tech} variant="secondary">
              {tech}
            </Badge>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap gap-4">
          {project.private ? (
            <p className="text-muted-foreground inline-flex min-h-10 items-center gap-2 text-sm">
              <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
              The code for this project is private.
            </p>
          ) : project.github ? (
            <Button variant="outline" asChild>
              <a
                href={project.github}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Github className="h-4 w-4" />
                View on GitHub
              </a>
            </Button>
          ) : null}{" "}
          {project.liveUrl && (
            <Button variant="outline" asChild>
              <a
                href={project.liveUrl}
                aria-describedby={project.liveNote ? "live-note" : undefined}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="h-4 w-4" />
                Live Demo
              </a>
            </Button>
          )}
        </div>
        {project.liveUrl && project.liveNote && (
          <p
            id="live-note"
            className="mt-3 text-sm text-muted-foreground"
          >
            {project.liveNote}
          </p>
        )}
      </header>

      {project.image && (
        <Image
          src={project.image}
          alt={`Screenshot of ${project.title}`}
          width={1600}
          height={1000}
          sizes="(min-width: 42rem) 39rem, calc(100vw - 3rem)"
          priority
          className="border-border mb-12 h-auto w-full rounded-lg border"
        />
      )}

      {(project.challenge ||
        project.approach ||
        project.impact ||
        project.learnings) && (
        <div className="mb-12 space-y-6 rounded-lg border border-border bg-muted/30 p-6">
          <h2
            id="case-study"
            className="text-2xl font-semibold tracking-tight"
          >
            Case Study
          </h2>

          {project.challenge && (
            <CaseStudySection
              title="The Challenge"
              content={project.challenge}
              icon={<Target className="h-5 w-5 text-accent" />}
            />
          )}

          {project.approach && (
            <CaseStudySection
              title="The Approach"
              content={project.approach}
              icon={<Lightbulb className="h-5 w-5 text-accent" />}
            />
          )}

          {project.impact && (
            <CaseStudySection
              title="Impact & Results"
              content={project.impact}
              icon={<TrendingUp className="h-5 w-5 text-accent" />}
            />
          )}

          {project.learnings && (
            <CaseStudySection
              title="Key Learnings"
              content={project.learnings}
              icon={<BookOpen className="h-5 w-5 text-accent" />}
            />
          )}
        </div>
      )}

      <article data-pagefind-meta="type:project">
        <MDXContent code={project.body} />
      </article>

      <GetInTouch />
    </Section>
  );
}
