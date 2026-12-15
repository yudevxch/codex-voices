# Data notices

The code and original documentation use the MIT license. Voices contributors release the original explanations, regional notes, tone markers and test phrases under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Informal and offensive language is included for interpretation. Labels are hypotheses. No source endorses this plugin.

## Dictionaries and editions

Credit the contributors to each linked Wiktionary article. Voices adapts selected text and IPA from the language editions below under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The license also applies to the adapted dictionary packs. The individual article URL is included with lookup results. Its history gives the list of authors. For any raw record the URL is `https://<edition>.wiktionary.org/wiki/<word>` with spaces replaced by underscores and the title URL-encoded. The edition defaults to `en` in the base pack. Retain the source link, attribution, license and modification notice when sharing adapted results.

The base pack uses the 2026-10-01 English Wiktionary dump extracted on 2026-10-30 by [Kaikki.org](https://kaikki.org/dictionary/rawdata.html) with [Wiktextract](https://github.com/tatuylonen/wiktextract). The companion pack uses the available extracts from zh, cs, nl, fr, de, el, id, it, ja, ko, ku, ms, pl, pt, ru, simple, es, th, tr and vi. Each snapshot is identified by its SHA-256 digest in [dictionaries/index.json](dictionaries/index.json) or [editions/index.json](editions/index.json). Edition dates vary.

Voices selected 64 language codes, projected headword, part of speech, sense glosses, tags and IPA, normalized keys for lookup, and sorted and compressed the results. It omitted quotation, example, audio, image, translation-table and inflection-table fields. Base records can include no-gloss senses. Redirect-only pages are omitted. Additional editions supply gloss-bearing senses for their own language, selected usage labels across languages and extra definitions for languages without their own bundled edition. Simple English supplements English. The lookup can return overlaps and incompatible analyses. See [Wiktionary terms](https://en.wiktionary.org/wiki/Wiktionary:Copyrights) and [Wikimedia attribution and reuse](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use#7._Licensing_of_Content).

Extraction reference: Tatu Ylonen, [Wiktextract. Wiktionary as Machine-Readable Structured Data](https://aclanthology.org/2022.lrec-1.140/), LREC 2022.

## Language varieties

[PanLex Language Vocabulary](https://huggingface.co/datasets/lbourdois/panlex), January 2024 snapshot distributed by lbourdois, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). See the [PanLex source catalog](https://panlex.org/source-list/) and [variety codes](varieties/index.json). We grouped selected ISO 639-3 codes for lookup and retained the original variety code and name. The collection includes transliterations, names, specialized lists and spelling standards as well as regional forms. A row is evidence of a spelling in this dataset. It provides no definition or judgment of speaker origin.

## Historical books

The book packs contain parsed text from the following works listed as public domain in the United States. The links document provenance. We removed electronic edition front and back matter, split entries heuristically, adjusted whitespace and some typography and indexed by headword. These extracts omit material, sometimes merge adjacent entries and may contain errors, historical prejudices and offensive language. Check local copyright rules when redistributing outside the US. See [the archive’s reuse notes](https://www.gutenberg.org/policy/permission.html).

| Record | Work | Lookup direction |
| --- | --- | --- |
| webster | [Webster’s Unabridged Dictionary](https://www.gutenberg.org/ebooks/29765) | English |
| grose | [Francis Grose, 1811 Dictionary of the Vulgar Tongue](https://www.gutenberg.org/ebooks/5402) | historical English slang |
| calderon | [Sofronio G. Calderón, Diccionario Ingles-Español-Tagalog](https://www.gutenberg.org/ebooks/20738) | English into Spanish and Tagalog |
| stromer | [Theodor Stromer, Neues Spanisch-Deutsches Wörterbuch](https://www.gutenberg.org/ebooks/58782) | Spanish into German |
| heath-fr, heath-en | [Heath’s French and English Dictionary](https://www.gutenberg.org/ebooks/74672) | French and English, both directions |

Private dictionaries remain subject to their own terms. They are excluded from this distribution.

## Speech dictionaries in version 0.2

The new pronunciation, stress, concept and historical data has separate terms. See [source credits and modifications](speech/SOURCES.md) and the original [license notices](speech/licenses/). The third-party components referenced in the optional setup are separate downloads. [whisper.cpp](https://github.com/ggml-org/whisper.cpp) and [Whisper](https://github.com/openai/whisper) carry their own MIT licenses.
