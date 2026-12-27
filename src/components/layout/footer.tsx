import Link from "next/link";
import { Github, Linkedin, Mail, Rss } from "lucide-react";
import { Container } from "@/components/ui";
import { CurrentYear } from "./current-year";

const footerLinks = [
  { name: "Now", href: "/now" },
  { name: "Contact", href: "/contact" },
];

const socialLinks = [
  {
    name: "GitHub",
    href: "https://github.com/haighd",
    icon: Github,
  },
  {
    name: "LinkedIn",
    href: "https://linkedin.com/in/djhaight",
    icon: Linkedin,
  },
  {
    name: "Email",
    href: "mailto:dan@danalytics.info",
    icon: Mail,
  },
  {
    name: "RSS Feed",
    href: "/feed.xml",
    icon: Rss,
  },
];

export function Footer() {
  return (
    <footer className="border-t border-border">
      <Container>
        <div className="flex flex-col items-center justify-between gap-6 py-8 md:flex-row">
          {/* Copyright */}
          <p className="text-sm text-muted-foreground">
            &copy; <CurrentYear builtYear={new Date().getFullYear()} /> Dan Haight. All rights reserved.
          </p>

          {/* Footer Navigation Links */}
          <nav aria-label="Footer" className="flex items-center gap-6">
            {footerLinks.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                className="-m-3 p-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.name}
              </Link>
            ))}
          </nav>

          {/* Social Links */}
          <div className="flex items-center gap-6">
            {socialLinks.map((link) => {
              const Icon = link.icon;
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  className="-m-3 p-3 text-muted-foreground transition-colors hover:text-foreground"
                  aria-label={link.name}
                  target={link.href.startsWith("http") ? "_blank" : undefined}
                  rel={
                    link.href.startsWith("http")
                      ? "noopener noreferrer"
                      : undefined
                  }
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </Link>
              );
            })}
          </div>
        </div>
      </Container>
    </footer>
  );
}
