# Claude Wrapped

**Your year with Claude Code, wrapped.** A Spotify-Wrapped-style story, made from your own prompts, on your own Mac.

<p align="center">
  <img src="assets/demo.webp" width="320" alt="Claude Wrapped demo: a tap-through story of a year with Claude Code">
</p>

<p align="center"><sub>The demo uses a made-up heavy user. Your story uses your real numbers and your own words.</sub></p>

## What you get

A 9:16 tap-through story of up to 18 pages, built from your own data:

- **Day one.** The first prompt that you typed this year, and the minute that you typed it.
- **Your year as a book**, with one of your own prompts as the title.
- **Your chapters**: one prompt for each part of the year, in your own words, typos included.
- **The numbers**: prompts per month, active days and your longest streak, your most-typed prompt, your peak hour, the tokens that Claude wrote for you, and your commits with Claude as co-author.
- **Your top model**, inside a booster pack that you tap open.
- **A share card** at 1080x1920 with your Claude type (for example *The Night Marathoner*). It holds no prompt text.
- **Ten looks.** Claude shows your own cover in each look, and you pick one.
- **A receipt on every page.** It gives the source, the period and the method of each number.

## Your data stays on your Mac

- The scripts make no network call. The only download is Playwright, once, for the look picker and the checks.
- Scripts count. Claude reads only small samples, to pick the quotes.
- Before anything renders, you check a list of private terms: names, emails, project folders. You can add any term that must never show.
- Two checks run on every build:
  - `verify-facts` fails on a number without a source, or a quote that is not an exact part of your prompts.
  - `verify-privacy` fails on a private term, an email, a key or a home path on any page or on the share card.

## Install

```sh
git clone https://github.com/TBSKR/claude-wrapped ~/.claude/skills/claude-wrapped
```

Then ask Claude Code:

```
make my claude wrapped
```

Claude asks two questions: the year, and the folder of your git repos. Then it does the steps with you:

1. collect
2. your privacy list
3. the quotes
4. your look
5. build and check

At the end, the story opens on `http://127.0.0.1:4848`.

**Requirements:** Claude Code, Node 18 or newer, and git for the commit page. Tested on macOS.

## See the demo first

The `demo/` folder holds a made-up heavy user: 96,412 prompts, every day of the year, a night person. Every fact in it says that it is sample data.

```sh
cd ~/.claude/skills/claude-wrapped
node scripts/build.mjs --ws demo
node scripts/serve.mjs --ws demo --open
```

## Limits

- **Old transcripts.** Claude Code deletes old transcripts (the setting `cleanupPeriodDays`), so the model page covers only the weeks that are still on disk. The page names that period.
- **English only.** The word counts (please, thanks, better, fix) match English words. Quotes stay in any language.
- **Pages that drop out.** A page drops out when its data is missing, for example with no git repos.
- **Helmsman pages.** Two pages (sessions at once, agent fleet) need data from the Helmsman app.

## Credits

- **Fonts:** Mona Sans, Archivo, Figtree, Roboto Flex, Saira, Unbounded, Martian Mono, Departure Mono and Shadows Into Light Two. Each comes under its own open font license, in `story/fonts/`.
- **Music and sound effects:** made with ElevenLabs. The sound is off at the start.

Unofficial. Not made by, or affiliated with, Anthropic or Spotify.

## License

MIT, for the code. See [LICENSE](LICENSE).
