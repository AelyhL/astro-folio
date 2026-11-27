# Astro Folio

A blog theme built with [Astro](https://astro.build).

## Local development

### Environment requirements

> [!WARNING]
> Astro v7 requires Node.js 22.12.0 or newer.

You can choose one of the following runtimes for local development:

- [Bun](https://bun.sh/) (default, `bun.lock` committed)
- [Node.js](https://nodejs.org/) (`pnpm`, `npm`, or `yarn` — remove `bun.lock` if you switch package managers)

### Getting started

1. Clone the repository and edit `src/site.config.ts` to customize site metadata, navigation, social links, pagination, RSS, license card, and footer:

   ```shell
   git clone https://github.com/AelyhL/astro-folio.git
   cd astro-folio
   ```

2. Install dependencies and start the development server:

   ```shell
   bun install
   bun run dev
   ```

   The dev server runs at <http://localhost:4321>. Visit `/docs` in the running site for full built-in documentation.

### Creating content

- Blog posts (`.md` / `.mdx`): `src/content/blog/`
- Moments notes (`.md`): `src/content/moments/`
- Documentation pages (`.md` / `.mdx`): `src/content/docs/`
- Static pages: `src/pages/projects.astro` and `src/pages/about.astro`
- Avatar: replace `src/assets/avatar.png` (auto-detected) or configure `siteConfig.avatar`

### Useful scripts

| Action | Bun | pnpm | npm | yarn |
| :--- | :--- | :--- | :--- | :--- |
| Dev server | `bun run dev` | `pnpm dev` | `npm run dev` | `yarn dev` |
| Type & lint check | `bun run check` | `pnpm check` | `npm run check` | `yarn run check` |
| Unit tests | `bun run test` | `pnpm test` | `npm test` | `yarn test` |
| Production build | `bun run build` | `pnpm build` | `npm run build` | `yarn build` |
| Preview build | `bun run preview` | `pnpm preview` | `npm run preview` | `yarn preview` |
| Clean build artifacts | `bun run clean` | `pnpm clean` | `npm run clean` | `yarn clean` |

> [!NOTE]
> With Bun, always run `bun run build` and `bun run test` rather than `bun build` / `bun test` (which invoke Bun's built-in bundler and test runner).

## Deployment

Run `bun run build` to output the static site and Pagefind search index to `./dist` (or `bun run preview` to preview locally), then deploy `./dist` to any static host.

- Refer to the [Astro Deployment Guide](https://docs.astro.build/en/guides/deploy/) for platform-specific steps.
- Supported environment variables:
  - `SITE_URL` — overrides `siteConfig.siteUrl` for canonical, Open Graph, sitemap, and RSS URLs.
  - `BASE_PATH` — sets Astro's `base` option (defaults to `/`) for subpath deployments such as `https://username.github.io/repo-name/`.
  - `TRAILING_SLASH` — set to `always` for subpath hosts requiring trailing slashes (defaults to `never`).
  - `NODE_VERSION` — set on hosting platforms whose default Node version is below `22.12`.

## Thanks

The UI design and page layout are inspired by [Astro Theme Pure](https://github.com/cworld1/astro-theme-pure).

- [Astro](https://astro.build)
- [Catppuccin](https://catppuccin.com)
- [Tailwind CSS](https://tailwindcss.com)
- [Pagefind](https://pagefind.app)

## License

This project is licensed under the [Apache 2.0 License](./LICENSE).
