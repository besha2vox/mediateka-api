# API documentation

## Goal

Anyone with a browser can read what every endpoint of the API accepts and returns, and try it out, without reading the code. The description lives in `docs/openapi.yaml` (OpenAPI) and is shown as a Swagger UI page. It stays true to the code: when an endpoint changes, its description changes in the same commit.

## Behaviour

Done when:

- `GET /docs` shows the Swagger UI page, and `GET /docs/openapi.yaml` returns the description. Both answer without logging in, in every environment, production included.
- The page loads fully on a machine with no internet access.
- The description covers the 9 existing endpoints: `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `GET /media`, `POST /media`, `GET /media/{id}`, `PATCH /media/{id}`, `DELETE /media/{id}`.
- "Try it out" sends requests to the same server that serves the page.
- The example body of `POST /auth/login` is prefilled with the demo user (`demo@example.com` / `password123`), the same in every environment. Running it logs the browser in: the following `/media` and `/auth/me` requests from the page run as that user, with nothing pasted by hand. `POST /auth/logout` from the page ends that session.
- Every endpoint lists each status code it actually returns, each with its body shape and an example:
  - `400` as `{ message, errors: { <field>: [<message>, ...] } }`, for schema errors and business-rule violations alike;
  - `401` for `/media/*` and `/auth/me` without a valid session, and for a wrong email or password on login;
  - `404` `{ message: "Media item not found" }`, stated to cover another user's item too;
  - the status registration returns for an email that is already registered.
- Endpoint and field descriptions state the current behaviour as it is, with no "unconfirmed" markers:
  - `rating` is an integer from 1 to 5, allowed only on `completed` items;
  - the server sets `completedAt` when an item becomes `completed`, keeps it while it stays `completed`, and clears it together with `rating` when it leaves `completed`; clients cannot set it;
  - `PATCH` needs at least one field, and unknown fields are rejected;
  - the title is trimmed and is 1 to 100 characters; the default status is `planned`;
  - the list is paginated (`page` from 1, `perPage` 1 to 100, default 20), sorted by newest `createdAt` then newest `id`, and filterable by `status`;
  - the email is unique and lowercased; the password is at least 8 characters;
  - a session lasts 7 days from login and is not extended by use.
- These descriptions follow the code, not PRD open question 1. If the customer's answer changes any of this behaviour (`completedAt`, clearing a rating, the 7-day session, pagination limits), the change that implements it updates `docs/openapi.yaml` in the same commit, by the `CLAUDE.md` rule.
- `npm test` fails when the set of routes (method and path) in the app differs from the set in `docs/openapi.yaml`.
- `CLAUDE.md` holds the rule that a change to an endpoint updates `docs/openapi.yaml` in the same commit.
- `README.md` has one line pointing to `http://localhost:3000/docs`.

## Edge cases

- On a database without the seed, the prefilled demo login answers the usual `401`. The description says in one sentence that the demo login works only on a seeded database.
- A new endpoint with no description, or a description of an endpoint that no longer exists, fails `npm test`.
- A change inside an endpoint (fields, rules, status codes) passes `npm test`; only the `CLAUDE.md` rule keeps the description in step.
- `500` is not listed on any endpoint.
- `/docs` serves only the page, the description and the Swagger UI files the page loads. The rest of the `swagger-ui-dist` package (`package.json`, source maps, `oauth2-redirect.html`) answers `404`.

## Out of scope

- Sorting by rating and filtering by type: each is described when its own `ROADMAP.md` task is built.
- Any change to API behaviour. Oddities found while describing the API are recorded separately, and the description states what the code does.
- Any language other than English.
- API versioning.
- Generating the description from code: it is written by hand.

## Open questions

1. ~~Are `/docs` and `/docs/openapi.yaml` themselves listed in the description, and does the route check count them?~~ Decided: neither.
2. ~~Is the response to an unknown route (`404 { message: "Route not found" }`) described anywhere?~~ Decided: no.
3. ~~In production the session cookie is `Secure`. Is production served only over HTTPS?~~ Decided: yes, production is HTTPS only. The description says in one sentence that logging in from the page works only over HTTPS in production.
