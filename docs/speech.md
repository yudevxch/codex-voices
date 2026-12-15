# Pronunciation, stress, WordNet and historical dictionaries

This guide covers the [speech data directory](../plugins/voices/speech/). The [manifest](../plugins/voices/speech/index.json) lists source URLs, SHA-256 digests of the input files, per-source counts and per-language output statistics. Existing installations can use the bundled data offline.

## What a match means

| Records in this build | Count | Interpretation |
| --- | ---: | --- |
| IPA headwords by variety | 4,178,081 | One spelling with one or more candidate transcriptions in that source |
| CMUdict headwords | 126,052 | US English pronunciations in ARPABET |
| Homophone links | 965,625 | One spelling and the alternatives sharing one exact pronunciation in one source |
| Russian forms | 574,491 | Spelling, available stress information, lemma and source translations |
| Princeton WordNet | 206,978 | An English word or phrase associated with a sense |
| Open Multilingual Wordnet | 1,545,804 | A word or phrase linked to a Princeton sense |
| Historical dictionaries | 21,826 | Extracted entries from seven volumes |

The total is 7,618,857 records across 34 language codes. Multiple senses, pronunciations, regions and sources can share a spelling. The sum of per-language normalized key counts is 4,708,533. Neither figure measures distinct concepts, speakers or examples of slang.

Pronunciation entries describe possible readings. An exact shared transcription makes two spellings candidates for a hearing or transcription error. A homophone list cannot establish which word someone meant. Stress in a word also differs from emphasis in a sentence. This data contains no recordings, automatic speech recognizer or acoustic emotion labels. Check surrounding words before choosing an interpretation.

## Pronunciations and lexical stress

