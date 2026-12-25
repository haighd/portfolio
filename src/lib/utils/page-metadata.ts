import type { Metadata } from "next";

/**
 * Link-preview values for every page. A page's openGraph replaces the layout's,
 * so spread these into both. Next.js fills in each page's own title,
 * description, and address.
 */
export const sharedOpenGraph = {
  url: "./",
  siteName: "Dan Haight",
  locale: "en_US",
  type: "website",
} as const;

/** Page metadata with the page's own link-preview picture, which shows its title. */
export function pageMetadata(title: string, description: string): Metadata {
  const image = new URL("https://danalytics.info/api/og");
  image.searchParams.set("title", title);

  return {
    title,
    description,
    openGraph: {
      ...sharedOpenGraph,
      images: [{ url: image.href, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      images: [image.href],
    },
  };
}
