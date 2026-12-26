"use client";

import { useState, useMemo } from "react";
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

type SortOption = "default" | "featured" | "alphabetical";

export function ProjectsFilter({ projects, allTech }: ProjectsFilterProps) {
  const [selectedTech, setSelectedTech] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState<SortOption>("default");

  // A filter that matches one project is no use, so offer shared tech only
  const sharedTech = allTech.filter(
    (tech) => projects.filter((p) => p.techStack?.includes(tech)).length > 1,
  );

  // Filter and sort logic - memoized to prevent recalculation on every render
  const sorted = useMemo(() => {
    const filtered = projects.filter((p) => {
      if (selectedTech.size === 0) return true;
      return p.techStack?.some((t) => selectedTech.has(t));
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "featured":
          // Sort featured projects first, then by order
          return (
            (b.featured ? 1 : 0) - (a.featured ? 1 : 0) ||
            a.order - b.order
          );
        case "alphabetical":
          return a.title.localeCompare(b.title);
        default:
          return a.order - b.order;
      }
    });
  }, [projects, selectedTech, sortBy]);

  const toggleTech = (tech: string) => {
    setSelectedTech((currentTech) => {
      const next = new Set(currentTech);
      if (next.has(tech)) {
        next.delete(tech);
      } else {
        next.add(tech);
      }
      return next;
    });
  };

  const clearFilters = () => {
    setSelectedTech(new Set());
    setSortBy("default");
  };

  const hasFilters = selectedTech.size > 0 || sortBy !== "default";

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
              aria-pressed={selectedTech.has(tech)}
              className={cn(
                badgeVariants({
                  variant: selectedTech.has(tech) ? "default" : "outline",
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
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="bg-background border-border pointer-coarse:min-h-11 rounded-md border px-3 py-1.5 text-sm"
            aria-label="Sort projects by"
          >
            <option value="default">Default order</option>
            <option value="featured">Featured first</option>
            <option value="alphabetical">A-Z</option>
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
