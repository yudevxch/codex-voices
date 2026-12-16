# Changes

## Voices 0.6.0

- Ship a single voices@voices-community plugin with the original skills, dictionaries, prompt hook and local dictation panel.
- Add language and project profiles with explicit glossary entries, tone labels, optional writing and prosody baselines, review and deletion.
- Allow opt-in shared text hints through a trusted hook. Resolve exact matches through short-lived references. Keep profile writes in the panel and local observation code.
- Preserve spelling dictionaries and existing offline engines. Remove duplicate manifests, setup and speech modules.
- Verify profile behavior, scope, cancellation and reset. The [validation notes](docs/verification-0.6.md) distinguish host registration, simulated UI and offline speech checks.

## Voices Hybrid 0.5.0

- Added a separate, local-only dictation panel to the marketplace. The existing voices plugin remains at 0.2.1.
- Reuse the local model between phrases, play back a phrase, review word suggestions, and confirm before sending. Optional experimental Parakeet mode uses automatic language detection.
- Added [measured results and limits](hybrid/BENCHMARK.md) for four local configurations. Desktop microphone and real message delivery require manual validation.

## 0.2.1

- Declared the prompt hook explicitly in the OpenAI manifest. Verified discovery through the Codex app server. Review and trust remain in the user's control.

## 0.2.0

- Added one-turn microphone input through the **listen** skill and a separately reviewable text-only Codex hook. No browser, manual transfer or continuous microphone session is required.
- Expanded all previous conversation profiles and added Czech, Malay and Romanian. The bundled tables now have 1,661 conversation entries, 5,403 forms, 1,852 tone markers and 383 regional entries.
- Added 17 IPA source lists, CMUdict, OpenRussian stress and inflections, multilingual WordNet mappings, and seven volumes covering historical slang. [Data credits](docs/speech.md) describe overlap and licensing.
- Added homophone alternatives, transcript annotations, phrase pitch movements, pause detection and recognition warnings.
- Current limitations include accent and noise sensitivity, recognition errors, text-only native prompt events, and untested macOS and Linux recording paths. See [voice setup](docs/voice.md).

## 0.1.0

Initial dictionary and conversation plugin with 64 dictionary sections, 22 conversation profiles, historical dictionaries, PanLex and optional local waveform analysis.
