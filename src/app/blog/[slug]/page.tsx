import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, Clock } from "lucide-react";
import { Section } from "@/components/layout";
import { Badge } from "@/components/ui";
import { MDXContent } from "@/components/mdx-content";
import { GetInTouch } from "@/components/get-in-touch";
import { getBlogPostBySlug, getBlogPosts, getRelatedPosts } from "@/lib/content";
import { RelatedPosts } from "@/components/related-posts";
import { capitalizeTag, formatDate, pictureUrl, sharedOpenGraph } from "@/lib/utils";

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

// Unknown addresses get the finished 404 page, which works without JavaScript
export const dynamicParams = false;

export async function generateStaticParams() {
  const posts = await getBlogPosts();
  return posts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getBlogPostBySlug(slug);

  if (!post) {
    return { title: "Post Not Found" };
  }

  const image = pictureUrl(post.title);

  return {
    title: post.title,
    description: post.description,
    openGraph: {
      ...sharedOpenGraph,
      title: post.title,
      description: post.description,
      type: "article",
      publishedTime: post.publishedDate,
      modifiedTime: post.updatedDate,
      tags: post.tags?.map(capitalizeTag),
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: post.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.description,
      images: [image],
    },
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = await getBlogPostBySlug(slug);

  if (!post) {
    notFound();
  }

  const relatedPosts = await getRelatedPosts(slug, 3);

  return (
    <Section className="pt-24 md:pt-32" containerSize="narrow">
      <Link
        href="/blog"
        className="text-muted-foreground hover:text-foreground -mt-3 mb-5 inline-flex items-center gap-2 py-3 text-sm transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to blog
      </Link>

      <header className="mb-12">
        <div className="text-muted-foreground mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className="flex items-center gap-1">
            <Calendar className="h-4 w-4" aria-hidden="true" />
            <time dateTime={post.publishedDate}>
              {formatDate(post.publishedDate)}
            </time>
          </span>{" "}
          {post.updatedDate && (
            <span>
              Updated{" "}
              <time dateTime={post.updatedDate}>
                {formatDate(post.updatedDate)}
              </time>
            </span>
          )}{" "}
          <span className="flex items-center gap-1">
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span>{post.readingTime} min read</span>
          </span>
        </div>

        <h1 className="text-4xl font-bold tracking-tight">{post.title}</h1>
        <p className="text-muted-foreground mt-4 text-lg">{post.description}</p>

        {post.tags && post.tags.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {post.tags.map((tag) => (
              <Link key={tag} href={`/blog/tags/${encodeURIComponent(tag.toLowerCase())}`}>
                <Badge
                  variant="secondary"
                  className="hover:text-foreground cursor-pointer transition-colors"
                >
                  {capitalizeTag(tag)}
                </Badge>
              </Link>
            ))}
          </div>
        )}
      </header>

      <article data-pagefind-meta="type:blog">
        <MDXContent code={post.body} />
      </article>

      <GetInTouch />

      {relatedPosts.length > 0 && (
        <div className="border-border mt-16 border-t pt-12">
          <RelatedPosts posts={relatedPosts} />
        </div>
      )}
    </Section>
  );
}
