# Daily Brief and Push Alerts Implementation Plan

> **For agentic workers:** Use native execution in this session; complete each task and its verification before the next.
>
> **Goal:** Both users receive a full daily pending-task brief at 08:00, plus assignee-only alerts at 12:00 and 17:00 on the due date while the task remains open.
>
> **Architecture:** Add account/session protection and device subscriptions to the existing NestJS API; use PostgreSQL delivery records to make push alerts idempotent. Installable React/Vite PWA receives Web Push through a service worker. Production remains un-deployed and requires HTTPS plus an always-on API.
>
> **Tech Stack:** Existing React, Vite, TypeScript, NestJS, Prisma, PostgreSQL, Docker; add a scheduler and Web Push implementation only.
>
> **Spec:** docs/superpowers/specs/2026-11-10-task-push-reminders-design.md
>
> ## Global Constraints
>
> - All schedule times use America/Santiago.
> - The daily brief goes to both users and includes every pending task.
> - Noon and 17:00 alerts go only to the assignee and only on the due date while still pending.
> - No intraday repeat alerts after the due date; overdue tasks stay in the daily brief.
> - Protect APIs with separate user accounts; no public registration.
> - Keep VAPID private keys and passwords out of source control.
> - Do not change the parent public bakery site, publish, or edit DNS.
>
> ## Review Focus
>
> - Due-date/time-zone boundaries: test delivery only on the intended local calendar date.
> - Tasks completed between noon and 17:00: test the later alert is suppressed.
> - Backend restart/retry at a delivery minute: test each scheduled notification is sent once.
> - Invalid/expired device subscription: test it is removed without stopping other deliveries.
> - Missing permission/VAPID/environment values: test API reports a clear status instead of a false success.
>
> ---
>
> ### Task 1: Scheduling rules and delivery records
>
> **Files:**
> - Modify: apps/api/prisma/schema.prisma
> - Create: apps/api/src/modules/reminders/reminder-rules.ts
> - Create: apps/api/src/modules/reminders/reminder-rules.spec.ts
>
> - [ ] Add NotificationDelivery with a unique key over notification type, user, local schedule date, and optional task id; include creation status and timestamps.
> - [ ] Add tests named dailyBriefIncludesAllOpenTasksForBothUsers, dueAlertTargetsOnlyAssigneeOnDueDate, completedTaskIsNeverSent, overdueTaskAppearsOnlyInDailyBrief, and repeatedDeliveryKeyIsIgnored.
> - [ ] Add pure rule functions that accept the current time and tasks and return the exact due deliveries using America/Santiago.
> - [ ] Run focused API tests and Prisma schema validation.
>
> ### Task 2: Private two-user login
>
> **Files:**
> - Create: apps/api/src/modules/auth/*
> - Modify: apps/api/src/modules/app.module.ts
> - Modify: apps/api/src/main.ts
> - Modify: apps/api/package.json
>
> - [ ] Add tests for valid login, wrong password, unknown user, logout, and unauthenticated task access.
> - [ ] Implement scrypt password hashes, HttpOnly SameSite=Lax session cookie, logout, and authenticated user lookup.
> - [ ] Add a first-run terminal setup command for two usernames/passwords; reject public registration and do not overwrite existing accounts.
> - [ ] Protect task and notification endpoints; keep task assignment values YOU/WIFE.
> - [ ] Run auth tests and API build.
>
> ### Task 3: Device subscriptions and Web Push delivery
>
> **Files:**
> - Modify: apps/api/prisma/schema.prisma
> - Create: apps/api/src/modules/reminders/push-subscription.entity.ts
> - Create: apps/api/src/modules/reminders/reminders.service.ts
> - Create: apps/api/src/modules/reminders/reminders.controller.ts
> - Modify: apps/api/src/modules/app.module.ts
> - Modify: apps/api/package.json
>
> - [ ] Add PushSubscription rows scoped to the authenticated user; test create, list-status, unsubscribe, and subscription ownership.
> - [ ] Add a server-only VAPID configuration and endpoint to return only the public key.
> - [ ] Send push using each user's registered devices; remove expired subscriptions; continue if one endpoint fails.
> - [ ] Claim each NotificationDelivery key before sending to prevent duplicate alerts after restart.
> - [ ] Run focused service/controller tests and API build.
>
> ### Task 4: Daily brief and due-date scheduler
>
> **Files:**
> - Create: apps/api/src/modules/reminders/reminder-scheduler.ts
> - Modify: apps/api/src/modules/reminders/reminders.service.ts
> - Modify: apps/api/src/modules/app.module.ts
>
> - [ ] Add scheduler tests for 08:00 daily brief to both users, 12:00 and 17:00 assignee alerts, and completed-task suppression.
> - [ ] Run scheduler every minute in the configured timezone, using persisted delivery keys and a bounded catch-up window.
> - [ ] Include the count and a short preview in the push payload; opening notification navigates to the task board.
> - [ ] Verify two subscribed users receive the correct distinct deliveries in a local integration check.
>
> ### Task 5: Installable PWA and notification controls
>
> **Files:**
> - Modify: apps/web/index.html
> - Modify: apps/web/vite.config.ts
> - Create: apps/web/public/manifest.webmanifest
> - Create: apps/web/public/sw.js
> - Create: apps/web/src/notifications.ts
> - Create: apps/web/src/login-page.tsx
> - Modify: apps/web/src/tasks-page.tsx
> - Modify: apps/web/src/main.tsx
>
> - [ ] Add tests for permission denied, successful subscription, unsubscribe/re-enable, and preview/open behavior.
> - [ ] Add manifest, service worker, notification permission controls, login/logout UI, and authenticated API requests.
> - [ ] Show notification setup status per device and a clear retry action after permission or subscription failure.
> - [ ] Build the Vite app and verify service worker registration under localhost.
>
> ### Task 6: Local setup and production readiness notes
>
> **Files:**
> - Modify: .env.example
> - Modify: README.md
> - Modify: docker-compose.yml only if health checks need adjustment
>
> - [ ] Document safe local secret generation/setup, migration, two-user setup, and enabling notifications.
> - [ ] Document that production needs HTTPS, a persistent API, reachable PostgreSQL, and server-only VAPID/session secrets; do not name a paid host or deploy.
> - [ ] Run Prisma generation, API tests/build, web tests/build, and Docker Compose config validation.
> - [ ] Confirm no parent-site files or credentials changed.
