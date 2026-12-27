import type { ReactNode } from "react";
import { headingId } from "@/lib/utils";

interface CaseStudySectionProps {
  title: string;
  content: string;
  icon?: ReactNode;
}

export function CaseStudySection({ title, content, icon }: CaseStudySectionProps) {
  return (
    <div>
      <h3
        id={headingId(title)}
        className="flex items-center gap-2 text-lg font-semibold mb-2"
      >
        {icon && <span aria-hidden="true">{icon}</span>}
        {title}
      </h3>
      <p className="text-muted-foreground leading-7">{content}</p>
    </div>
  );
}
