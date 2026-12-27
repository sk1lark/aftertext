# Aftertext

**Research editorial studio.** Aftertext edits technical reports and evaluates how faithfully AI systems communicate research findings.

This repository contains the complete public website source, its design system and media, the inquiry-processing service, database migrations, and a reproducible local test environment. It does not contain any production submission records or private deployment credentials.

## Contents

- Nine pages: home, practice, evaluations, example, about, contact, join, standards and feedback.
- Interactive editorial demonstration, manuscript magnifier and model-writing evaluation rubric.
- Responsive layouts, local variable fonts, source-attributed microscopy, and reduced-motion support.
- Project inquiries, collaboration expressions of interest and private feedback, stored before notification dispatch.
- A private owner inbox with service-category filters and notification state.
- Fictional worked example, including the paired-outcome author query and the descriptive 12.5 percentage-point difference.

## Run locally

Requires Node.js 22.13 or newer. Node.js 24 is recommended. No JavaScript dependencies need to be installed.

```sh
npm run dev
```

Open <http://127.0.0.1:4173>. The development server builds the website, uses an in-memory SQLite database, and deliberately does not send email or store visitor data permanently. Use `Ctrl+C` to stop it. The private inbox is locked in this development preview.

```sh
npm test          # build + automated verification
npm run build     # standalone Worker bundle and SQL migrations in dist/
```

## Repository structure

| Path | Responsibility |
| --- | --- |
| `web/*.html` | Page templates, navigation, editorial methodology and worked analysis |
| `web/style.css` | Responsive visual system, typography, motion and accessibility |
| `web/site.js` | Front-end interactions and progressive form enhancement |
| `web/assets/` | Current and archived artwork in original WebP/SVG files |
| `web/fonts/` | Self-hosted WOFF2 fonts and their SIL Open Font License notices |
| `worker/runtime.mjs` | HTTP handler, validation, SQL persistence, notification dispatch and owner-only inbox |
| `drizzle/` | Ordered SQLite schema migrations |
| `scripts/build.mjs` | Compiles the page templates and embeds assets into a portable Worker module |
| `scripts/preview.mjs` | Isolated local development server |
| `scripts/verify.mjs` | Node test suite using synthetic fixtures and mocked notifications |
| `docs/` | Hosting prerequisites and third-party attribution |
| `.github/workflows/verify.yml` | Build and regression verification for changes |

## Hosting

This is a backend-enabled application, not a GitHub Pages site. The Worker entry point is `dist/server/index.js`; the public pages, fonts and media are embedded in it. The notification endpoint must be supplied privately on the deployment platform.

The application uses standard Fetch API requests and responses, a D1-compatible SQLite binding, and a trusted server authentication adapter. **Deploying only the source or front-end files will not automatically activate the inquiry forms.** Cloudflare Workers is a natural target for the existing interface. Vercel or another host will need a small server adapter, durable SQL storage and an identity provider. No hosting service has been configured for this exported repository.

Read [Deployment guide](docs/DEPLOYMENT.md) before launching.

## Website content and privacy

The editorial case and model summaries are illustrative, not client engagements or published experimental results. Comments, feedback and inquiries are stored privately and are never published automatically. The notification service receives a category, reference, timestamp and private inbox URL, rather than visitor names, email addresses or submission text.

For the public release, the owner identity and production URL/endpoint are environment configuration rather than published code. The original managed-host login integration is not portable; this export therefore fails closed for the private inbox unless a server adapter supplies a verified identity. No previous repository history, operational records or live deployment metadata are included.

## Rights and attribution

The source is publicly viewable, but no blanket open-source license is granted. Third-party photographs and fonts retain their respective licenses. See [Attributions](docs/ASSET-ATTRIBUTION.md), the three font license files and the credits on the website's About page.

For changes, read [Contributing](CONTRIBUTING.md). For security and privacy considerations, see [Security](SECURITY.md).
