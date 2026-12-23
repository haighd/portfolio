# Portfolio site

Dan Haight's personal portfolio, live at [danalytics.info](https://danalytics.info). It's built with Next.js 16, React 19, and Tailwind CSS v4.

## Get started

You need [Bun](https://bun.sh).

```bash
bun install
bun run dev
```

Then open [http://localhost:3000](http://localhost:3000). No database or environment variables are needed: by default, the site serves the MDX files in `src/content/`.

## Commands

| Command | What it does |
|-|-|
| `bun run dev` | Starts the development server |
| `bun run build` | Builds the content, the site, and the search index |
| `bun run start` | Serves the production build |
| `bun run typecheck` | Checks types |
| `bun run lint` | Runs ESLint |
| `bun run format` | Formats files with Prettier |

Search works only after `bun run build` creates the Pagefind index.

## Content

Content lives in `src/content/` as MDX files that Velite compiles. To serve content from PostgreSQL instead, set `DATABASE_CONTENT_ENABLED=true` and a database URL. See `.env.example` for the variables.

## Deployment

Merging a pull request to `main` deploys the site to Railway.

For the project structure and conventions, see [AGENTS.md](AGENTS.md).
