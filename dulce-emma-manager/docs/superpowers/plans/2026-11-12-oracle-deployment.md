# Oracle Always Free Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Prepare a separate production deployment for Oracle Always Free while preserving the local Windows Compose setup and its data.

**Architecture:** Run the current React/Vite app, NestJS API, and PostgreSQL in Docker Compose on one Linux ARM64 Oracle VM. Caddy serves the SPA and proxies API routes under one HTTPS origin; NestJS remains continuously active so its current `America/Santiago` reminder scheduler works.

**Tech Stack:** Docker Compose, multi-stage Node.js images, Caddy, React/Vite, NestJS, Prisma, PostgreSQL 17.

**Spec:** `docs/superpowers/specs/2026-11-12-oracle-hosting-design.md`

## Global Constraints

- Keep `docker-compose.yml` and local `.env` behavior unchanged.
- Do not copy, migrate, or delete local database data; the Oracle database starts empty.
- Do not include `.env`, passwords, session secrets, or VAPID private keys in images, archives, or version control.
- Keep PostgreSQL and NestJS ports private; publish only HTTP/HTTPS from Caddy and restrict SSH at the VM firewall.
- Do not change Vercel, site content, domain registration, or DNS as part of code preparation.
- Build for Linux ARM64 as well as the local Windows workflow.
- Do not create Oracle accounts or provision cloud resources in this implementation.
- Do not add or run tests; verify by builds and configuration/schema checks only.

## Review Focus

- Secrets must remain external to source packages and Docker build contexts: inspect ignore rules and the generated deployment archive instructions.
- Local and Oracle Compose configurations must remain independent: validate production Compose without modifying local services or volumes.
- The API must continue to use the existing scheduler and task delivery deduplication: inspect the production environment and command configuration.
- Reverse proxy routing must send `/auth`, `/tasks`, and `/reminders` requests to NestJS while serving SPA routes/assets from the web image.
- A missing domain or production secret must fail clearly or be documented as a pre-start requirement; do not silently deploy insecure defaults.

---

### Task 1: Add isolated production containers and reverse proxy

**Files:**
- Create: `docker/api.Dockerfile`
- Create: `docker/web.Dockerfile`
- Create: `docker/Caddyfile`
- Create: `docker-compose.oracle.yml`
- Create: `.dockerignore`
- Modify: `apps/api/package.json` only if needed to define the production start command.

**Interfaces:**
- The API container reads `DATABASE_URL`, `API_PORT`, `WEB_ORIGIN`, `SESSION_SECRET`, and the VAPID environment variables already used by the application.
- The web container is built with same-origin `VITE_API_URL` so browser requests use the public hostname and existing cookie behavior.
- Caddy handles `/auth/*`, `/tasks*`, and `/reminders/*` by proxying to the internal API service; all other paths use SPA file serving and fallback to `index.html`.
- `docker-compose.oracle.yml` has separate `api`, `web`, and `db` services and a uniquely named persistent database volume; it does not replace or extend the local Compose file.

- [ ] Create multi-stage API and web Dockerfiles with the repository root as build context; ensure the Node image and Prisma engine support Linux ARM64.
- [ ] Add `.dockerignore` entries for `.env*`, `node_modules`, `dist`, Git metadata, and local-only files while allowing required `.env.example` files only if the build needs them (it should not need secrets or local env files).
- [ ] Configure the API image to run `prisma migrate deploy` before starting the compiled NestJS server, and to stop on migration failure.
- [ ] Configure the web image to serve Vite's production output with Caddy, proxy the API paths to `api:3000`, and use an environment-provided hostname for automatic HTTPS.
- [ ] Add an Oracle Compose file with PostgreSQL health checks, a persistent volume, internal-only API/database ports, environment-variable placeholders, and Caddy ports 80/443 (including UDP 443 if enabled).
- [ ] Validate the Oracle Compose file with `docker compose -f docker-compose.oracle.yml config`; confirm the existing local Compose file is unchanged.
- [ ] Build both images for `linux/arm64` using Docker Buildx; confirm both builds complete without requiring `.env` secrets.

### Task 2: Document safe first deployment and account setup

**Files:**
- Create: `docs/deploy-oracle-windows.md`
- Modify: `README.md`
- Modify: `docs/RESUMEN-PROYECTO.md`

**Interfaces:**
- Instructions use `docker-compose.oracle.yml` and production-only environment variables from Task 1.
- Instructions never run `npm run auth:setup` against the local `.env`; account setup is executed against the Oracle API/database container only.
- The new cloud app uses a fresh empty database; both accounts are created there and each device must enable push notifications again over HTTPS.

- [ ] Write Windows 11 steps for producing a source archive without secrets or `node_modules`, and transferring it to the VM over SSH/SFTP; do not require GitHub or upload anything automatically.
- [ ] Document manual Oracle account creation, choosing a home region, creating a supported Always Free ARM VM, creating SSH access, and limiting firewall exposure to SSH/80/443.
- [ ] Document the still-required hostname and DNS step as a separate manual action; use a dedicated manager subdomain and leave the existing Vercel site/DNS untouched until the user explicitly authorizes the DNS change.
- [ ] Document production environment variables, generation of new session/VAPID/DB secrets, and keeping the environment file off the archive, image, and source control.
- [ ] Document deployment commands, health checks, fresh cloud account setup, first login, and re-enabling push notifications on each device.
- [ ] Document PostgreSQL backup and restore commands for the named Compose volume, plus a reminder to copy backups off the VM.
- [ ] Update README and project summary to distinguish local Windows operation from Oracle cloud operation and state that no data migration or publishing has happened.
- [ ] Review commands and paths against the repository; do not create accounts, VM resources, DNS records, or public deployment.

## Verification

- `docker compose -f docker-compose.oracle.yml config` succeeds with documented placeholder variables.
- `docker buildx build --platform linux/arm64 --load -f docker/api.Dockerfile -t dulce-emma-api:oracle .` succeeds.
- `docker buildx build --platform linux/arm64 --load -f docker/web.Dockerfile -t dulce-emma-web:oracle .` succeeds.
- Prisma schema/migration state validates using the existing local dependencies, without connecting to or modifying the user's production database.
- Review final diff to confirm local Compose, local environment files, and user data are untouched.

## Execution Notes

- The inspected project folder does not contain a Git repository, so do not create commits or claim a clean working tree.
- The follow-on execution is inline in this session; no subagents are available under the current collaboration rules.
- Domain choice, DNS changes, account/card verification, cloud provisioning, and actual public deployment remain user-controlled steps after code preparation.
