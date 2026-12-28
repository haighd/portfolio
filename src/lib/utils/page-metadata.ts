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

/** File name of the link-preview picture that shows this title. */
export function pictureName(title: string): string {
  return `${title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}.png`;
}

/** Address of the link-preview picture that shows this title. */
export function pictureUrl(title: string): string {
  return `https://danalytics.info/api/og/${pictureName(title)}`;
}

// Names that a capital first letter doesn't get right
const tagNames = new Map([
  ["mdx", "MDX"],
  ["nextjs", "Next.js"],
  ["tailwindcss", "Tailwind CSS"],
  ["typescript", "TypeScript"],
]);

export function capitalizeTag(tag: string): string {
  const name = tag.toLowerCase().replaceAll("-", " ");
  return tagNames.get(name) ?? name.charAt(0).toUpperCase() + name.slice(1);
}

export function tagPageTitle(tag: string): string {
  return `Posts tagged "${capitalizeTag(tag)}"`;
}

/** Page metadata with the page's own link-preview picture, which shows its title. */
export function pageMetadata(title: string, description: string): Metadata {
  const image = pictureUrl(title);

  return {
    title,
    description,
    openGraph: {
      ...sharedOpenGraph,
      images: [{ url: image, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      images: [image],
    },
  };
}
