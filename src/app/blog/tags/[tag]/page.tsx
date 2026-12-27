import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Section } from "@/components/layout";
import { BlogPostCard } from "@/components/blog-post-card";
import { getAllBlogTags, getPostsByTag } from "@/lib/content";
import { capitalizeTag, pageMetadata, tagPageTitle } from "@/lib/utils";

interface TagPageProps {
  params: Promise<{ tag: string }>;
}

// Unknown addresses get the finished 404 page, which works without JavaScript
export const dynamicParams = false;

export async function generateStaticParams() {
  const tags = await getAllBlogTags();
  return tags.map((tag) => ({ tag }));
}

export async function generateMetadata({
  params,
}: TagPageProps): Promise<Metadata> {
  const { tag } = await params;
  const posts = await getPostsByTag(tag);
  if (posts.length === 0) {
    notFound();
  }

  const displayTag = capitalizeTag(tag);
  return pageMetadata(
    tagPageTitle(tag),
    `${posts.length} article${posts.length !== 1 ? "s" : ""} tagged with "${displayTag}"`
  );
}

export default async function TagPage({ params }: TagPageProps) {
  const { tag } = await params;
  const posts = await getPostsByTag(tag);
  if (posts.length === 0) {
    notFound();
  }

  const displayTag = capitalizeTag(tag);

  return (
    <Section className="pt-24 md:pt-32" data-pagefind-ignore="all">
      <Link
        href="/blog"
        className="text-muted-foreground hover:text-foreground -mt-3 mb-5 inline-flex items-center gap-2 py-3 text-sm transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to blog
      </Link>

      <div className="mb-12">
        <h1 className="text-4xl font-bold tracking-tight">
          Posts tagged &ldquo;{displayTag}&rdquo;
        </h1>
        <p className="text-muted-foreground mt-4 text-lg">
          {posts.length} article{posts.length !== 1 ? "s" : ""}
        </p>
      </div>

      <h2 className="sr-only">All Posts</h2>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => (
          <BlogPostCard key={post.slug} post={post} />
        ))}
      </div>
    </Section>
  );
}
