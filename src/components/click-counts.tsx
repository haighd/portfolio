"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    umami?: { track: (eventName: string) => void };
  }
}

function clickName(link: HTMLAnchorElement) {
  if (link.pathname === "/static/dan-haight-resume.pdf") {
    return "Resume download";
  }
  if (link.href === "mailto:dan@danalytics.info") return "Contact: email";
  if (link.href === "https://linkedin.com/in/djhaight") {
    return "Contact: LinkedIn";
  }
  if (link.href === "https://github.com/haighd") return "Contact: GitHub";
}

/**
 * Counts resume downloads and contact clicks in Umami, the site's visit counter.
 * Umami's own data-umami-event attribute would open the resume in place of the
 * page, because it replaces the link's click and drops the download name.
 */
export function ClickCounts() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      const name = link && clickName(link);
      // Umami is missing until its script loads, and when a browser blocks it
      if (name) window.umami?.track(name);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
