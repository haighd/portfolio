import { Download, Github, Linkedin, Mail } from "lucide-react";
import { CopyEmail } from "@/components/copy-email";
import { Section } from "@/components/layout";
import { Button } from "@/components/ui";
import { cn, pageMetadata } from "@/lib/utils";

export const metadata = pageMetadata(
  "Contact",
  "Get in touch with Dan Haight. Open to discussing analytics, data science, and potential opportunities."
);

const contactMethods = [
  {
    name: "Email",
    description: "Best for detailed inquiries",
    href: "mailto:dan@danalytics.info",
    icon: Mail,
    label: "dan@danalytics.info",
  },
  {
    name: "LinkedIn",
    description: "Connect professionally",
    href: "https://linkedin.com/in/djhaight",
    icon: Linkedin,
    label: "linkedin.com/in/djhaight",
    external: true,
  },
  {
    name: "GitHub",
    description: "See my code",
    href: "https://github.com/haighd",
    icon: Github,
    label: "github.com/haighd",
    external: true,
  },
];

export default function ContactPage() {
  return (
    <>
      {/* The page never says "contact", so add the word to the search index */}
      <Section
        className="pt-24 md:pt-32"
        data-search-words="Contact"
        data-pagefind-index-attrs="data-search-words"
      >
        <div className="mx-auto max-w-2xl">
          <h1 className="text-4xl font-bold tracking-tight">Get in Touch</h1>
          <p className="mt-4 text-lg text-muted-foreground">
            I&apos;m always interested in discussing analytics, data science, or
            potential opportunities. Feel free to reach out through any of the
            channels below.
          </p>
        </div>
      </Section>

      <Section className="border-t border-border">
        <div className="mx-auto max-w-2xl">
          <div className="space-y-6">
            {contactMethods.map((method) => {
              const Icon = method.icon;
              const link = (
                <a
                  key={method.name}
                  href={method.href}
                  target={method.external ? "_blank" : undefined}
                  rel={method.external ? "noopener noreferrer" : undefined}
                  className={cn(
                    "flex items-start gap-4 rounded-lg border border-border p-6 transition-colors hover:border-foreground/20 hover:bg-muted/50",
                    // Room for the copy button, under the address on phones
                    method.name === "Email" &&
                      "pb-20 sm:pb-6 sm:pr-36 noscript:pb-6 print:pb-6"
                  )}
                >
                  <div className="rounded-full bg-muted p-3">
                    <Icon
                      className="h-5 w-5 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="flex-1 wrap-anywhere">
                    <h2 className="font-semibold">
                      {method.name}
                      {method.external && (
                        <span className="sr-only"> (opens in new tab)</span>
                      )}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {method.description}
                    </p>
                    <p className="mt-2 text-sm">{method.label}</p>
                  </div>
                </a>
              );
              if (method.name !== "Email") return link;
              // Beside the link, because a link can't contain a button
              return (
                <div key={method.name} className="relative">
                  {link}
                  <CopyEmail
                    email={method.label}
                    className="absolute bottom-6 left-21 sm:right-6 sm:bottom-auto sm:left-auto sm:top-1/2 sm:-translate-y-1/2"
                  />
                </div>
              );
            })}
          </div>
        </div>
      </Section>

      <Section className="bg-muted/30">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-xl font-semibold tracking-tight">
            What I&apos;m Open To
          </h2>
          <ul role="list" className="mt-6 space-y-3 text-muted-foreground">
            <li>Conversations about analytics strategy and team building</li>
            <li>Technical discussions on ML/AI implementation</li>
            <li>Collaboration on interesting data projects</li>
            <li>Speaking opportunities on analytics leadership</li>
          </ul>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg">
              <a href="mailto:dan@danalytics.info">
                <Mail className="h-4 w-4" aria-hidden="true" />
                Send an Email
              </a>
            </Button>{" "}
            <Button variant="outline" asChild size="lg">
              <a
                href="/static/dan-haight-resume.pdf"
                download="Dan Haight - Resume.pdf"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download resume
              </a>
            </Button>
          </div>
        </div>
      </Section>
    </>
  );
}
