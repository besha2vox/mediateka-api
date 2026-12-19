# Sort the list by rating

## Goal

A user can see their own media list ordered by rating, so the items they rated highest or lowest are found without scanning the whole list.

## Behaviour

Done when:

- A user can ask for their own list ordered by rating with `GET /media?sort=rating`, and chooses the direction with `order`: `desc` for highest first, `asc` for lowest first. A request that names no direction gets highest first.
- A request with an unknown `sort` or `order` value answers `400`.
- A request with `order` but no `sort` answers `400`.
- The list is ordered by rating only when the request asks for it. A request that does not ask keeps the current order, newest first.
- The ordered list holds only the user's own items, the same items the list holds without the ordering.
- Items are ordered by their rating, an integer from 1 to 5.
- Items without a rating come after all rated items, in both directions.
- Items with the same rating are ordered by `id`, smallest first, in both rating directions. Items without a rating are ordered among themselves the same way.
- The rating order combines with the status filter, the type filter and the pages, in any combination. Pages follow the rating order across the whole filtered list, and the item and page counts in the response count only the filtered items.

## Edge cases

- Only `completed` items have a rating, so `planned` and `in_progress` items always lack one and come last.
- A `completed` item may also lack a rating (current implementation, PRD open question 1). It comes last too.
- A user whose items are all unrated gets them all in the "no rating" group, ordered by `id`, smallest first.
- A user with an empty list, or a filter that matches nothing, gets an empty list.

## Out of scope

- Ordering by any field other than rating.
- Building the type filter: its own `ROADMAP.md` task. This feature only combines with it.
- Any change to the rating rules: who may rate, the 1 to 5 range, when a rating is set or cleared.

## Open questions

1. ~~What does the request to order by rating look like?~~ Decided: `?sort=rating&order=desc`.
2. ~~What does a request with `order` but no `sort` get?~~ Decided: `400`.
