# Filter the list by type

## Goal

A user can see only the books, only the movies, only the series or only the games in their own media list, without scanning the whole list.

## Behaviour

Done when:

- A user can ask for their own list filtered by one type with `GET /media?type=<type>`, where `<type>` is `book`, `movie`, `series` or `game`.
- A request that names no type keeps the current list, all types together.
- A request with an unknown type, an empty `type`, a type in another case (such as `Book`), or `type` given more than once answers `400`, with the field `type` in `errors`.
- The filtered list holds only the user's own items of that type.
- The item and page counts in the response count only the filtered items.
- The type filter combines with the status filter, the rating order and the pages, in any combination. Pages follow the filtered list.

## Edge cases

- A filter that matches nothing, such as `?type=game` for a user with no games, answers `200` with an empty list, `totalItems: 0` and `totalPages: 0`.
- An item whose type changes through `PATCH` appears under its new type on the next request.

## Out of scope

- More than one type in a single request.
- Filtering by any other field, such as searching by title or filtering by rating.
- Counts of items per type.
- Any change to the types themselves: adding or renaming a type.

## Open questions

1. ~~How does a request ask for the filter, and how many types at once?~~ Decided: `?type=book`, one type per request.
2. ~~What does an invalid `type` get?~~ Decided: `400` for an unknown value, an empty value, another case and a repeated parameter.
3. ~~What does a filter that matches nothing get?~~ Decided: `200` with an empty list.
