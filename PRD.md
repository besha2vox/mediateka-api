# mediateka-api: product requirements

## Product

An HTTP API where a person keeps a private list of the books, movies, series and games they plan to consume, are consuming, or have finished. It is for individual users who manage only their own list. There is no frontend yet: clients are `curl` or any HTTP client.

## Features

- **Account:** register, log in, log out, see the current user.
- **Media list:** create, view, edit and delete the user's own items. Each item has a title, a type (`book`, `movie`, `series`, `game`) and a status (`planned`, `in_progress`, `completed`).
- **Browsing:** list the user's own items.

The customer states there are no other features.

## Business rules

Stated by the customer:

- A rating is an integer from 1 to 5.
- Only `completed` items have a rating.

The customer states there are no other business rules.

## Current implementation (not confirmed by the customer)

The code does more than the rules above. These are implementation choices, not product requirements; the customer has neither asked for nor rejected them. See the open question below before relying on any of them.

- The server sets `completedAt` when an item becomes `completed`, keeps it while the item stays `completed`, and clears it when the item leaves `completed`. Clients cannot set it.
- A rating is optional on `completed` items. It cannot be cleared on its own; it is cleared only when the item leaves `completed`.
- An edit must change at least one field. Unknown fields are rejected.
- The title is trimmed and is 1 to 100 characters long. The default status is `planned`.
- Another user's item answers 404.
- The list is paginated (`page` from 1, `perPage` 1 to 100, default 20), sorted by newest `createdAt` and then newest `id`, and can be filtered by status and by type (one type per request). It can instead be ordered by rating (`sort=rating`, `order` `desc` by default or `asc`), with unrated items last and ties by smallest `id`.
- The email is unique and lowercased. The password is at least 8 characters. A wrong password and an unknown email give the same 401.
- A session lasts 7 days from login and is not extended by use. Each login creates a new session. Logout ends only the current session.

## Open questions

1. **Implementation choices above:** the customer said there are no rules beyond the rating. Should each behaviour in "Current implementation" stay as it is, or may it change freely? In particular: the automatic `completedAt`, being unable to clear a rating without changing the status, the 7-day session, and the pagination limits.
