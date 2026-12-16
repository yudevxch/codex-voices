# Исходники и внешние компоненты

Код Voices распространяется под [MIT](../LICENSE). Для словарей см. [отдельные условия](../plugins/voices/NOTICE.md). В комплект входят исходники обработчика, скрипты подготовки и тесты. Веса, сторонние библиотеки, голоса и записи в ZIP не входят. При отдельной установке применяются лицензии их авторов.

## Локальный движок

- [whisper.cpp b5907](https://github.com/ggml-org/whisper.cpp/releases/tag/b5907) и [его исходники](https://github.com/ggml-org/whisper.cpp/tree/b5907) — MIT. Сборка использует заголовки этой ревизии. Для необязательной CUDA-сборки также действуют [условия NVIDIA](https://docs.nvidia.com/cuda/eula/index.html).
- [Whisper large-v3-turbo](https://github.com/openai/whisper) от OpenAI, [конвертация GGML](https://huggingface.co/ggerganov/whisper.cpp/tree/5359861c739e955e79d9a303bcbc70fb988958b1) Q5_0. Для условий использования см. [лицензию Whisper](https://github.com/openai/whisper/blob/main/LICENSE).
- [NVIDIA Parakeet TDT 0.6B v3](https://huggingface.co/nvidia/parakeet-tdt-0.6b-v3), NVIDIA Corporation, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Используется [версия F16 для ggml от ggml-org](https://huggingface.co/ggml-org/parakeet-GGUF/tree/35156454d1a39de06863303dd209fd2bed6ee079) без изменения весов со стороны Voices. Компонент загружается по отдельному выбору.
- [Zig 0.14.1](https://pypi.org/project/ziglang/0.14.1/) используется как временный компилятор на Windows. См. [лицензию Zig](https://github.com/ziglang/zig/blob/0.14.1/LICENSE) и условия отдельных компонентов инструментария.

## Использовалось только для исследования

- [GigaAM-v4](https://huggingface.co/ai-sage/GigaAM-v4), [сторонний ONNX-экспорт Altushkins](https://huggingface.co/Altushkins/GigaAM-v4-onnx/tree/f19f6cc687410b5e9e5bb5953f8415feda43fc51/gigaam-v4-rnnt), E2E RNN-T INT8. Числа описывают именно эту конвертацию и среду исполнения.
- [Qwen3-ASR](https://github.com/QwenLM/Qwen3-ASR), [сборка для sherpa-onnx](https://huggingface.co/csukuangfj2/sherpa-onnx-qwen3-asr-0.6B-int8-2026-03-25/tree/68818b2313fe77bd06f6a7c5068ff3ef59d02b8a) и [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx).
- [Silero VAD](https://github.com/snakers4/silero-vad), [GGML v6.2.0](https://huggingface.co/ggml-org/whisper-vad).
- Оригинальные синтетические контрольные реплики генерируются локально с помощью [eSpeak NG](https://github.com/espeak-ng/espeak-ng). Их текст доступен в `qa/fixtures.cjs`.
- [Tatoeba](https://tatoeba.org/) — агрегированные результаты локальной проверки десяти ранее полученных записей, девять CC BY 4.0 и одна CC0 1.0. Идентификаторы предложений RU — [13332928](https://tatoeba.org/ru/sentences/show/13332928), [6555102](https://tatoeba.org/ru/sentences/show/6555102), [13217974](https://tatoeba.org/ru/sentences/show/13217974), [11145614](https://tatoeba.org/ru/sentences/show/11145614), [12808347](https://tatoeba.org/ru/sentences/show/12808347), [11322923](https://tatoeba.org/ru/sentences/show/11322923). UK — [1577293](https://tatoeba.org/ru/sentences/show/1577293), [5886250](https://tatoeba.org/ru/sentences/show/5886250), [7913571](https://tatoeba.org/ru/sentences/show/7913571), [5948945](https://tatoeba.org/ru/sentences/show/5948945). При повторном использовании конкретной записи проверьте её авторство и условия на странице источника.
