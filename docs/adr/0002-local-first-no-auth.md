# 0002 — Local first, no authentication, hosting decided later

- Status: accepted
- Date: 2026-10-06

## Context

Two hosting options are being compared with decision-makers: Cloudflare (Workers + D1 + Access)
or the company AWS account (S3 + CloudFront + Lambda + DynamoDB, Entra ID). Real authentication
depends on that choice.

## Decision

Ship a local version first, runnable with Docker, **without authentication**:

- the page asks "Qui es-tu ?" and sends the chosen member id in `X-Member-Id`;
- the server resolves identity through an `IdentityResolver` (`devIdentity`), so a real resolver
  (Cloudflare Access JWT or Entra ID token) replaces one function, not the routes;
- the Docker port is bound to `127.0.0.1` only.

The game logic lives in the pure `domain` package and storage sits behind the `EventStore`
interface, so the hosting choice only adds an adapter.

## Consequences

- Anyone with access to the machine can act as anyone. Acceptable locally, never for a shared
  deployment.
- Before any shared deployment: a real `IdentityResolver`, a stable identity key (Entra `oid`
  or equivalent, not the email), and the backup plan of the chosen host.
