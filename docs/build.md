# Build and extend the dictionaries

Use Node.js 22 or later. No npm dependencies are needed. Run from the repository root. Download only data you have the right to process. Use new output and scratch directories outside the checkout. The tools refuse an existing destination. The source URLs change over time. Compare input SHA-256 values with each committed index before comparing record counts. Different Node and zlib versions can produce different compressed bytes.

## Inputs

- Save the [English edition](https://kaikki.org/dictionary/raw-wiktextract-data.jsonl.gz) as `../raw/en.jsonl.gz`. The snapshot uses about 3.1 GB compressed. The builder streams it and never writes an uncompressed full dump.
- For each code under `counts` in [the edition index](../plugins/voices/editions/index.json), save the compressed file from the [raw download page](https://kaikki.org/dictionary/rawdata.html) as `../raw/CODE.gz`. The source pattern is `https://kaikki.org/dictionary/downloads/CODE/CODE-extract.jsonl.gz`.
- Save the UTF-8 transcriptions listed in [the books index](../plugins/voices/books/index.json) as `../raw/ID.txt`. The source pattern is `https://www.gutenberg.org/cache/epub/ID/pgID.txt`.
- Download [PanLex CSV](https://huggingface.co/datasets/lbourdois/panlex/resolve/main/panlex.csv) as `../raw/panlex.csv`. The edition and PanLex filters are described in [the notices](../plugins/voices/NOTICE.md).

```sh
node --max-old-space-size=7000 tools/build.mjs ../raw/en.jsonl.gz ../work-en ../base
node --max-old-space-size=7000 tools/editions.mjs ../raw ../editions ../work-editions
node tools/books.mjs ../raw ../books ../work-books
node --max-old-space-size=7000 tools/varieties.mjs ../raw/panlex.csv ../varieties ../work-varieties
```

The editions tool reads the checked-in base language list. Review any change in scope before replacing packaged data. Install the four outputs into `plugins/voices/{dictionaries,editions,books,varieties}` respectively in a clean checkout. Rebuild coverage and run the validation commands in the README.

## Personal dictionaries

To search other editions without publishing them, create a UTF-8 TSV outside the repository. Include all six columns, one entry per line and no embedded tabs. The penultimate column can contain a date or period. Use a citation or a URL in the last column. Replace unknown metadata with a dash.

```tsv
lang	term	gloss	region	period	source
ru	синенькие	Баклажаны в разговоре о продуктах	Кубань	современное	Личная заметка
```

```sh
node tools/import.mjs ../lexicon.tsv plugins/voices/private-books ../work-personal
node plugins/voices/voices.mjs --lang ru --word синенькие
```

A separate optional adapter reads a [Dal dictionary transcription](https://github.com/stolyarchukav/dal-dictionary/tree/master/daldic-utils/src/main/resources) supplied by the user as `../raw/dal.sql`. It only parses text and never executes SQL. Use it if you have the rights to this version. We have not located explicit redistribution permission for the electronic database. It is absent from the public package. To select this adapter instead of the TSV adapter, use an empty destination path.

```sh
node tools/books.mjs ../raw plugins/voices/private-books ../work-dal --dal-only
```

The optional directory is gitignored. Keep personal files out of archives, commits and shared caches. A marketplace installation copies the plugin into a separate cache. To retain a private index, use the local checkout directly or install it as a local marketplace after adding the index. Reinstalling can replace cached copies.

## Storage

Each language has a JSON index of sorted blocks. An entry holds the first normalized key, part number, byte offset and member size. Parts are concatenated gzip members with newline-delimited JSON arrays, each containing a term, POS or source code, senses, IPA, and optional edition and reference. Sense pairs contain glosses and tags. Standard gzip readers with concatenated member support can stream each full part. A lookup reads only the needed member per pack. All records of a normalized key stay together.

The index uses UTF-16 code unit order. Search applies NFKC, apostrophe normalization, whitespace folding and lowercasing with Turkish and Azerbaijani handling. It preserves accents, spelling differences and the distinction between е and ё. Try another form if appropriate. PanLex keys have empty senses and IPA.
