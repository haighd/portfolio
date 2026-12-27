# Portfolio site

Dan Haight's personal portfolio, live at [danalytics.info](https://danalytics.info). It's built with Next.js 16, React 19, and Tailwind CSS v4.

## Get started

You need [Bun](https://bun.sh).

```bash
bun install
bun run dev
```

Then open [http://localhost:3000](http://localhost:3000). No environment variables are needed.

## Commands

| Command | What it does |
|-|-|
| `bun run dev` | Starts the development server |
| `bun run build` | Builds the content, the site, and the search index |
| `bun run start` | Serves the production build |
| `bun run typecheck` | Checks types |
| `bun run lint` | Runs ESLint |
| `bun run setup:browser` | Downloads the headless Chromium that the tests use. Run it once, and again after a Playwright update. |
| `bun run test` | Runs the tests (needs `bun run setup:browser`) |
| `bun run check:pages` | Checks the site that `bun run build` made: dead links, printed project cards, and link colors (needs `bun run setup:browser`) |
| `bun run format` | Formats files with Prettier |

Search works only after `bun run build` creates the Pagefind index.

## Content

Content lives in `src/content/` as MDX files that Velite compiles.

A content error fails the build. To keep an unfinished draft off the site, start its filename with `_`, for example `_my-draft.mdx`. In MDX, link to the home page as `https://danalytics.info`, because Velite can't process a link to `/`.

## Deployment

Merging a pull request to `main` deploys the site to Railway.

For the project structure and conventions, see [AGENTS.md](AGENTS.md).
