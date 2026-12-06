#!/usr/bin/env python3
# A made-up heavy Claude Code user, for the demo and the README. Nothing here comes from a real person.
# Every fact says so in its source. The sums agree: the months and the hours each add up to prompts.total.
# Usage: python3 demo/make-facts.py   (writes demo/data/facts.json, demo/data/prompts/ and demo/config.json)
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = 'sample data, made up for the demo'
YEAR = '2026-01-01..2026-12-06'
facts = []


def add(id, value, how, period=YEAR):
    facts.append({'id': id, 'value': value, 'source': SRC, 'period': period, 'how': how})


# prompts per month: a climb all year; December holds six days
months = [3904, 4620, 6118, 7033, 7860, 8412, 9377, 9105, 10288, 11940, 13566, 4189]
total = sum(months)
for i, n in enumerate(months, 1):
    add(f'month.2026-{i:02d}', n, 'prompts in the month', f'2026-{i:02d}')
add('month.partial', '2026-12', 'the month of the last collect run', '2026-12')
add('month.peak', '2026-11', 'month with most prompts')
add('month.peak.count', max(months), 'prompts in that month', '2026-11')
add('prompts.total', total, 'typed prompts in 2026')

# prompts per hour of the day: a night person, the peak at 01:00
weights = [96, 104, 92, 70, 34, 9, 6, 8, 14, 22, 31, 38, 41, 43, 45, 47, 46, 44, 44, 48, 54, 60, 66, 74]
hours = [round(total * w / sum(weights)) for w in weights]
hours[1] += total - sum(hours)
for h, n in enumerate(hours):
    add(f'hour.{h:02d}', n, f'prompts with a local time in {h:02d}:00-{h:02d}:59, all days')
blocks = {'night': (0, 4), 'morning': (5, 11), 'afternoon': (12, 17), 'evening': (18, 23)}
sums = {k: sum(hours[a:b + 1]) for k, (a, b) in blocks.items()}
top = max(sums, key=sums.get)
add('hour.block.night', sums['night'], 'prompts with a local time in 00:00-04:59, all days')
add('hour.block.morning', sums['morning'], 'prompts with a local time in 05:00-11:59, all days')
add('hour.block.top', top, 'the block of the day with most prompts')
add('hour.block.top.pct', round(100 * sums[top] / total), 'percent of all prompts in that block, rounded')
add('hour.peak', hours.index(max(hours)), 'local hour of day with most prompts')

# days: every day of the year so far
add('history.firstDay', '2026-01-01', 'first local day with a prompt in 2026')
add('history.lastDay', '2026-12-06', 'last local day with a prompt in the data')
add('days.active', 340, 'local calendar days with at least one prompt')
add('days.streak', 340, 'longest run of consecutive active days')
add('prompt.first.local', '2026-01-01 00:02', 'local time of the first typed prompt of 2026', '2026')
add('day1.gapMinutes', 3, 'minutes between the prompt of q.first and the prompt of q.dayone', '2026-01-01')

# the words that this person typed (made up)
prompts = []  # the made-up prompts that the quotes come from, so verify-facts can check them as it checks real ones


def quote(id, text, when, word=None):
    add(id, text, 'a made-up prompt for the demo', when)
    prompts.append({'ts': 0, 'iso': when.replace(' ', 'T') + ':00', 'local': when, 'project': 'sample', 'text': text})
    if word:
        assert word in text, (id, word)
        add(id + '.word', word, 'the word that the pen marks; a part of the quote', when)


quote('q.first', 'happy new year claude. now rewrite the whole backend in rust', '2026-01-01 00:02')
quote('q.dayone2', 'wait it actually compiles?? keep going', '2026-01-01 00:05', 'compiles')
quote('q.title', 'ship it before anyone wakes up', '2026-01-01 00:05')
quote('q.chapter.1', 'make it feel like a real product, not a demo', '2026-01-19 01:12', 'real')
quote('q.chapter.2', 'read the whole repo before you touch anything', '2026-03-08 03:40', 'whole')
quote('q.chapter.3', 'it worked yesterday. what did you change', '2026-05-22 23:55', 'yesterday')
quote('q.chapter.4', 'spin up twenty agents and keep the best one', '2026-07-30 02:18', 'best')
quote('q.chapter.5', 'ultrathink. then build the boring version', '2026-09-14 04:02', 'boring')
quote('q.chapter.6', 'ship it. we fix it in prod', '2026-11-27 01:31', 'prod')
quote('q.ending', 'now make me a wrapped of my whole year. make it insane', '2026-12-06 03:58', 'insane')

