# Contributing to Voices

Report the language, region, short example, intended reading and a contrasting context where that reading fails. Use invented or consented examples. Keep names, private messages and voice recordings out of issues and commits.

- For conversation profiles, add UTF-8 TSV rows to `plugins/voices/data`. Use a pipe between variants. Keep the gloss and contextual note in the relevant language. Split senses when tone, register or region changes the reading.
- For regional words, use `plugins/voices/regions`. Provide a period, documented region, original paraphrase and a stable source URL per entry. Check at least one contemporary usage for historical words still in use.
- For a tone change, include a real contrast in tests. Pair a correction with praise, a neutral quote, a negation or a use where the same expletive signals delight. Document any missing dialect review.
- Keep unlicensed dictionaries and generated personal indexes out of Git. [Rebuilding](docs/build.md) and [licensing](plugins/voices/NOTICE.md) are documented separately.
- Run `node --test`, `node tools/verify.mjs` and `node tools/coverage.mjs` before submitting. Include the coverage diff. Original code is MIT. Original linguistic contributions are CC BY-SA 4.0.
