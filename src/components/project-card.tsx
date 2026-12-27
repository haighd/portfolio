import Image from "next/image";
import Link from "next/link";
import { ExternalLink, Github, Lock } from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Badge,
} from "@/components/ui";
import type { Project } from "@/lib/content";

interface ProjectCardProps {
  project: Project;
  /** Load the screenshot right away, for a card at the top of the page */
  priority?: boolean;
}

export function ProjectCard({ project, priority }: ProjectCardProps) {
  return (
    <Card className="flex break-inside-avoid flex-col overflow-hidden md:flex-row-reverse print:min-[30rem]:flex-row-reverse">
      {project.image && (
        <Image
          src={project.image}
          alt={`Screenshot of ${project.title}`}
          width={1600}
          height={1000}
          priority={priority}
          fetchPriority={priority ? "high" : undefined}
          sizes="(min-width: 768px) 420px, 100vw"
          className="border-border aspect-[16/10] w-full self-start border-b object-cover object-top md:m-6 md:w-2/5 md:shrink-0 md:rounded-md md:border print:min-[30rem]:m-6 print:min-[30rem]:w-2/5 print:min-[30rem]:shrink-0 print:min-[30rem]:rounded-md print:min-[30rem]:border"
        />
      )}
      <div className="flex flex-1 flex-col">
        <CardHeader>
          <CardTitle>
            <Link
              href={`/projects/${project.slug}`}
              className="hover:text-accent transition-colors"
            >
              {project.title}
            </Link>
          </CardTitle>
          <CardDescription>{project.description}</CardDescription>
        </CardHeader>
        <CardContent className="flex-1">
          <div className="flex flex-wrap gap-2">
            {project.techStack?.slice(0, 4).map((tech) => (
              <Badge key={tech} variant="secondary">
                {tech}
              </Badge>
            ))}
            {(project.techStack?.length ?? 0) > 4 && (
              <Badge variant="outline">
                +{(project.techStack?.length ?? 0) - 4}
              </Badge>
            )}
          </div>
        </CardContent>
        <CardFooter className="gap-x-7">
          <Link
            href={`/projects/${project.slug}`}
            className="text-muted-foreground hover:text-foreground -my-3 py-3 text-sm transition-colors"
          >
            View details
            <span className="sr-only">: {project.title}</span>{" "}
            <span aria-hidden="true">&rarr;</span>
          </Link>
          {project.private ? (
            <span className="text-muted-foreground inline-flex items-center gap-1">
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span className="text-xs">
                Private<span className="sr-only"> repository</span>
              </span>
            </span>
          ) : project.github ? (
            <a
              href={project.github}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-foreground -m-3.5 p-3.5 transition-colors"
              aria-label={`View on GitHub: ${project.title}`}
            >
              <Github className="h-4 w-4" aria-hidden="true" />
            </a>
          ) : null}
          {project.liveUrl && (
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:text-foreground -m-3.5 p-3.5 transition-colors"
              aria-label={`View live site: ${project.title}`}
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
        </CardFooter>
      </div>
    </Card>
  );
}
