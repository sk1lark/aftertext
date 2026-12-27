# Security and privacy

## Reporting

If you identify a potential confidentiality or security issue, contact the project owner privately through the studio's public Contact page. Do not include client data, personal information, credentials or an exploitable payload in a public issue. If possible, include a minimal reproduction using synthetic data.

## Boundaries

- No production inquiry records or private configuration belong in the repository.
- The repository's tests use a memory-only database and stub notification provider.
- The public request handler validates lengths, input fields, links, service selections and same-origin browser requests, with a honeypot for basic abuse prevention.
- The private inbox requires a verified owner identity supplied by the deployment adapter. User-controlled identity headers are insufficient; the default handler denies access.
- Email notification dispatch happens only after the inquiry is stored and contains limited metadata.
- The deployment operator should configure rate limits, monitoring, durable backups and access controls appropriate to the volume and sensitivity of submissions.
