# Picking the quotes (step 4)

The story shows a few of the person's own prompts, word for word. The Claude session picks them. A script checks them.

## Rules

- Read only the sample files in `<ws>/samples/`. Never open `data/prompts/*.jsonl` whole, and never open a transcript.
- A quote is an exact part of one sample line, after the `YYYY-MM-DD HH:MM | ` prefix. Copy it letter for letter: keep the typos, the case, the slang and the language. Never translate. Never fix a word.
- A quote never holds the ` ⏎ ` mark or ` [cut]`. Pick a part of one line.
- Leave out a line with a name of another person, an email address, a client, a secret, a street, or a thing the person would not show a friend.
- The `ts` is the minute at the start of the sample line, exactly as written there.
- `word` is optional: one word of the quote for the pen to mark. Pick the word that carries the line.

## Slots

| slot | how many | longest | what it is for |
|---|---|---|---|
| `first` | 1 | 160 chars | The first typed prompt of the year, from `firsts.txt`. Use the first line that reads well, or a part of it. |
| `dayone2` | 0 or 1 | 90 chars, 12 words | A short line from the same day as `first`, set big. Skip it when that day holds nothing strong. |
| `title` | 1 | 70 chars, 14 words | The title of the book: a line that names the year. |
| `chapter` | 3 to 8 | 180 chars | One page per month, in time order. Pick the turns of the year: a start, a verdict, a win, a joke. |
| `ending` | 0 or 1 | 120 chars | The last slide types it out. Best: the prompt that asked for this Wrapped (`wrapped.txt`). Else a strong line from `lasts.txt`. |
| `extra` | 0 to 6 | 120 chars | More lines for the stream on the cover. |

A slot with no pick drops its slide at build. That is not an error.

## The file

Write `<ws>/data/quotes-picked.json`:

```json
[
  { "slot": "first", "ts": "2026-01-02 09:14", "quote": "the exact words" },
  { "slot": "title", "ts": "2026-03-08 21:40", "quote": "the exact words" },
  { "slot": "chapter", "ts": "2026-02-11 10:02", "quote": "the exact words", "word": "words" }
]
```

The values above are placeholders, not data. Then run `quotes.mjs`. It prints slots, times and reasons, never the text. A `FAIL` line names the pick by its number: fix the quote or remove the pick, then run it again until it exits 0.
