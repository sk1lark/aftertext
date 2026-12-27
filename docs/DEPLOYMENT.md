# Deployment guide

The source integrates the public pages and backend in one Fetch-compatible Worker. Production deployment requires infrastructure and secrets, not just a static upload.

## 1. Build

Use Node.js 22.13 or newer.

```sh
npm test
npm run build
```

The build emits `dist/server/index.js` and copies the SQL migrations to `dist/drizzle/`.

## 2. Database

Provision a durable database separately. The Worker expects a server-side binding named `DB`, implementing the Cloudflare D1 interface used here:

- `prepare(sql).bind(...values).run()`
- `prepare(sql).all()`, returning an object with a `results` array

Apply `drizzle/0000_inquiries.sql` and `drizzle/0001_notification_state.sql` in order to a fresh database. Run each migration once, using your host's normal migration mechanism. Production data and its backups are not part of the source release. Never store database credentials or submission exports in the repository.

## 3. Notification endpoint

Configure server-side settings in your chosen host; `.env.example` documents the names only.

| Setting | Purpose |
| --- | --- |
| `STUDIO_PUBLIC_ORIGIN` | Final canonical HTTPS origin, without path, query or fragment |
| `STUDIO_OWNER_EMAIL` | Private verified email of the authorised inbox owner |
| `INQUIRY_NOTIFICATION_ENDPOINT` | Private Formspree POST endpoint (in `https://formspree.io/f/…` form) |
| `STUDIO_SIGN_IN_PATH` | Optional relative, same-origin sign-in route implemented by the host's authentication adapter |

After the database insertion succeeds, the Worker calls the configured Formspree endpoint, and records whether its response accepted the notification. Acceptance does not prove the recipient's mail server placed the email in their inbox. Check end-to-end delivery at the chosen destination in production.

Notifications contain only service category, reference prefix, submission time and a link to the authenticated inbox. If notifications fail or configuration is absent, the submission remains stored; the visitor is not asked to create another potentially duplicate record.

## 4. Authentication and owner inbox

The exported default Worker is deliberately **fail closed**: its public entry point does not attempt platform-specific authentication and does not grant access to the private inbox.

A deployment adapter should verify the actual identity (session, issuer, signature, expiry, audience and verified email as applicable), then call:

```js
import { handle } from './dist/server/index.js';

// This identity must be constructed by trusted server code after authentication.
const identity = { subject: verifiedStableSubject, email: verifiedEmail, emailVerified: true };
return handle(request, env, identity);
```

Use `null` for unauthenticated requests. The handler checks both the trusted, verified identity and the configured owner email. Do not construct this object from client-controlled headers, form data or unsigned cookies. Authentication belongs at the trusted server boundary. If using a proxy, prevent direct origin access and validate assertions on the server.

A configured relative sign-in link may direct unauthenticated inbox requests to your adapter's same-origin sign-in flow; otherwise the inbox returns an access restriction. Never cache authenticated inbox responses.

## 5. Deployment checklist

- Use HTTPS and the correct canonical origin.
- Bind persistent storage, apply the SQL migrations and configure private secrets.
- Route all page, asset, inquiry and protected-inbox requests to the handler.
- Verify anonymous and non-owner access to the private inbox is denied, including requests with forged identity headers.
- Submit clearly labelled synthetic examples through all three forms, verify the stored records and notification status, and confirm actual receipt in the intended inbox.
- Configure suitable platform-level rate limiting and monitoring; keep the private relay endpoint private.
- Verify keyboard navigation, mobile layouts, reduced motion and the paired-outcome case study.
- Verify the deployed public source and pages contain no private email addresses or secrets.

Cloudflare Workers can supply the D1 interface directly; other platforms need an equivalent host adapter. For Vercel, do not point a static deployment at the Worker bundle. Integrate a server entry point, persistent storage adapter and authentication first. This repository does not deploy to any host automatically.
