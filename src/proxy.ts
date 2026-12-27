import { NextResponse, type NextRequest } from "next/server";

export const config = { matcher: "/blog/tags/:tag" };

// Tag pages exist only in lowercase. A redirect in next.config.ts ignores case,
// so it would send the lowercase address to itself forever.
export function proxy({ nextUrl }: NextRequest) {
  let tag;
  try {
    // Decode first, because codes such as %2B contain capital letters
    tag = decodeURIComponent(nextUrl.pathname.replace("/blog/tags/", ""));
  } catch {
    return; // Next.js answers addresses with broken codes
  }
  const lowercase = tag.toLowerCase();
  if (tag === lowercase) return;

  const url = nextUrl.clone();
  url.pathname = `/blog/tags/${encodeURIComponent(lowercase)}`;
  return NextResponse.redirect(url, 308);
}
