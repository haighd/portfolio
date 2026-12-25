import { ImageResponse } from "@vercel/og";
import { getAllBlogTags, getBlogPosts, getProjects } from "@/lib/content";
import { pictureName, tagPageTitle } from "@/lib/utils";

// Draw every picture at build time. Any other name is a 404, so nobody can put
// their own words on a picture. New content gets its picture on the next deploy.
export const dynamic = "force-static";
export const dynamicParams = false;

// `check:pages` fails when a page's title is missing here.
const PAGE_TITLES = [
  "About",
  "Blog",
  "Contact",
  "Experience",
  "Now",
  "Projects",
  "Skills & Certifications",
];

type Picture = { title: string; description?: string };

async function getPictures(): Promise<Picture[]> {
  const [posts, projects, tags] = await Promise.all([
    getBlogPosts(),
    getProjects(),
    getAllBlogTags(),
  ]);
  return [
    ...PAGE_TITLES.map((title) => ({ title })),
    ...projects.map(({ title }) => ({ title })),
    ...tags.map((tag) => ({ title: tagPageTitle(tag) })),
    ...posts.map(({ title, description }) => ({ title, description })),
  ];
}

export async function generateStaticParams() {
  const pictures = await getPictures();
  return [
    { picture: [] },
    ...pictures.map(({ title }) => ({ picture: [pictureName(title)] })),
  ];
}

/**
 * Truncates text at word boundaries to avoid cutting words in half.
 * Handles Unicode characters properly.
 */
function truncateAtWordBoundary(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }

  // Find the last space before maxLength
  const truncated = text.slice(0, maxLength);
  const lastSpaceIndex = truncated.lastIndexOf(" ");

  if (lastSpaceIndex > maxLength * 0.5) {
    // Only use word boundary if it's past halfway
    return truncated.slice(0, lastSpaceIndex) + "...";
  }

  return truncated + "...";
}

/**
 * Determines font size based on title length with multiple breakpoints.
 */
function getTitleFontSize(titleLength: number): number {
  if (titleLength <= 30) return 72;
  if (titleLength <= 50) return 64;
  if (titleLength <= 80) return 48;
  return 40;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ picture?: string[] }> }
) {
  const name = (await params).picture?.join("/");
  const picture: Picture | undefined = name
    ? (await getPictures()).find(({ title }) => pictureName(title) === name)
    : { title: "Dan Haight" };

  if (!picture) {
    return new Response("Not found", { status: 404 });
  }

  // Only blog posts have a description
  const { title, description } = picture;

  // Build JSX element for OG image
  const imageElement = (
    <div
      style={{
        height: "100%",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: "#0a0a0a",
        padding: "60px",
      }}
    >
      {/* Top: Type badge */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
        }}
      >
        {description && (
          <span
            style={{
              backgroundColor: "#3b82f6",
              color: "#ffffff",
              padding: "8px 16px",
              borderRadius: "6px",
              fontSize: "20px",
              fontWeight: 600,
            }}
          >
            Blog Post
          </span>
        )}
      </div>

      {/* Middle: Title and description */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "20px",
        }}
      >
        <h1
          style={{
            fontSize: `${getTitleFontSize(title.length)}px`,
            fontWeight: 700,
            color: "#ffffff",
            lineHeight: 1.2,
            margin: 0,
          }}
        >
          {title}
        </h1>
        {description && (
          <p
            style={{
              fontSize: "28px",
              color: "#a1a1aa",
              margin: 0,
              lineHeight: 1.4,
            }}
          >
            {truncateAtWordBoundary(description, 120)}
          </p>
        )}
      </div>

      {/* Bottom: Branding */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
          }}
        >
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "50%",
              backgroundColor: "#3b82f6",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#ffffff",
              fontSize: "24px",
              fontWeight: 700,
            }}
          >
            DH
          </div>
          <span
            style={{
              fontSize: "24px",
              color: "#ffffff",
              fontWeight: 500,
            }}
          >
            Dan Haight
          </span>
        </div>
        <span
          style={{
            fontSize: "22px",
            color: "#71717a",
          }}
        >
          danalytics.info
        </span>
      </div>
    </div>
  );

  return new ImageResponse(imageElement, {
    width: 1200,
    height: 630,
    headers: { "Cache-Control": "public, max-age=86400" },
  });
}