# repeated prompts, word for word
for i, (w, n) in enumerate([('continue', 7412), ('go', 5980), ('yes', 4215), ('ship it', 2604), ('fix it', 1190)], 1):
    add(f'top.prompt.{i}', w, 'the typed prompt, trimmed and lowercased, that is repeated word for word')
    add(f'top.prompt.{i}.count', n, f'typed prompts equal to rank {i} after trim and lower case')

# phrases: prompts that hold the word at least once, and the first time
phrases = {
    'please': (11204, '2026-01-01 00:31'), 'thanks': (8731, '2026-01-01 00:49'), 'sorry': (214, '2026-01-04 02:10'),
    'better': (6410, '2026-01-01 01:15'), 'wayBetter': (1388, '2026-01-02 23:41'), 'perfect': (2975, '2026-01-01 02:02'),
    'wrong': (1902, '2026-01-01 01:37'), 'again': (4477, '2026-01-01 00:44'), 'fix': (21036, '2026-01-01 00:20'),
    'commit': (9840, '2026-01-01 00:58'), 'question': (14220, '2026-01-01 00:09'), 'simpler': (1106, '2026-01-03 03:12'),
}
for k, (n, first) in phrases.items():
    add(f'phrase.{k}', n, f'typed prompts that contain "{k}" at least once')
    add(f'phrase.{k}.first', first, 'local time of the first match')

add('slash.top', '/clear', 'the built-in command that starts the most prompts')
add('slash.top.count', 6118, 'prompts that start with /clear')
add('slash.top.first', '2026-01-01 01:47', 'local time of the first prompt that starts with /clear')

# models: the transcripts on disk start Nov 1; the stats cache covers the start of the year
TX = '2026-11-01..2026-12-06'
for i, (m, pct, n) in enumerate([('Opus 5.5', 52, 214380), ('Fable 5.2', 30, 123610), ('Sonnet 5.5', 15, 61880), ('Haiku 5.5', 3, 12130)], 1):
    add(f'tx.model.{i}', m, 'models ranked by assistant messages in the transcripts on disk', TX)
    add(f'tx.model.{i}.messages', n, 'assistant messages of that model', TX)
    add(f'tx.model.{i}.pct', pct, 'percent of all assistant messages, rounded', TX)
add('sc.model.1', 'Opus 4.6', 'the model with the most tokens in the stats cache', '2026-01-01..2026-04-03')
add('sc.model.1.tokens', 388104220, 'tokens of that model', '2026-01-01..2026-04-03')

add('tokens.output', 4271904118, 'output tokens per day, summed')
add('tokens.source', 'your Claude Code transcripts', 'the source with the longest period that counts output tokens')

add('git.commits', 21604, 'commits of 2026 with you as the author')
add('git.commits.claude', 19870, 'of those, commits with a Co-Authored-By: Claude line')
add('git.repos', 318, 'repos with at least one such commit')
add('git.topDay', '2026-10-31', 'day with most commits')
add('git.topDay.commits', 611, 'commits on that day', '2026-10-31')

os.makedirs(os.path.join(HERE, 'data'), exist_ok=True)
with open(os.path.join(HERE, 'data', 'facts.json'), 'w') as fh:
    json.dump(facts, fh, indent=1, ensure_ascii=False)
for name in ('private-terms.txt', 'share-forbidden.txt'):
    with open(os.path.join(HERE, 'data', name), 'w') as fh:
        fh.write('# the demo person is made up: no private terms\n')
os.makedirs(os.path.join(HERE, 'data', 'prompts'), exist_ok=True)
with open(os.path.join(HERE, 'data', 'prompts', '2026-sample.jsonl'), 'w') as fh:
    fh.write(''.join(json.dumps(p, ensure_ascii=False) + '\n' for p in prompts))
with open(os.path.join(HERE, 'config.json'), 'w') as fh:
    json.dump({'year': 2026, 'gitRoots': [], 'theme': 'voice', 'sample': True}, fh, indent=2)
print(f'demo: {len(facts)} facts, {total:,} prompts, top block {top} ({sums[top]:,}), peak hour {hours.index(max(hours)):02d}:00')
