# Голос прямо в Codex · Voice inside Codex

[English instructions](#english) · [Какие языки поддерживаются](coverage.md)

## Диктовка в панели Voices 0.6.0

В Codex Desktop нажмите **Ctrl+Shift+B → + → … → Voices**. Нажмите **Записать** и говорите с паузами до **Стоп**. Проверьте текст и состояние личной памяти. **Подтвердить и отправить** передаёт сообщение в текущий чат при поддержке клиента. [Установка и раздел «Моя речь»](../hybrid/README.md).

## Штатная диктовка и разовый навык listen

**Диктовка Codex** подходит для повседневных сообщений. Разрешённый обработчик Voices смотрит на текст события `UserPromptSubmit`. Он может передать модели короткую подсказку о повторной просьбе, иронии или региональном слове. Расширение не получает исходный звуковой поток через это событие. Поддержка событий в живом голосовом режиме зависит от клиента.

**«Voices, слушай»** запускает один разговорный ход с микрофона из чата. Это отдельное действие плагина внутри Codex. Кнопка штатной диктовки продолжает работать по-прежнему. Не запускайте обе записи одновременно. Скажите задачу после сигнала и сделайте паузу. Плагин передаёт расшифровку и результаты разбора в тот же диалог через локальную команду. Если автоматический выбор навыка не сработал, выберите **listen** у плагина **Voices**.

Примеры запуска в чате

| Язык | Команда | Реплика после сигнала |
| --- | --- | --- |
| Español | Voices, escucha | No era eso, porfa, cambia solo el color del botón. |
| English | Voices, listen now | Could you please take another look? That's not what I asked for. |
| Português | Voices, escuta | Se puder, corrige só o texto. Não foi isso que pedi. |
| Français | Voices, écoute | C'est pas ça, tu peux juste changer le titre s'il te plaît ? |
| Русский | Voices, слушай | Сделай по-другому, пожалуйста. Шапку оставь как есть. |
| 日本語 | Voices、今から聞いて | そこは意図と違うので、できれば右寄せにしてください。 |

## Первое включение навыка listen

1. Установите [плагин](../README.md#установка-в-codex) в локальный Codex. Выберите его в новом диалоге после перезапуска клиента. Для автоматических текстовых подсказок проверьте `UserPromptSubmit` в `/hooks` в Codex CLI. Доверие подтверждает сам пользователь. Без этого шага можно вызывать навыки вручную.
2. Для анализа звука напишите «Voices, настрой локальный голосовой ввод». На Windows x64 установщик скачивает архив [whisper.cpp](https://github.com/ggml-org/whisper.cpp/releases/tag/b5907) и [многоязычную модель Whisper large-v3-turbo Q5](https://huggingface.co/ggerganov/whisper.cpp/blob/main/ggml-large-v3-turbo-q5_0.bin). Общая загрузка около 668 МБ с временным компилятором. Контрольные суммы проверяются до распаковки. Повторно скачивать модель для каждой фразы не нужно.
3. Проверьте разрешение на [микрофон для классических приложений Windows](https://support.microsoft.com/en-us/windows/privacy/turn-on-app-permissions-for-your-microphone-in-windows). Если клиент запущен через SSH, WSL или в облаке, у процесса может не быть доступа к вашему устройству. Запускайте запись в локальном приложении.
4. Вызовите **listen**. Запись завершается примерно через 1,8 секунды тишины после речи, через 8 секунд без внятного сигнала либо через 30 секунд. Устройство ввода выбирается по умолчанию в ОС. После завершения записи локальная расшифровка может занять несколько десятков секунд на процессоре.

Плагин не пишет микрофонную запись в файл. Аудио передаётся по каналам между локальными процессами. Расшифровка и результаты разбора могут сохраняться в истории Codex по настройкам клиента. Фоновая запись отсутствует. Применяйте режим только с разрешения присутствующих.

## Как плагин принимает решения

Конкретное замечание важнее эмоциональной окраски. «Пожалуйста, исправь» требует исправления и в спокойной подаче. Явное недовольство после нескольких попыток — повод сверить задачу и результат. Вопрос для уточнения нужен при существенной неопределённости. Ругательство само по себе не означает недовольства собеседником.

Признаки интонации рассчитываются по участкам между паузами. Близкая к ровной высота, подъём, спад, подъём со спадом и спад с подъёмом описывают звук. Неустойчивые и слишком короткие фрагменты отмечаются отдельно. Сохраняются результаты последних 30 участков. В тоновых языках высота голоса может различать сами слова. Уровень записи без сопоставимого образца не указывает, что человек кричит.

Поле `recognition.review` отмечает перегрузку сигнала или фрагменты со слабыми оценками декодера. Оно может пропустить ошибку. Например, у синтетической русской фразы «исправь ошибку» в тесте появилось «исправьте шутку». Распознавание потребовало проверки. Короткие команды, имена, числа, отрицания, шёпот и акценты требуют особой осторожности. Набор авторских тестов и синтетических записей не заменяет оценку носителями языка.

## English

For the manual-stop panel and personal profiles, see [the Desktop guide](english.md). The following limits apply to the separate one-shot listen skill.

Use standard Codex dictation as usual. The optional [prompt hook](https://learn.chatgpt.com/docs/hooks) receives text when the client emits a UserPromptSubmit event. Review it yourself in `/hooks` to enable it. It cannot hear audio, open the microphone or change the submitted prompt. It returns short, prewritten hints when appropriate.

For microphone input with acoustic analysis, ask Voices to prepare its local voice runtime, then select **listen** or type **“Voices, listen now”** in Codex. Wait for the notice and, on supported Windows systems, the short start tone. Speak one request. A quiet pause ends the turn. No file handoff or browser is needed. The microphone uses the machine running the command, so use a local desktop session. Every additional recording needs a fresh request. Use ordinary [Codex Voice](https://help.openai.com/en/articles/20001275-chatgpt-work-and-codex) when available if addressing Codex continuously.

### Setup from a checkout

```sh
node plugins/voices/listen.mjs --check
node plugins/voices/setup.mjs --download
node plugins/voices/listen.mjs --check
```

The check queries executable availability and, on Windows, counts audio input devices without opening one. No recording is made by setup. It requires curl and the Windows system tar utility for the Windows x64 package. The model and runtime directory is `%LOCALAPPDATA%/CodexVoices/speech-v1` on Windows and `$XDG_DATA_HOME/CodexVoices/speech-v1` or `~/.local/share/CodexVoices/speech-v1` elsewhere. Existing installations are left untouched. Set `VOICES_WHISPER` to a trusted absolute whisper-cli path and `VOICES_MODEL` to a local multilingual model to override defaults.

Windows uses the default waveIn device through PowerShell and WinMM. macOS requires SoX's `rec`, Linux requires ALSA's `arecord`. Both require a local whisper-cli supporting full JSON on stdout and the appropriate microphone permissions. These non-Windows capture paths have not been tested on hardware. They have no start tone. The optional setup on these systems downloads the model only.

For manual testing the following command **opens the microphone once**. Use only with consent. A language code is optional. Auto-detection is less reliable for short clips.

```sh
node plugins/voices/listen.mjs --once --lang es --seconds 20
```

The recorder stops after about 1.8 s of quiet after speech, after 8 s without a sufficient signal, or at the selected limit of 3 to 30 seconds. Audio is piped locally to whisper-cli in memory. Transcripts and results can enter Codex history. No part of the recorder runs in the background between turns.

The system flags clipping and segments containing at least two tokens scoring below 0.35 or one below 0.10. These are engineering heuristics, not calibrated measures of intent. It can miss recognition errors. Repeated non-speech outputs and silence yield an uncertain result. Test scenarios use synthetic signals and authored phrases. The tool does not verify identities or reliably diagnose emotions.