The build reads 17 text files from [ipa-dict at revision 972cd67](https://github.com/open-dict-data/ipa-dict/tree/972cd67dd5f96bc5660e28070cde26e3928abcd7). The [project credits](https://github.com/open-dict-data/ipa-dict/blob/972cd67dd5f96bc5660e28070cde26e3928abcd7/README.md#credits) identify the contributors below. The [MIT notice](../plugins/voices/speech/licenses/ipa-dict.txt) covers dohliam's work, copyright 2016. Contributed data retains its own terms. The same source attribution follows generated homophone lists.

| Source code | Origin and qualifications |
| --- | --- |
| `ar` | Modern Standard Arabic. Generated with a modified version of Tim Buckwalter's [Arabic Morphological Analyzer](https://catalog.ldc.upenn.edu/LDC2004L02), with input from [lingz/arabic_tools](https://github.com/lingz/arabic_tools). Regional spoken Arabic can differ considerably. |
| `de` | [devio-at/german-ipa-dict](https://github.com/devio-at/german-ipa-dict), from Wiktionary contributors. [CC BY-SA notice](https://github.com/devio-at/german-ipa-dict/blob/main/LICENSE.md). |
| `en_US` | General American. Derived from [cmudict-ipa](https://github.com/lingz/cmudict-ipa) by Lingliang Zhang, copyright 2016, under the [MIT license](https://github.com/lingz/cmudict-ipa/blob/master/LICENSE). Stress processing uses Kyle Gorman's [syllabify](https://github.com/kylebgorman/syllabify). |
| `es_ES`, `es_MX` | Spain and Mexico. Experimental readings generated with Timur Baytukalov's [Spanish pronunciation rules](https://github.com/easypronunciation/spanish-pronunciation-rules-php). |
| `fr_FR`, `fr_QC` | France and Québec. Upstream describes the Québec conversion by [qc-ipa](https://github.com/dohliam/qc-ipa) as highly experimental. Treat it as a demonstration. |
| `ja` | Japanese readings from [EDICT](https://www.edrdg.org/jmdict/edict.html), Electronic Dictionary Research and Development Group. The pinned project credits identify [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). |
| `ko` | Korean Wiktionary contributors via [laviande22/korean-word-ipa-dictionary](https://github.com/laviande22/korean-word-ipa-dictionary), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). |
| `ma` | Malay, including Malaysian and Indonesian material, indexed under `ms`. |
| `nb` | Norwegian Bokmål, with corrections acknowledged to Espen Stranger-Johannessen. |
| `nl` | [Instituut voor de Nederlandse Taal](https://www.ivdnt.org/), [CC BY grant and conversion notes](https://github.com/open-dict-data/ipa-dict/issues/30). Automated conversion, without a complete manual review. |
| `sv` | Swedish via [Folkets lexikon](https://folkets-lexikon.csc.kth.se/folkets/), [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/). |
| `sw` | Swahili from the pinned ipa-dict release. |
| `vi_C`, `vi_N`, `vi_S` | Central, northern and southern Vietnamese. TasseDeCafe generated the pronunciations using [vPhon](https://github.com/kirbyj/vPhon) and [Ho Ngoc Duc's word list](https://www.informatik.uni-leipzig.de/~duc/software/misc/wordlist.html). |

The separate `cmu` entries come from [CMUdict revision 7479086](https://github.com/cmusphinx/cmudict/tree/74790861f652b15e4ac49015a90074ad62a27690), copyright 1993–2015 Carnegie Mellon University. See its [redistribution notice](../plugins/voices/speech/licenses/cmudict.txt). The builder removes alternate-entry numbers and comments. It groups pronunciations per spelling, then indexes matches separately for each source and variety. ARPABET symbols and their stress digits stay distinct from IPA.

Russian forms come from [Badestrand's OpenRussian backup at 50e210c](https://github.com/Badestrand/russian-dictionary/tree/50e210c4803237779cb562bc1abcea529066031c), credited to [OpenRussian](https://en.openrussian.org/), its team and users, and Wiktionary contributors. The backup may lag the live database. These adapted records use [CC BY-SA 4.0](../plugins/voices/speech/licenses/openrussian.txt). The builder selects Russian lemmas and inflections, changes stress apostrophes to combining acute accents, uses the unaccented form for lookup and keeps English and German translation fields. A form without an accent may lack a stress annotation. No Tatoeba sentences are imported.

## Word senses

[Princeton WordNet 3.0](https://wordnet.princeton.edu/license-and-commercial-use) supplies English definitions and synonym groups. Copyright 2006 by Princeton University. All rights reserved. Keep its [notice and disclaimer](../plugins/voices/speech/licenses/princeton.txt) with the data, including English material attached to multilingual records.

The multilingual layer uses [Open Multilingual Wordnet v1](https://omwn.org/omw1.html), distributed in NLTK's `omw-1.4` archive. See Francis Bond and Ryan Foster, [Linking and Extending an Open Multilingual Wordnet](https://aclanthology.org/P13-1133/), ACL 2013, and [the OMW project](https://github.com/omwn/omw-data). The archive contains the individual projects' bibliographies under `omw-1.4/<directory>/citation.bib` where supplied.

The importer links lemma rows by synset identifier, drops missing links, converts underscores to spaces, and retains the first available local definition and an English gloss without trailing example sentences. A link suggests one possible sense. Translation quality and coverage vary. The following directories and notices identify the original projects. The linked local files contain their source headers and terms. Several tables share a single directory notice.

| OMW codes | Project and short citation | Notice |
| --- | --- | --- |
| arb | Arabic WordNet, Abouenour et al. 2013 and Black et al. 2006 | [CC BY-SA 3.0](../plugins/voices/speech/licenses/omw-arb.txt) |
| bul | BulTreeBank Wordnet, Simov and Osenova 2010 | [CC BY 3.0](../plugins/voices/speech/licenses/omw-bul.txt) |
| cmn | Chinese Open Wordnet, Wang and Bond 2013 | [COW](../plugins/voices/speech/licenses/omw-cow.txt) |
| dan | DanNet, Pedersen et al. 2009 | [DanNet](../plugins/voices/speech/licenses/omw-dan.txt) |
| ell | Greek Wordnet, Open Knowledge Greece | [Apache 2.0](../plugins/voices/speech/licenses/omw-ell.txt) |
| fin | FinnWordNet, Lindén and Carlson 2010 | [CC BY 3.0](../plugins/voices/speech/licenses/omw-fin.txt) |
| heb | Hebrew Wordnet, Ordan and Wintner 2007 | [Hebrew Wordnet](../plugins/voices/speech/licenses/omw-heb.txt) |
| hrv | Croatian Wordnet, Oliver et al. 2015 and Raffaelli et al. 2008. Indexed under `sh` | [CC BY 3.0](../plugins/voices/speech/licenses/omw-hrv.txt) |
| ita | MultiWordNet, Pianta et al. 2002 | [CC BY 3.0](../plugins/voices/speech/licenses/omw-ita.txt) |
| jpn | Japanese Wordnet, Isahara et al. 2008 | [NICT](../plugins/voices/speech/licenses/omw-jpn.txt) |
| cat, eus, glg, spa | Multilingual Central Repository, Gonzalez-Agirre et al. 2012 and Pociello et al. 2011 | [MCR, CC BY 3.0 and WordNet terms](../plugins/voices/speech/licenses/omw-mcr.txt) |
| ind, zsm | Wordnet Bahasa, Noor et al. 2011 | [MIT](../plugins/voices/speech/licenses/omw-msa.txt) |
| nld | Open Dutch WordNet, Postma et al. 2016 | [CC BY-SA 4.0](../plugins/voices/speech/licenses/omw-nld.txt) |
| nob, nno | Norwegian Wordnet, Fjeld and Nygaard 2009 | [Norwegian Wordnet](../plugins/voices/speech/licenses/omw-nor.txt) |
| pol | plWordNet, Piasecki et al. 2009 and the mapping contributors | [plWordNet](../plugins/voices/speech/licenses/omw-pol.txt) |
| por | OpenWN-PT, de Paiva and Rademaker 2012 | [CC BY-SA 3.0 and source credits](../plugins/voices/speech/licenses/omw-por.txt) |
| ron | Romanian Wordnet, Tufiș et al. 2008 | [CC BY-SA](../plugins/voices/speech/licenses/omw-ron.txt) |
| lit, slk | Lithuanian and Slovak WordNets, including Garabík and Pileckytė 2013 for Lithuanian | [CC BY-SA 3.0 option](../plugins/voices/speech/licenses/omw-slk.txt) |
| slv | sloWNet, Fišer et al. 2012 | [CC BY-SA 3.0](../plugins/voices/speech/licenses/omw-slv.txt) |
| swe | WordNet-SALDO, Borin et al. 2013 | [CC BY 3.0](../plugins/voices/speech/licenses/omw-swe.txt) |
| tha | Thai Wordnet, Thoongsup et al. 2009 | [NICT](../plugins/voices/speech/licenses/omw-tha.txt) |

Source-specific attribution, license and share-alike terms continue to apply to the corresponding data and adaptations. The repository's code license does not replace them. Where a source specifies only a license family, this guide leaves the version unspecified.

## Historical slang

The following catalogue links credit Project Gutenberg as the source of the digitized texts. Each catalogue entry identifies its work as public domain in the United States. Other jurisdictions can differ. See the [license and trademark terms](https://www.gutenberg.org/policy/license.html) and [permission guidance](https://www.gutenberg.org/policy/permission.html). This collection extracts dictionary paragraphs, removes formatting marks, and omits the distribution wrappers. It is an independent index.

- Albert Barrère, [Argot and Slang](https://www.gutenberg.org/ebooks/50354), indexed under French with English explanations.
- John Camden Hotten, [The Slang Dictionary](https://www.gutenberg.org/ebooks/42108) and [A Dictionary of Slang, Cant, and Vulgar Words](https://www.gutenberg.org/ebooks/47018).
- John Stephen Farmer and William Ernest Henley, *Slang and Its Analogues Past and Present*, volumes [1](https://www.gutenberg.org/ebooks/78263), [2](https://www.gutenberg.org/ebooks/77292), [3](https://www.gutenberg.org/ebooks/74870) and [4](https://www.gutenberg.org/ebooks/79663) of seven.

The paragraph patterns can miss entries, merge senses or retain cross-references. These works include dated and offensive descriptions. A historical gloss supplies evidence of an older usage, never proof that a modern speaker intended it. Keep the `historical` label visible.

## Rebuild from source

Use Node.js from the repository root. Download into an empty directory such as `../speech-input`. Preserve the original file bytes, including line endings. The builder reads local files only. It needs enough space for the uncompressed inputs, intermediate records and output, plus memory to sort a language at a time.

1. From the pinned ipa-dict tree above, place the 17 listed files from `data/` directly in the input directory, retaining each filename such as `es_MX.txt`. Save its `LICENSE` as `ipa.LICENSE`.
2. From the pinned CMUdict tree, save `cmudict.dict` as `cmu.cmudict.dict` and `LICENSE` as `cmu.LICENSE`. From the pinned OpenRussian tree, copy `nouns.csv`, `verbs.csv`, `adjectives.csv`, `others.csv` and `LICENSE` with their original names. The CSV files are tab-delimited.
3. Extract [WNdb-3.0.tar.gz](https://wordnetcode.princeton.edu/3.0/WNdb-3.0.tar.gz) and [omw-1.4.zip](https://raw.githubusercontent.com/nltk/nltk_data/gh-pages/packages/corpora/omw-1.4.zip) into the same directory. Check for `dict/data.noun` and `omw-1.4/arb/wn-data-arb.tab` directly beneath it. The archive SHA-256 digests for this build are `658b1ba191f5f98c2e9bae3e25c186013158f30ef779f191d2a44e5d25046dc8` and `3b941e664852f3297b6040236626065796a2aaf7d7f9eec8779a3beaa1096c2d` respectively.
4. Save the seven historical volumes as plain UTF-8 text named by catalogue ID, for example `50354.txt`. The cached edition uses the pattern `https://www.gutenberg.org/cache/epub/<id>/pg<id>.txt`. Editions may change. Follow the [download guidance](https://www.gutenberg.org/policy/robot_access.html) for repeated or automated access.
5. Check every input against the 84 digests in the manifest. Run this command from the repository root. A missing file or changed digest stops the check.

```sh
node -e "const fs=require('node:fs'),crypto=require('node:crypto'),m=require('./plugins/voices/speech/index.json');for(const [f,d] of Object.entries(m.hashes)){const h=crypto.createHash('sha256').update(fs.readFileSync('../speech-input/'+f)).digest('hex');if(h!==d)throw Error('Different input '+f)}"
```

6. Choose two new paths for output and scratch. The [builder](../tools/speech-data.mjs) creates both directories. Leave the distributed copy intact while comparing results.

```sh
node --max-old-space-size=6144 tools/speech-data.mjs ../speech-input ../speech-output ../speech-scratch
node -e "const a=require('node:assert/strict'),m=require('./plugins/voices/speech/index.json'),n=require('../speech-output/index.json');a.deepEqual(n.hashes,m.hashes);a.deepEqual(n.counts,m.counts);a.deepEqual(n.languages,m.languages)"
```

The [packer](../tools/pack.mjs) sorts normalized keys, keeps equal keys in the same gzip block and writes a per-language offset table. The output hash is over compressed blocks in order. A compression-library change may affect it even with identical counts. Review any differences before updating the packaged layer.
