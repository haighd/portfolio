"use client";

import * as React from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Container, Logo } from "@/components/ui";
import { ThemeToggle } from "@/components/theme-toggle";
import { SearchTrigger, SearchDialog } from "@/components/search";

const navigation = [
  { name: "About", href: "/about" },
  { name: "Now", href: "/now" },
  { name: "Experience", href: "/experience" },
  { name: "Skills & Certs", href: "/skills" },
  { name: "Projects", href: "/projects" },
  { name: "Blog", href: "/blog" },
  { name: "Contact", href: "/contact" },
];

/** "page" for the open page, "true" for the section that a post or project is in */
function currentMark(pathname: string, href: string) {
  if (pathname === href) return "page";
  return pathname?.startsWith(`${href}/`) ? "true" : undefined;
}

export function Header() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const menuButtonRef = React.useRef<HTMLButtonElement>(null);
  const headerRef = React.useRef<HTMLElement>(null);

  // The header stays in place between pages, so close what covers the new page.
  const [shownPath, setShownPath] = React.useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    setMobileMenuOpen(false);
    setSearchOpen(false);
  }

  // Going Back or Forward can also change only the "#" part, which pathname leaves out
  React.useEffect(() => {
    const onPopState = () => {
      setMobileMenuOpen(false);
      setSearchOpen(false);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const changeSearch = (open: boolean) => {
    if (open) {
      // The open menu would cover the search box
      setMobileMenuOpen(false);
      // Closing search returns focus here, because the menu's links are gone
      if (document.activeElement?.closest("#mobile-menu")) {
        menuButtonRef.current?.focus();
      }
    }
    setSearchOpen(open);
  };

  // Close the mobile menu on Escape and return focus to its button.
  // Also close it when Tab moves past it, because it covers the page's links.
  React.useEffect(() => {
    if (!mobileMenuOpen || searchOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMobileMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    // Not on blur: a click on the page would move the page before the click ends
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const focused = document.activeElement;
      if (!focused || focused === document.body) return;
      if (headerRef.current?.contains(focused)) return;
      flushSync(() => setMobileMenuOpen(false));
      // The page moves up when the menu closes, but the browser is still scrolling
      // to where the link was. "center" replaces that scroll; "nearest" may not.
      focused.scrollIntoView({
        block: "center",
        behavior: "instant",
      });
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
    };
  }, [mobileMenuOpen, searchOpen]);

  return (
    <>
      <SearchDialog open={searchOpen} onOpenChange={changeSearch} />
      <header
        ref={headerRef}
        className="border-border bg-background/90 sticky top-0 z-50 border-b backdrop-blur-sm"
      >
      {/* At most as tall as the screen, so a long menu scrolls. 1px is the border. */}
      <Container className="flex max-h-[calc(100dvh-1px)] flex-col">
        {/* The buttons move to a second row when large text leaves no room for them */}
        <nav
          aria-label="Main"
          className="flex min-h-16 shrink-0 flex-wrap items-center justify-between py-1"
        >
          {/* Logo */}
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="hover:text-muted-foreground flex items-center gap-2 py-2 text-lg font-semibold whitespace-nowrap tracking-tight transition-colors"
          >
            <Logo variant="d-bars" size={28} />
            <span>Dan Haight</span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden items-center gap-6 lg:flex print:hidden">
            <ul className="flex items-center gap-8 whitespace-nowrap">
              {navigation.map((item) => (
                <li key={item.name}>
                  <Link
                    href={item.href}
                    aria-current={currentMark(pathname, item.href)}
                    className={cn(
                      "hover:text-foreground text-sm transition-colors",
                      currentMark(pathname, item.href)
                        ? "text-foreground"
                        : "text-muted-foreground"
                    )}
                  >
                    {item.name}
                  </Link>
                </li>
              ))}
            </ul>
            <SearchTrigger onClick={() => changeSearch(true)} />
            <ThemeToggle />
          </div>

          {/* Mobile Controls */}
          <div className="ml-auto flex items-center lg:hidden print:hidden [&>button]:inline-flex [&>button]:size-11 [&>button]:items-center [&>button]:justify-center">
            <SearchTrigger onClick={() => changeSearch(true)} />
            <ThemeToggle />
            <button
              ref={menuButtonRef}
              type="button"
              className="text-muted-foreground hover:bg-muted hover:text-foreground inline-flex items-center justify-center rounded-md p-2"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-menu"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? (
                <X className="h-6 w-6" aria-hidden="true" />
              ) : (
                <Menu className="h-6 w-6" aria-hidden="true" />
              )}
            </button>
          </div>
        </nav>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <div
            id="mobile-menu"
            className="border-border flex min-h-0 flex-col border-t pb-3 lg:hidden"
          >
            {/* Scrolls when the menu is taller than the screen, as on a sideways phone */}
            <ul className="-mx-1 mt-3 space-y-2 overflow-y-auto p-1">
              {navigation.map((item) => (
                <li key={item.name}>
                  <Link
                    href={item.href}
                    aria-current={currentMark(pathname, item.href)}
                    className={cn(
                      "hover:bg-muted block rounded-md px-3 py-2.5 text-base transition-colors",
                      currentMark(pathname, item.href)
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground"
                    )}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    {item.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Container>
    </header>
    </>
  );
}
