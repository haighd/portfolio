import { NextResponse, type NextRequest } from "next/server";

export const config = { matcher: "/blog/tags/:tag" };

// Tag pages exist only in lowercase. A redirect in next.config.ts ignores case,
// so it would send the lowercase address to itself forever.
export function proxy({ nextUrl }: NextRequest) {
  const lowercase = nextUrl.pathname.toLowerCase();
  if (nextUrl.pathname === lowercase) return;

  const url = nextUrl.clone();
  url.pathname = lowercase;
  return NextResponse.redirect(url, 308);
}
