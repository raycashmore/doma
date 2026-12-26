# Notice webhook

Trusted callers, such as a personal agent or an automation, post notices to the household
noticeboard with one HTTP request. Everyone signed in to the household sees them on web, iOS and Android.
The caller decides when to post. The webhook only writes: it never returns board data.

## Request

```http
POST https://<deployment>.convex.site/api/notices
Content-Type: application/json
Authorization: Bearer <NOTICE_WEBHOOK_SECRET>
```

```json
{
  "source": "Example Agent",
  "dedupeKey": "school-2026-12-10-assembly",
  "title": "Be seated by 11:15 for the assembly",
  "body": "Award at the school hall, Thu 10 Dec, 11:30am.",
  "eventDate": "2026-12-10",
  "expiresAt": "2026-12-11T00:00:00+11:00"
}
```

| Field       | Rule                                                                                                                                            |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `source`    | Required, 1–40 characters. Shown in the app card's detail sheet as "From".                                                                      |
| `dedupeKey` | Required, 1–120 characters, unique within its `source`. Posting the same key again updates that notice.                                         |
| `title`     | Required, up to 80 characters. Lead with the action: "Pay the excursion fee by Friday", not "Excursion".                                        |
| `body`      | Optional, up to 4,000 characters, in the [Markdown subset below](#body-formatting).                                                             |
| `eventDate` | Optional `YYYY-MM-DD`, a real date in the household time zone. The card shows it as a due date until the day passes.                            |
| `expiresAt` | Optional ISO 8601 timestamp with a time zone. Without it, the notice expires at the end of the day after `eventDate`, or 7 days after the post. |

Text fields are trimmed. `source` and `title` are plain text. Unknown fields are ignored.

## Body formatting

The iOS and Android detail sheets render a small Markdown subset in `body`:

| Write                           | Shows                                         |
| ------------------------------- | --------------------------------------------- |
| A blank line                    | A new paragraph. A single line break is kept. |
| `**My pick:**`                  | Bold                                          |
| `*until 2 Jan*`                 | Italic                                        |
| `[Stay A — $216](https://…)`    | A tappable link named "Stay A — $216"         |
| `https://www.example.com/a/1`   | A tappable link named "example.com"           |
| `- Motel ~$190` on its own line | • Motel ~$190                                 |

Only `http` and `https` links are tappable; any other link shows its label as plain text. An image
shows its description, not the picture. Headings, HTML and tables appear literally. Stick to the
table: other inline Markdown may render on iOS but is not supported.

The board card, the web board and push alerts show the body as one line of plain text: link labels
and site names without the addresses, no formatting marks, paragraphs joined with a space.

### Sharing options to choose from

When the household needs to pick one of a few options, write one short paragraph per option: a bold
or linked name with its price, then the catch in one line. Put the recommendation first.

```markdown
**My pick:** [Stay A, Townsville — $216](https://example.com/rooms/1)
Queen plus two singles. Free cancellation until 2 Jan.

[Stay B, Riverton — $252](https://example.com/rooms/2)
Two bedrooms. Strict cancellation: non-refundable after 24 hours.

Fallbacks:

- [Motel, Hilltown — $190](https://example.com/rooms/3)
- [Cabin, Lakeside — $210](https://example.com/rooms/4)
```

Keep the `title` the decision to make, such as "Pick a stay for Sat 9 Jan".

A new notice that has not already expired also alerts the household's registered iOS devices with
its title and body, where [push is set up](deployment.md#ios-notice-alerts-apns). Updates never
alert, even one that brings an expired notice back: use a new `dedupeKey` to alert again.

## Responses

| Status | Body                                                   | When                                                                |
| ------ | ------------------------------------------------------ | ------------------------------------------------------------------- |
| `201`  | `{"id": "…", "dedupeKey": "…", "status": "created"}`   | A new notice.                                                       |
| `200`  | `{"id": "…", "dedupeKey": "…", "status": "updated"}`   | The same `source` and `dedupeKey` already existed; it was replaced. |
| `400`  | `{"errors": [{"field": "eventDate", "message": "…"}]}` | Invalid JSON (`field: "request"`) or an invalid field.              |
| `401`  | empty                                                  | Missing or wrong token.                                             |
| `413`  | `{"errors": [{"field": "request", "message": "…"}]}`   | Body over 32 KB of UTF-8.                                           |
| `429`  | `{"errors": [{"field": "source", "message": "…"}]}`    | The source already has 20 unexpired notices.                        |
| `500`  | `{"error": "Something went wrong"}`                    | Unexpected error. Safe to retry with the same `dedupeKey`.          |

## Updating and retiring

- Repost with the same `source` and `dedupeKey` to change a notice. Fields you leave out are
  cleared, and the expiry is worked out again.
- To withdraw a notice, repost it with an `expiresAt` in the past. There is no delete call.
- When a household member dismisses a notice, it stays dismissed for everyone, even if you repost
  the same key. Use a new `dedupeKey` for a genuinely new notice.

## Example

```sh
curl -X POST "https://<deployment>.convex.site/api/notices" \
  -H "Authorization: Bearer $NOTICE_WEBHOOK_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"source":"Example Agent","dedupeKey":"bins-2026-12-01","title":"Put the bins out tonight"}'
```

## Setup

The secret lives in the Convex deployment's `NOTICE_WEBHOOK_SECRET` and in the caller's own
credential store. Never commit, log or paste it. One secret is shared by all trusted callers, and
`source` is a label each caller chooses. Without the variable set, every request gets `401`.
