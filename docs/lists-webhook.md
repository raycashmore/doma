# Lists webhook

Trusted callers, such as a personal agent or an automation, add items to the household's shared
Lists with one HTTP request. Items for a list that does not exist go to the Inbox, unless the
caller asks for a new list. Everyone signed in sees the items on web, iOS and Android. The webhook never
returns list data and never touches a personal list.

## Request

```http
POST https://<deployment>.convex.site/api/lists/items
Content-Type: application/json
Authorization: Bearer <LISTS_WEBHOOK_SECRET>
```

```json
{
  "source": "Example Agent",
  "dedupeKey": "weekly-shop-2026-12-15",
  "target": "groceries",
  "items": [{ "text": "Milk" }, { "text": "Bread", "note": "Wholemeal" }]
}
```

| Field        | Rule                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------ |
| `source`     | Required, 1–40 characters. A label the caller chooses.                                     |
| `dedupeKey`  | Required, 1–120 characters, unique within its `source`. A repeat adds nothing.             |
| `target`     | Optional, up to 80 characters: `groceries` (the default), `inbox`, or a shared list name.  |
| `createList` | Optional, `true` or `false` (the default). Creates the `target` list if it does not exist. |
| `items`      | Required, 1–50 items. Optional with `createList`.                                          |
| `items.text` | Required, up to 200 characters. The item's title.                                          |
| `items.note` | Optional, up to 1,000 characters. Shown as the item's notes.                               |

Text is trimmed and stored as plain text. Unknown fields are ignored.

### Where items go

- `groceries`: the shared list the household chose as Groceries. If nobody chose one, the one
  shared list named "Shopping list".
- `inbox`: the shared list the household chose as its default list. If nobody chose one, the one
  shared list named "Inbox".
- Any other name: the shared list with that name, ignoring case. If no shared list has it, or more
  than one does, the items go to the Inbox as above and the response says `fellBackToInbox: true`.
  A personal list with the same name is left alone.

### Creating a list

Set `createList: true` only when the person asks for a new list, or the caller has decided to make
one. "Create a list called Camping checklist and add matches to it" becomes:

```json
{
  "source": "Example Agent",
  "dedupeKey": "camping-checklist-2026-12-15",
  "target": "Camping checklist",
  "createList": true,
  "items": [{ "text": "Matches" }]
}
```

The new list is shared. If one shared list already has that name, the items go there and no second
list is made. If several do, they go to the Inbox. Leave `items` out to create an empty list. Check
`listCreated` in the response before telling anyone a list was made.
`target` must be a list name, not `groceries` or `inbox`.

### Household choices

Each person in Doma chooses their own Groceries and default lists. The webhook uses them only when
they agree. As in the app, a Groceries choice whose list was deleted counts as "Shopping list", and a
default list that was deleted counts as no choice. A choice of a personal list is left out, because
the webhook never writes there. If the choices differ, or nothing fits, the request gets `409` and
adds nothing: name an existing shared list, or set `createList`. `groceries` and `inbox`, in any
case, are keywords, not list names.

New items join the top of the list, in the order sent. Lists that sort items into categories sort them as usual, and
the list widgets refresh. No alert is sent.

## Responses

| Status | Body                                                                                                  | When                                                                                                                                                               |
| ------ | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `201`  | `{"dedupeKey": "…", "status": "created", "added": 2, "listCreated": false, "fellBackToInbox": false}` | The request was accepted. `added` counts the items. `listCreated` says whether a new list was made. `fellBackToInbox` says the name matched no single shared list. |
| `200`  | `{"dedupeKey": "…", "status": "duplicate"}`                                                           | The same `source` and `dedupeKey` was already accepted. Nothing added.                                                                                             |
| `400`  | `{"errors": [{"field": "items[1].text", "message": "…"}]}`                                            | Invalid JSON (`field: "request"`) or an invalid field.                                                                                                             |
| `401`  | empty                                                                                                 | Missing or wrong token.                                                                                                                                            |
| `409`  | `{"errors": [{"field": "target", "message": "…"}]}`                                                   | The target cannot be worked out. Nothing added or recorded.                                                                                                        |
| `413`  | `{"errors": [{"field": "request", "message": "…"}]}`                                                  | Body over 16 KB.                                                                                                                                                   |
| `500`  | `{"error": "Something went wrong"}`                                                                   | Unexpected error. Safe to retry with the same `dedupeKey`.                                                                                                         |

A request is all or nothing: either every item is added, or none is. After a `409`, the same
`dedupeKey` can be sent again with a different `target`. There is no edit or delete call.

## Example

```sh
curl -X POST "https://<deployment>.convex.site/api/lists/items" \
  -H "Authorization: Bearer $LISTS_WEBHOOK_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"source":"Example Agent","dedupeKey":"shop-2026-12-15","items":[{"text":"Milk"}]}'
```

## Setup

The secret lives in the Convex deployment's `LISTS_WEBHOOK_SECRET` and in the caller's own
credential store. Never commit, log or paste it. One secret is shared by all trusted callers, and
`source` is a label each caller chooses. It is separate from the
[notice webhook](notice-webhook.md)'s secret. Without the variable set, every request gets `401`.
