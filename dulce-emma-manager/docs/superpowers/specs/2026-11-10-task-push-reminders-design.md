# Dulce Emma Tasks: Secure Push Reminder Design

## Goal
Give both household users reliable daily summaries and task-deadline alerts on installed desktop and mobile web apps, including when they are away from home.

## Confirmed behavior
- Both users receive the complete list of pending tasks in the daily summary at 08:00 America/Santiago.
- At 12:00 and 17:00 America/Santiago on a task's due date, notify only its assigned user if it remains incomplete.
- Overdue tasks stay in each daily summary, with no repeated intraday alerts after their due date.
- Completed tasks are omitted from summaries and receive no due-date alerts.
- Tasks without due dates appear in summaries, never in due-date alerts.
- Preserve manual task entry and current task fields.

## Architecture
- Make the existing React/Vite app installable as a PWA. A service worker receives Web Push while the app is closed.
- Add two private accounts to the NestJS API. Keep task lists shared; map each account to the existing YOU/WIFE assignee enum.
- Store each device's push subscription and notification delivery keys in PostgreSQL. Use VAPID keys held only in server environment variables.
- Use a persistent, idempotent scheduler in NestJS. Store delivery records so restart/retry does not send the same alert twice.
- Use password hashes and HttpOnly session cookies; no public registration. Provide a private first-run setup for the two users.
- Require HTTPS, an always-on API, and a reachable database in production. Localhost remains available for development. Do not publish the app or change DNS/domain in this implementation.

## User experience
- Each user signs into the same shared task board, enables notifications separately on each device, and receives the full pending-task summary. The push notice gives a count and a short task preview; opening it shows the full list.
- If a device denies notifications or loses its subscription, show an in-app status and a way to enable them again.

## Constraints and limits
- Work only in dulce-emma-manager; do not alter the public bakery site.
- Never commit credentials, VAPID private keys, passwords, or production URLs with secrets.
- Alerts cannot be sent while the backend or its network connection is offline; production hosting must keep it available.
- No cloud provider, billing plan, production deployment, DNS edit, or local-to-cloud task migration is part of this change.
