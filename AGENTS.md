# Portfolio Site - Agent Instructions

Personal portfolio site built with Next.js 16, React 19, and Tailwind CSS v4.

## Tech Stack

- **Framework**: Next.js 16 (App Router, Turbopack)
- **Runtime**: Bun (use `bun` instead of npm/yarn)
- **Styling**: Tailwind CSS v4
- **Content**: Velite (MDX collections)
- **Search**: Pagefind (static search indexing)
- **Components**: Radix UI primitives, Lucide icons

## Commands

```bash
bun run setup:browser # Download the headless Chromium that the tests use (once, and after a Playwright update)
bun run dev        # Start dev server (Velite + Next.js Turbopack)
bun run build      # Build: Velite → Next.js → Pagefind
bun run typecheck  # TypeScript validation
bun run lint       # ESLint
bun run test       # Tests (needs `bun run setup:browser`)
bun run check:pages # Dead links, printed cards, and link colors in the built site (run build first; needs `bun run setup:browser`)
bun run format     # Prettier
```

## Project Structure

```
src/
├── app/           # Next.js App Router pages
├── components/    # React components (layout/, ui/, search/)
├── content/       # MDX content collections (blog, projects, etc.)
├── data/          # Static data modules (skills)
├── hooks/         # Custom React hooks
└── lib/           # Utilities and content accessors
    ├── content.ts    # Velite content accessors
    └── utils/        # Shared utilities
```

## Content System

Velite compiles the MDX files in `src/content/`. Some pages have hardcoded fallbacks.

Content types: `blog`, `projects`, `experience`, `skills`, `about`, `now`, `uses`

Access via `src/lib/content.ts`.

Content errors fail the build. Unfinished drafts: start the filename with `_` and Velite skips the file.

## Deployment

- **Platform**: Railway (auto-deployed)
- **Trigger**: PR merges to `main` branch

No manual deployment steps required - merging a PR triggers automatic deployment.

## Key Conventions

- **No AI attribution** in code, commits, or files
- **Drafts**: Run every draft through `/remove-ai-writing-signs` before Dan sees it. The skill needs a file, so save chat text to one first.
- **Pagefind meta**: Use `data-pagefind-meta="type:blog|project|page"` on content articles
- **Components**: Prefer composition with Radix primitives
- **Styling**: Tailwind classes, use `cn()` utility for conditional classes
- **Keys and passwords**: Read them from 1Password. Never write one to a `.env` file or ask Dan to, and never print a value or put one in chat, commits, PRs, or logs.

## Verification

After changes:
1. `bun run typecheck` - no TS errors
2. `bun run lint` - no lint errors
3. `bun run test` - tests pass (needs `bun run setup:browser`)
4. `bun run build` - successful build with Pagefind indexing
5. `bun run check:pages` - no dead internal links, and printed cards and link colors are right (needs `bun run setup:browser`)
6. Manual test in browser if UI changes
