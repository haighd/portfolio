// Velite content is imported on first use
let veliteContent: typeof import("#site/content") | null = null;

async function getVeliteContent() {
  if (!veliteContent) {
    veliteContent = await import("#site/content");
  }
  return veliteContent;
}

export type Project = {
  title: string;
  description: string;
  slug: string;
  featured: boolean;
  order: number;
  techStack?: string[];
  github?: string | null;
  private?: boolean;
  liveUrl?: string | null;
  liveNote?: string | null;
  image?: string | null;
  challenge?: string | null;
  approach?: string | null;
  impact?: string | null;
  learnings?: string | null;
  body: string;
};

export type Experience = {
  company: string;
  role: string;
  startDate: string;
  endDate?: string;
  location?: string | null;
  order: number;
  body: string;
};

export type Now = {
  title: string;
  lastUpdated: string;
  body: string;
};

export type About = {
  title: string;
  description: string;
  currentRole: string;
  currentCompany: string;
  location: string;
  focusAreas: string[];
  body: string;
};

export type BlogPost = {
  title: string;
  description: string;
  slug: string;
  publishedDate: string;
  updatedDate?: string;
  tags: string[];
  featured: boolean;
  readingTime?: number | string | null;
  body: string;
};

export type Uses = {
  title: string;
  body: string;
};

// Helper to sort by published date descending
const sortByPublishedDateDesc = (a: BlogPost, b: BlogPost) =>
  new Date(b.publishedDate).getTime() - new Date(a.publishedDate).getTime();

// ============================================================================
// Projects
// ============================================================================

export async function getProjects(): Promise<Project[]> {
  const velite = await getVeliteContent();
  return velite.projects.sort((a, b) => a.order - b.order) as Project[];
}

export async function getFeaturedProjects(): Promise<Project[]> {
  const velite = await getVeliteContent();
  return velite.projects
    .filter((p) => p.featured)
    .sort((a, b) => a.order - b.order) as Project[];
}

export async function getProjectBySlug(
  slug: string
): Promise<Project | undefined> {
  const velite = await getVeliteContent();
  return velite.projects.find((p) => p.slug === slug) as Project | undefined;
}

export async function getAllProjectTechStack(): Promise<string[]> {
  const velite = await getVeliteContent();
  const tech = new Set<string>();
  velite.projects.forEach((p) => p.techStack?.forEach((t) => tech.add(t)));
  return Array.from(tech).sort();
}

// ============================================================================
// Experiences
// ============================================================================

export async function getExperiences(): Promise<Experience[]> {
  const velite = await getVeliteContent();
  return velite.experiences.sort((a, b) => a.order - b.order) as Experience[];
}

// ============================================================================
// Now Content
// ============================================================================

export async function getNowContent(): Promise<Now | undefined> {
  const velite = await getVeliteContent();
  return velite.now[0] as Now | undefined;
}

// ============================================================================
// About Content
// ============================================================================

export async function getAboutContent(): Promise<About | undefined> {
  const velite = await getVeliteContent();
  return velite.about as About | undefined;
}

// ============================================================================
// Uses Content
// ============================================================================

export async function getUsesContent(): Promise<Uses | undefined> {
  const velite = await getVeliteContent();
  return velite.uses as Uses | undefined;
}

// ============================================================================
// Blog Posts
// ============================================================================

export async function getBlogPosts(): Promise<BlogPost[]> {
  const velite = await getVeliteContent();
  return (velite.blog as BlogPost[]).sort(sortByPublishedDateDesc);
}

export async function getFeaturedBlogPosts(): Promise<BlogPost[]> {
  const velite = await getVeliteContent();
  return (velite.blog.filter((post) => post.featured) as BlogPost[]).sort(
    sortByPublishedDateDesc
  );
}

export async function getBlogPostBySlug(
  slug: string
): Promise<BlogPost | undefined> {
  const velite = await getVeliteContent();
  return velite.blog.find((post) => post.slug === slug) as
    | BlogPost
    | undefined;
}

export async function getAllBlogTags(): Promise<string[]> {
  const velite = await getVeliteContent();
  const tags = new Set<string>();
  velite.blog.forEach((post) =>
    post.tags?.forEach((tag) => tags.add(tag.toLowerCase()))
  );
  return Array.from(tags).sort();
}

export async function getPostsByTag(tag: string): Promise<BlogPost[]> {
  const velite = await getVeliteContent();
  const lowercasedTag = tag.toLowerCase();
  return (velite.blog as BlogPost[])
    .filter((post) => post.tags?.some((t) => t.toLowerCase() === lowercasedTag))
    .sort(sortByPublishedDateDesc);
}

export async function getRelatedPosts(
  currentSlug: string,
  limit = 3
): Promise<BlogPost[]> {
  const velite = await getVeliteContent();
  const blog = velite.blog as BlogPost[];
  const currentPost = blog.find((post) => post.slug === currentSlug);
  if (!currentPost) return [];

  // Ignore capital letters, as the tag pages do
  const tagSet = (post: BlogPost) =>
    new Set(post.tags?.map((tag) => tag.toLowerCase()));
  const currentTags = tagSet(currentPost);
  if (currentTags.size === 0) {
    // No tags, return most recent posts excluding current
    return blog
      .filter((post) => post.slug !== currentSlug)
      .sort(sortByPublishedDateDesc)
      .slice(0, limit);
  }

  // Score posts by number of shared tags
  const scored = blog
    .filter((post) => post.slug !== currentSlug)
    .map((post) => {
      const sharedTags = [...tagSet(post)].filter((tag) =>
        currentTags.has(tag)
      ).length;
      return { post, score: sharedTags };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => {
      // Primary: more shared tags first
      if (b.score !== a.score) return b.score - a.score;
      // Secondary: more recent first
      return (
        new Date(b.post.publishedDate).getTime() -
        new Date(a.post.publishedDate).getTime()
      );
    });

  const related = scored.slice(0, limit).map(({ post }) => post);

  // If not enough related posts, fill with recent posts
  if (related.length < limit) {
    const relatedSlugs = new Set(related.map((p) => p.slug));
    const filler = blog
      .filter((p) => p.slug !== currentSlug && !relatedSlugs.has(p.slug))
      .sort(sortByPublishedDateDesc)
      .slice(0, limit - related.length);
    related.push(...filler);
  }

  return related;
}
