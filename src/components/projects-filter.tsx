"use client";

import { Suspense, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import type { Project } from "@/lib/content";
import { Button } from "@/components/ui";
import { badgeVariants } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ProjectCard } from "@/components/project-card";

interface ProjectsFilterProps {
  projects: Project[];
  allTech: string[];
}

const SORT_OPTIONS = {
  default: "Default order",
  featured: "Featured first",
  alphabetical: "A-Z",
};

// The page is built ahead of time, before any filter is known, so it starts as the full list
export function ProjectsFilter(props: ProjectsFilterProps) {
  return (
    <Suspense fallback={<FilteredProjects {...props} search="" />}>
      <ProjectsFromAddress {...props} />
    </Suspense>
  );
}

function ProjectsFromAddress(props: ProjectsFilterProps) {
  return <FilteredProjects {...props} search={useSearchParams().toString()} />;
}

// The filter lives in the page address, so Back and shared links keep it
function FilteredProjects({
  projects,
  allTech,
  search,
}: ProjectsFilterProps & { search: string }) {
  const pathname = usePathname();
  const sortRef = useRef<HTMLSelectElement>(null);
  // A filter that matches one project is no use, so offer shared tech only
  const sharedTech = allTech.filter(
    (tech) => projects.filter((p) => p.techStack?.includes(tech)).length > 1,
  );

  const params = new URLSearchParams(search);
  const selectedTech = sharedTech.filter((tech) =>
    params.getAll("tech").includes(tech),
  );
  const sort = params.get("sort") ?? "";
  const sortBy = Object.hasOwn(SORT_OPTIONS, sort) ? sort : "default";

  const sorted = projects
    .filter(
      (p) =>
        selectedTech.length === 0 ||
        p.techStack?.some((tech) => selectedTech.includes(tech)),
    )
    .sort((a, b) => {
      switch (sortBy) {
        case "featured":
          // Sort featured projects first, then by order
          return (
            (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || a.order - b.order
          );
        case "alphabetical":
          return a.title.localeCompare(b.title);
        default:
          return a.order - b.order;
      }
    });

  // Replaces the address, so Back leaves the page instead of undoing each choice.
  // Reads it fresh, so a second quick click doesn't lose the first.
  const update = (edit: (params: URLSearchParams) => void) => {
    const next = new URLSearchParams(window.location.search);
    edit(next);
    const query = next.toString();
    window.history.replaceState(
      null,
      "",
      `${pathname}${query && `?${query}`}${window.location.hash}`,
    );
  };

  const toggleTech = (tech: string) =>
    update((next) => {
      const current = next.getAll("tech");
      next.delete("tech");
      for (const name of current) if (name !== tech) next.append("tech", name);
      if (!current.includes(tech)) next.append("tech", tech);
    });

  const changeSort = (sort: string) =>
    update((next) => {
      if (sort === "default") next.delete("sort");
      else next.set("sort", sort);
    });

  const clearFilters = () => {
    update((next) => {
      next.delete("tech");
      next.delete("sort");
    });
    // The Clear button is about to disappear, and focus would be lost with it
    sortRef.current?.focus();
  };

  const hasFilters = selectedTech.length > 0 || sortBy !== "default";

  return (
    <>
      <div
        className="mb-8 space-y-4"
        role="region"
        aria-label="Project filters"
        data-pagefind-ignore
      >
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by technology">
          {sharedTech.map((tech) => (
            <button
              key={tech}
              type="button"
              onClick={() => toggleTech(tech)}
              aria-pressed={selectedTech.includes(tech)}
              className={cn(
                badgeVariants({
                  variant: selectedTech.includes(tech) ? "default" : "outline",
                }),
                "cursor-pointer pointer-coarse:min-h-9 pointer-coarse:px-3",
              )}
            >
              {tech}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4">
          <select
            ref={sortRef}
            value={sortBy}
            onChange={(e) => changeSort(e.target.value)}
            className="bg-background border-border pointer-coarse:min-h-11 rounded-md border px-3 py-1.5 text-sm"
            aria-label="Sort projects by"
          >
            {Object.entries(SORT_OPTIONS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="mr-1 h-4 w-4" />
              Clear
            </Button>
          )}
        </div>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {sorted.length > 0
          ? `Showing ${sorted.length} project${sorted.length === 1 ? "" : "s"}`
          : "No projects match the selected filters"}
      </p>

      {sorted.length > 0 ? (
        <div className="grid gap-6">
          {sorted.map((project, index) => (
            <ProjectCard
              key={project.slug}
              project={project}
              priority={index === 0}
            />
          ))}
        </div>
      ) : (
        <p className="text-muted-foreground py-8 text-center">
          No projects match the selected filters.
        </p>
      )}
    </>
  );
}
