import { join } from "node:path";
import { ImageResponse } from "@vercel/og";
import sharp from "sharp";
import {
  getAllBlogTags,
  getBlogPosts,
  getExperiences,
  getProjects,
} from "@/lib/content";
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
  "Leading a $50.2 Million Improvement Portfolio",
  "Now",
  "Projects",
  "Skills & Certifications",
];

type Picture = { title: string; description?: string; image?: string };

async function getPictures(): Promise<Picture[]> {
  const [posts, projects, tags] = await Promise.all([
    getBlogPosts(),
    getProjects(),
    getAllBlogTags(),
  ]);
  return [
    ...PAGE_TITLES.map((title) => ({ title })),
    ...projects.map(({ title, image }) => ({ title, image })),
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

const SCREENSHOT = { width: 632, height: 400 };

/**
 * Reads a project's screenshot, cut to size from its top.
 * The picture library can't draw WebP, so this makes a PNG.
 */
async function readScreenshot(image: string): Promise<string> {
  const png = await sharp(join(process.cwd(), "public", image))
    .resize({ ...SCREENSHOT, position: "top" })
    .png()
    .toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}

const SIZE = { width: 1200, height: 630 };
const HEADERS = { "Cache-Control": "public, max-age=86400" };
const PHOTO = { width: 500, height: SIZE.height };

/** The home page's picture: Dan's name and current job beside his photo. */
async function drawHomePicture() {
  const experiences = await getExperiences();
  const current = experiences.find((experience) => !experience.endDate);
  const role = current?.role ?? "Director, Continuous Improvement Analytics";
  const company = current?.company ?? "Merck & Co.";
  const photo = await sharp(
    join(process.cwd(), "public/static/images/headshot.webp")
  )
    .resize({ height: PHOTO.height })
    // Puts his face in the middle of the photo's half
    .extract({ ...PHOTO, left: 233, top: 0 })
    .png()
    .toBuffer();

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        backgroundColor: "#0a0a0a",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: SIZE.width - PHOTO.width,
          height: "100%",
          boxSizing: "border-box",
          padding: "60px 40px 60px 60px",
        }}
      >
        {/* Empty, so the name sits in the middle */}
        <div style={{ display: "flex" }} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 96, color: "#ffffff", lineHeight: 1.1 }}>
            Dan Haight
          </div>
          <div
            style={{
              fontSize: 44,
              color: "#ffffff",
              lineHeight: 1.25,
              marginTop: 28,
            }}
          >
            {role}
          </div>
          <div
            style={{
              fontSize: 44,
              color: "#a1a1aa",
              lineHeight: 1.25,
              marginTop: 12,
            }}
          >
            {company}
          </div>
        </div>
        <div style={{ fontSize: 26, color: "#a1a1aa" }}>danalytics.info</div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn into the picture, not on a page */}
      <img
        src={`data:image/png;base64,${photo.toString("base64")}`}
        alt=""
        {...PHOTO}
      />
    </div>,
    { ...SIZE, headers: HEADERS }
  );
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ picture?: string[] }> }
) {
  const name = (await params).picture?.join("/");
  if (!name) return drawHomePicture();

  const picture = (await getPictures()).find(
    ({ title }) => pictureName(title) === name
  );

  if (!picture) {
    return new Response("Not found", { status: 404 });
  }

  // Only blog posts have a description, and only some projects have an image
  const { title, description, image } = picture;
  const screenshot = image && (await readScreenshot(image));
  const titleSize = getTitleFontSize(title.length);

  // Build JSX element for OG image
  const imageElement = (
    <div
      style={{
        height: "100%",
        width: "100%",
        // The tests draw with a newer version than Next.js, and only that one needs this
        boxSizing: "border-box",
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

      {/* Middle: Title and description, beside the screenshot if there is one */}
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
            flexDirection: "column",
            width: screenshot ? "400px" : "100%",
            gap: "20px",
          }}
        >
          <h1
            style={{
              fontSize: `${screenshot ? Math.min(titleSize, 60) : titleSize}px`,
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
        {screenshot && (
          // eslint-disable-next-line @next/next/no-img-element -- drawn into the picture, not on a page
          <img
            src={screenshot}
            alt=""
            {...SCREENSHOT}
            style={{ border: "1px solid #3f3f46", borderRadius: "12px" }}
          />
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

  return new ImageResponse(imageElement, { ...SIZE, headers: HEADERS });
}
