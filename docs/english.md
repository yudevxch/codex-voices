# Voices · English guide

Voices is a community Codex plugin for informal requests, regional vocabulary and corrections. It pairs a skill with a local Node.js lookup program. It can help a user say “please make it rock solid” and have the assistant check reliability, or point out “this is still broken” and have the assistant revisit a failed fix. It does not update model weights, intercept every turn, or identify a speaker’s emotional state with certainty.

## Install

Use Node.js 22+, Git and a plugin-capable Codex client. Allow roughly 672 MB for the data plus Git and the installed copy.

```sh
codex plugin marketplace add yudevxch/codex-voices --ref main
codex plugin add voices@voices-community
```

Restart the client. Select Voices from the plugin picker in a new conversation. For a local checkout, add the marketplace with `codex plugin marketplace add .` from the directory containing README.md. Clients without the second command can use the Plugins Directory. See the [official guide](https://developers.openai.com/plugins/build/plugins).

## Voices 0.6.0 in Codex Desktop

One plugin includes text lookup, the voice panel and an optional personal profile. On Windows x64, prepare local recognition with `node "$HOME/.codex/plugins/cache/voices-community/voices/0.6.0/setup.mjs" --download` in PowerShell. Use the actual plugin path for a custom profile. On an old pinned catalog, note its source, remove that catalog registration and add the updated one.

Open **Ctrl+Shift+B → + → … → Voices**. Choose the language, press **Записать** to record, then **Стоп**. A long pause leaves the panel recording. Check the draft, edit and review it. Only **Подтвердить и отправить** sends text to a compatible host. Click **Отмена** to discard capture.

Under **Моя речь** save your own expressions and definitions. Opt in separately to learn aggregate voice and writing statistics from accepted messages. The comparison needs at least three eligible voice samples and two changes. A shared text profile also needs a trusted hook and explicit opt-in. The model can request a matching definition through a temporary reference. Named project profiles stay in the panel. Local profiles contain your saved expressions and aggregate data. No voice recordings or raw chat history are stored in the profile. See [settings and deletion](../hybrid/README.md).

## Standard dictation and one-shot listen

1. Use normal dictation for text. In a supported Codex installation, review the Voices **UserPromptSubmit** hook in `/hooks` before trusting it. It derives wording hints from submitted text. No microphone is opened by the hook. See [Codex hooks](https://learn.chatgpt.com/docs/hooks).
2. For acoustic analysis, ask Voices to set up its local speech runtime once. See [voice setup](voice.md). The optional Windows x64 download is approximately 668 MB.
3. In the chat, select the **listen** skill or say **“Voices, listen now”**. Wait for the start notice and the Windows start tone, speak one request and pause. Codex receives the recognition result, alternatives and phrase-level pitch estimates without a manual upload. You can use another language. Each recording needs a fresh request and ends after quiet or 30 seconds.

Review [speech dictionary sources](speech.md) for IPA, stress and homophone features. Misrecognition can drop negation and change numbers. A pause, intonation contour or expletive alone cannot establish intent.

## Run directly

```sh
node plugins/voices/voices.mjs --lang en --text "Please, this is still broken"
node plugins/voices/voices.mjs --lang en --word "thread"
node plugins/voices/voices.mjs --lang fr --word "chat" --full
node plugins/voices/voices.mjs --lang ja --stdin --expand
node plugins/voices/voices.mjs --languages
```

For untrusted text, use stdin or an argument array with no shell. Text analysis accepts one turn of up to 8,000 UTF-16 code units. Use `--prior-misses N` only for known previous misses on the same task. The program stores no conversation history. Use explicit language codes for short phrases. Automatic matching scans 25 profiles and can mix language hypotheses. Region suffixes select a base language. Review regional notes yourself. Full dictionary lookup covers [64 language sections](coverage.md).

The interpreter excludes common quote, URL and inline code patterns from tone analysis. It compares normalized phrases with explicit markers, including polite requests, repeated complaints and criticism directed at the listener. It keeps longer overlapping lexical matches and preserves ties. This is a rule system with limited negation and script boundaries. An isolated swear word can signal praise, intensity, anger or a quotation. Check the original words. The [skill](../plugins/voices/skills/voices/SKILL.md) explains how to turn evidence into an action. Labels are provisional and have no probability calibration.

Use `--word` for alternative meanings and cited definitions. The full article may depend on capitalization. `--full` keeps long historical entries. `--expand` retrieves marked senses for up to 24 different words with up to 24 result records and four marked senses per record. Book entries, PanLex labels and editorial notes are distinct from the Wiktionary extracts. Consult [data notices](../plugins/voices/NOTICE.md) before reuse.

## Optional WAV input for developers

Use mono 16 kHz PCM16 WAV files of 0.05 to 120 seconds. You can measure a clip, pass its transcript on stdin or via `--text`, or supply a multilingual local [whisper.cpp model](https://huggingface.co/ggerganov/whisper.cpp/tree/main). Install [whisper-cli](https://github.com/ggml-org/whisper.cpp) on PATH or set `VOICES_WHISPER` to a trusted executable path. The model and executable are separate downloads. No client credentials are needed.

```sh
node plugins/voices/voices.mjs --wav sample.wav --reference comparison.wav
node plugins/voices/voices.mjs --lang en --wav sample.wav --model ggml-base.bin
```

The analyzer estimates periodicity using normalized autocorrelation of 50 ms windows at 20 ms intervals. It reports a median frequency estimate, internal quiet gaps from 200 ms, median active-frame dBFS and the pitch change over the last voiced portion (up to 480 ms). A change around two semitones sets a rising or falling label. A jump over ten semitones is flagged as unstable. The default band is about 65–500 Hz. See [Praat’s discussion of pitch methods](https://www.fon.hum.uva.nl/praat/manual/how_to_choose_a_pitch_analysis_method.html) for background. Voices is a small estimator with no speaker tracking or noise removal.

A reference clip should have the same speaker, microphone, gain and distance. A rise of at least 6 dB with adequate periodic frames can strengthen a textual correction cue. Signal level alone cannot establish anger. Clipping, auto gain, music, tonal languages, whispering, overlapping speakers and recognition errors can all change the result. A transcript alone has no acoustic measurements. The test suite checks artificial signals and authored phrases. Independent validation on spontaneous speech remains open.

Analysis runs locally. Only the explicit listen command starts microphone input. The separate setup command downloads verified components. If you use it in a Codex session, the client can include tool results in the conversation. Keep private recordings outside the repository. See [build and extension instructions](build.md).
