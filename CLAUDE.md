# mediateka-api

REST API for a personal media list. Each feature folder (`src/auth`, `src/media`) holds `*.router.ts` → `*.controller.ts` → `*.service.ts` (Prisma directly, no repository layer), plus `*.schema.ts` and `*.test.ts`.

## Checks

Run after every change. All four passed on a clean checkout:

- `npm run typecheck`
- `npm run lint`
- `npm run format:check` (also covers Markdown; `npm run format` fixes it)
- `npm test` (rebuilds the gitignored `test.db`; the other three are read-only)

## Reuse before writing

Helpers:

- `validate({ body, query, params })` (`src/middleware/validate.ts`) is the only way to parse input. The parsed body replaces `req.body`. Parsed query and params go to `res.locals.query` and `res.locals.params`, and `req.query` / `req.params` stay raw. Type them with `Response<unknown, { query: ... }>` (see `src/media/media.controller.ts`).
- `authenticate` and `getAuthUser(res)` (`src/middleware/authenticate.ts`) give a route its user. Cookie handling goes through `readSessionToken`, `setSessionCookie` and `clearSessionCookie` in the same file.
- `hashToken` (`src/helpers/hash-token.ts`): SHA-256 of a session token. The database stores only this hash.
- `applyCompletionRule(current, changes, now)` (`src/media/completion-rule.ts`) derives `status`, `rating` and `completedAt`. Every write to a media item goes through it.
- `mediaSelect` / `MediaItem` (`src/media/media.service.ts`) is the response projection. Select media items with it.
- `createError(status, message)` from `http-errors` for 4xx. `errorHandler` (`src/middleware/error-handler.ts`) turns it into `{ message }`.
- `env` (`src/config/env.ts`) for config, `logger` (`src/logger.ts`) for logs.

Schemas (Zod 4):

- `src/auth/auth.schema.ts`: `registerSchema`, `loginSchema` (email is lowercased).
- `src/media/media.schema.ts`: `mediaTypeSchema` and `mediaStatusSchema` (built from the Prisma enums), `ratingSchema`, `createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema`, `mediaIdParamsSchema`. Build new fields from these pieces. Body schemas use `z.strictObject`.

## Traps

- **Ownership is a 404.** Every media query filters by `userId` in the `where` (`findFirst`, `deleteMany`, `update` with `{ id, userId }`). Another user's item answers 404 "Media item not found", never 403.
- **Business-rule violations are thrown as `ZodError`**, with `path` set to the field (see `completion-rule.ts`). That makes them reach the client as 400 `{ message, errors: { field: [...] } }`, the same shape as schema errors.
- **Never return `userId` or `passwordHash`.** Media responses use `mediaSelect`. Auth responses return only `{ id, email }`.
- **Imports use the `.ts` extension**, and generated Prisma code comes from `generated/prisma/*.ts` (gitignored, created by `prisma generate`). Node runs TypeScript by type stripping (`erasableSyntaxOnly`), so `enum`, `namespace` and constructor parameter properties are unavailable. Use `as const` objects or Zod enums instead.
- **Express 5 forwards async throws.** `throw createError(...)` in a handler; `next(err)` and try/catch wrappers are unnecessary.
- **The test database is rebuilt on every run.** `npm test` deletes `test.db` and runs `prisma migrate deploy` (`vitest.global-setup.ts`). Test files run one after another (`fileParallelism: false`).
- **`npm run db:reset` wipes `dev.db`** and reseeds it. Run it only when the user asks.
- **Login against an unknown email** still runs bcrypt against `DUMMY_PASSWORD_HASH` (`src/auth/auth.service.ts`), so response time does not reveal which emails exist. Keep this when touching login.

## Docs

- `docs/openapi.yaml`: the hand-written OpenAPI description, served with Swagger UI at `/docs`. **A change to an endpoint (route, fields, rules, status codes) updates `docs/openapi.yaml` in the same commit.** `npm test` (`src/docs.test.ts`) checks only that the set of routes matches; everything inside an endpoint is kept in step by this rule alone. A new router is mounted through `apiRouters` in `src/app.ts`, so that test sees it.

- `PRD.md`: what the product does, for whom, and its business rules, including the open questions. Read it before changing behaviour: the completion rule, ratings, list filters, sessions or validation limits.
- `ROADMAP.md`: planned tasks in priority order. Read it when choosing what to work on next or when a change touches a planned task.
- `specs/`: one spec per feature (goal, done-when behaviour, edge cases, out of scope, open questions). Read the feature's spec before building or changing that feature.
