import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Section } from "@/components/layout";
import { Button } from "@/components/ui";

export const metadata: Metadata = {
  title: "Page not found",
  alternates: { canonical: null },
};

export default function NotFound() {
  return (
    <Section
      className="pt-24 md:pt-32"
      containerSize="narrow"
      data-pagefind-ignore="all"
    >
      <h1 className="text-4xl font-bold tracking-tight">Page not found</h1>
      <p className="mt-4 text-lg text-muted-foreground">
        This page doesn&apos;t exist, or it has moved. Try one of these instead.
      </p>
      <div className="mt-8 flex flex-wrap gap-4">
        <Button asChild>
          <Link href="/">
            Go to the home page
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/projects">View projects</Link>
        </Button>
      </div>
    </Section>
  );
}
