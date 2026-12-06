---
name: claude-wrapped
description: Use when the user wants a Claude Wrapped - a Spotify-Wrapped-style year review of their own Claude Code use - "claude wrapped", "my year with Claude", "wrapped for my claude usage", "maak mijn claude wrapped", "year in review of my prompts", "spotify wrapped but for claude". Also when they want to rebuild, re-theme, re-check or re-open a Wrapped that this skill made. Not for a usage or cost dashboard, or a Wrapped of a different person's data.
argument-hint: [year]
---

# Claude Wrapped

This skill makes a local 9:16 tap-through story of one person's year with Claude Code, in the style of Spotify Wrapped. It uses only the data on this Mac. The person picks one of ten looks.

`$SKILL` is the folder of this file. Resolve it once, for example `SKILL=~/.claude/skills/claude-wrapped`. Run every script with `node "$SKILL/scripts/<name>.mjs" --ws "$WS"`.

## Rules

- Keep all data on this Mac. Make no web request with a name, an email, a path or prompt text. The scripts make no network call. The only download is the one-time Playwright install in step 1.
- A script counts. You read. Never let a model count.
- Read only samples. Never open `data/prompts/*.jsonl` whole. Never open a transcript file: they can be gigabytes.
- Never write data into the skill folder. All data goes into the workspace.
- A quote is exact. Keep the typos and the language. Never translate it.
- Never show prompt text or a private term to anyone but the person. In a log or a report, give counts.
- When a step asks the person and they do not answer, make the conservative choice and say so.

## The run

### 1. Ask, then make the workspace

Ask two questions in one message:

1. Which year? (Default: this year.)
2. Where are your git repos? (Default: `~/Developer`. Give more than one root if needed. "None" skips git.)

Then run:

```sh
node "$SKILL/scripts/init.mjs" --year <year> --git-root <root> [--git-root <root2>] --ws ~/claude-wrapped-<year>
```

If init prints `playwright absent`, run the install line that it prints. It downloads Playwright and Chromium once.

### 2. Collect

```sh
node "$SKILL/scripts/collect.mjs" --ws "$WS"
```

It streams `history.jsonl`, the transcripts, `stats-cache.json`, the git repos under the roots, and the Helmsman files if they exist. A missing source prints `absent`. That is not an error. Tell the person which sources were absent and what that removes from the story. The transcripts often cover only the last weeks: Claude Code deletes old ones (`cleanupPeriodDays`).

### 3. The privacy list: the person checks it

```sh
node "$SKILL/scripts/privacy.mjs" --ws "$WS"
```

It writes `$WS/data/private-terms.txt`: the person's git name and email, other git authors, project folder names, and email addresses in their prompts. Show the file to the person. Ask them to remove a term that may show, and to add a term that must never show (a surname, a client, a school, a street). Do not continue until they answer. With no answer, keep the list as it is.

`privacy.mjs` never overwrites a list that exists. Use `--force` to build it again from the data.

### 4. Quotes: you read samples and pick

```sh
node "$SKILL/scripts/samples.mjs" --ws "$WS"
```

Read `references/quotes.md` first. Then read the files in `$WS/samples/`. Pick the quotes into `$WS/data/quotes-picked.json`. Then check them:

```sh
node "$SKILL/scripts/quotes.mjs" --ws "$WS"
```

Repeat until it exits 0. A slot with no pick drops its slide. That is allowed.

### 5. Pick a look

```sh
node "$SKILL/scripts/picker.mjs" --ws "$WS" --open
```

It shoots the person's own cover and two of their own slides in all ten looks, headless, and opens `$WS/sheet/contact-sheet.png`. Ask the person to pick one look. With no answer, keep `voice`, the default. Record the pick:

```sh
node "$SKILL/scripts/picker.mjs" --ws "$WS" --pick <look>
```

### 6. Build, check, serve

```sh
node "$SKILL/scripts/build.mjs" --ws "$WS"
node "$SKILL/scripts/verify-facts.mjs" --ws "$WS"
node "$SKILL/scripts/verify-privacy.mjs" --ws "$WS"
node "$SKILL/scripts/serve.mjs" --ws "$WS" --open
```

- `build` prints one `drop` line for each slide whose facts are missing. Report them. A drop is not an error.
- `verify-facts` fails on a number without a fact, a shown value that differs from its fact, or a quote that is not exact.
- `verify-privacy` fails on a private term, an email, a phone number, a key, a street or a home path in any slide, on the share card, or in the built page.
- If `verify-privacy` fails on a quote, remove that pick or change it, then run steps 4 and 6 again. Remove a term from the list only when the person says that it may show.
- Run `serve.mjs` in the background. It serves on 127.0.0.1 only.

Tell the person the one command that opens the story again:

```sh
node ~/.claude/skills/claude-wrapped/scripts/serve.mjs --ws ~/claude-wrapped-<year> --open
```

Another look later: `picker.mjs --pick <look>`, then the four commands of step 6. A look also opens with `?theme=<look>` in the URL.

## The slides

| Slide | Needs | Drops when |
|---|---|---|
| cover | prompt history | no prompt in the year |
| dayone | the `first` quote | no `first` pick |
| title | the `title` quote | no `title` pick |
| climb, days, clock | prompt history | no prompt in the year |
| chapters | 3 to 8 `chapter` quotes | fewer than 3 picks |
| goal | a built-in slash command | no built-in command in the year |
| guess, fleet | the Helmsman cell ledger | no Helmsman app on this Mac |
| words | a prompt typed twice or more, word for word | no repeated prompt |
| better | "better" in 5 prompts or more | fewer |
| manners | "please" in 1 prompt or more | none |
| models | transcripts | no transcript of the year |
| tokens | the Helmsman daybook or the transcripts | neither |
| commits | git commits by the person | no git root, or no commit |
| ending | the `ending` quote | no `ending` pick |
| share | prompt history | no prompt in the year |

The phrase counts match English words only. A quote stays in any language.

## When not to use

- A cost or usage dashboard: this skill tells a story; it is not a report.
- Another person's data: the skill reads only the Claude folders and git identity of this Mac's user.
- A new look or a new slide: that is work on the files in `story/`, not a run of this skill.

## Files

- `scripts/`: one script per step, plus `lib.mjs` (shared helpers), `phrases.mjs` and `derive.mjs` (collect and quotes run them).
- `scripts/scan-folder.mjs`: checks a folder for terms of a list and for home paths; prints counts only.
- `story/`: the story source: `engine.js`, `slides/`, `themes/` (the ten looks), `fonts/` (each with its license), `audio/` (sound is off at start).
- `references/quotes.md`: the quote slots and rules.
- `demo/`: a made-up heavy user (`make-facts.py` writes it). Every fact names "sample data, made up for the demo" as its source. It shows the story to a person before they collect their own data: `node "$SKILL/scripts/build.mjs" --ws "$SKILL/demo"`, then `serve.mjs --ws "$SKILL/demo" --open`.
- The skill ships no shots. Every picture of a person's story comes from their own data, in their workspace.
