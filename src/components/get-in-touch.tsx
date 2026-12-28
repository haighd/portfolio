import Link from "next/link";

// Outside the article and the search index, because many pages repeat it
export function GetInTouch() {
  return (
    <p data-pagefind-ignore className="text-muted-foreground mt-12 leading-7">
      Have a question about this?{" "}
      <Link
        href="/contact"
        className="text-accent underline underline-offset-4 hover:decoration-2"
      >
        Get in touch
      </Link>
      .
    </p>
  );
}
