<div align="center">

# OpenCode LiveVoice

### Your coding agent. Your voice. Your workflow.

Talk to your existing OpenCode agent, hear its answers, and stay in the flow — with local speech recognition and synthesis.

[![Version](https://img.shields.io/badge/version-0.5.0-2563eb)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-MIT-16a34a)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Linux-475569)](#requirements)
[![Tests](https://img.shields.io/badge/mock%20assertions-326%20passed-16a34a)](docs/TEST-RESULTS.md)
[![GPU](https://img.shields.io/badge/GPU-NVIDIA%20CUDA-76b900)](#gpu-strategies)

[**Get started**](#install) · [Resource strategies](#gpu-strategies) · [Troubleshooting](#privacy-and-troubleshooting) · [راهنمای فارسی](README-fa.md)

</div>

---

LiveVoice is an independent desktop voice layer for OpenCode. It turns microphone input into an ordinary agent prompt, speaks the actual response, and lets the existing agent continue to use its own projects, files, tools and model. Audio inference runs locally; language-model inference follows the provider you select.

> **Compatibility:** the GUI entry point uses the legacy Electron API `@opencode/plugin/gui`. The development machine used OpenCode Desktop 2.4.5 with a working LiveVoice registration. This is not a standard terminal-only plugin, and has not been ported to the newer GUI plugin.toml contract. Fresh install on other host builds, real high-VRAM CUDA, Windows, macOS and AMD/Apple GPUs have not been verified. This is an independent community project, not an official OpenCode or Unsloth extension.

## Features

| Voice workflow | Audio quality & control | Resource management |
|---|---|---|
| Hands-free or review before sending | Persian and English, including numbers | CPU and CUDA execution |
| Native first message from empty composer | Reference voice and custom GGUF models | Five resource strategies |
| Incremental speech and headphone interruption | Device selection, VAD and echo safeguards | Diagnostics and explicit opt-in release |

- Automatic or review-before-send speech recognition, real agent replies, sentence-aware queued speech and interruption in headphone mode.
- Native empty-composer voice start: existing project, model, agent and variant are kept; no artificial first message or second project picker. On this first turn the native composer is submitted once, then the completed reply is spoken.
- On established sessions, streaming **text-to-speech chunks** with overlap between generation and playback when supported by the selected strategy. This is not a native full-duplex speech-to-speech model.
- Local Qwen3-ASR and OmniVoice GGUF using audio.cpp; custom compatible model families and paths. Language filtering, Persian/English number normalization, emoji/code filtering, reference voice, pronunciation and synthesis controls.
- Device selection, microphone meter, echo handling, speaker/headphone mode, VAD and diagnostics.
- Five selectable resource strategies. Legacy defaults and existing user settings are unchanged. Adaptive/Full Resident are opt-in and never unload the external language model.

## Architecture

```mermaid
flowchart LR
    A[Mic] --> B[Local ASR]
    B --> C[Existing OpenCode composer or session]
    C --> D[Selected LLM and tools]
    D --> E[Text cleanup and speech queue]
    E --> F[Local TTS]
    F --> G[Audio output]
```

The audio engine listens only on loopback. LiveVoice starts and stops its own child process. OpenCode and the selected provider still own the language model and its tools. No independent resource manager, browser plugin or Open WebUI installation is required. Optional legacy Unsloth release integration is separate.

## Requirements

- A compatible Linux OpenCode Desktop with legacy GUI plugin loading.
- A working [audio.cpp](https://github.com/0xShug0/audio.cpp) server executable, compiled for CPU or CUDA. Check the binary with `audiocpp_server --version`; install its required shared libraries. An Unsloth-provided executable matching the API may also work.
- Two compatible **audio.cpp-format** GGUF audio models (not arbitrary GGUF conversions). The tested files were:
  - [Qwen3-ASR-1.7B Q8_0 and OmniVoice BF16 in audio-cpp/audio.cpp-gguf](https://huggingface.co/audio-cpp/audio.cpp-gguf), paths `Qwen3-ASR-1.7B-GGUF/qwen3-asr-1.7b-q8_0.gguf` and `OmniVoice-GGUF/omnivoice-bf16.gguf`.
- NVIDIA drivers and working `nvidia-smi` for CUDA selection. Without valid GPU telemetry, Adaptive can fall back to CPU if enabled. CPU-only runs are supported with the legacy Parallel policy.
- Python 3 for the optional installer; Node.js 24 for development tests.

Neither model weights nor audio.cpp binaries, SDK, voice references or credentials are bundled. Obtain each separately under its own license.

## Install

**Start here:** use the release ZIP, not the contents of another user's installed plugin directory.

Download/extract the release (or clone the source to a working directory), then close OpenCode Desktop completely.

**For an existing LiveVoice install:** use the exact directory shown by your OpenCode plugin manager.

```sh
python3 upgrade.py --target "$HOME/LocalAI/OpenCode-LiveVoice-0.2.0"
```

The historical target is only an example. The installer copies plugin files, records checksums and a private backup, and does not change your settings, model paths, provider config, audio engine or registration. Restart the Desktop app.

**For a fresh install:**

```sh
python3 upgrade.py --fresh --target "$HOME/.local/share/opencode-plugins/LiveVoice"
opencode plugin add --help
```

Register that local directory using the local-plugin facility of your compatible Desktop build. If the CLI is packaged inside the Desktop app, use its executable instead. The installer deliberately does not guess the host's config schema; a universal one-line registration command has not been verified. A host that only permits the newer plugin.toml GUI API needs a port, not this package. This archive is a directory plugin, not a standalone executable or an npm-published package.

Then in **Settings → LiveVoice**:
1. Set **Audio.cpp executable**, ASR GGUF path, TTS GGUF path and model families (`qwen3_asr`, `omnivoice` for the tested models).
2. Begin with **Parallel** and **Default voice backend = CPU**, ASR/TTS override = Inherit. Save. Run Engine diagnostics and the voice/device tests.
3. Choose microphone and output. For speaker use Speaker mode; for real headphones enable headphone interruption.
4. Choose automatic send or transcript review, then click Live voice on a conversation or empty composer.
5. After a successful baseline test, choose a GPU strategy below. Save, stop and start voice again.

## GPU strategies

Choose the mode for your workload, not just the capacity printed on the GPU. Keep your existing stable strategy when upgrading. Adaptive and Full Resident are new **experimental** opt-ins.

| Mode | Voice residency | LLM behavior | Streaming text reply |
|---|---|---|---|
| Parallel (default) | One audio model at a time; user CPU/CUDA policy | No external unload for local providers | Yes |
| Sequential GPU | Rotates audio and language model on CUDA | Opt-in Unsloth API, idle allowlisted LLM | No (waits for complete reply) |
| Hybrid | Rotates only audio process; per-action VRAM/CPU decision | Never unloads external LLM | Yes |
| Adaptive GPU **experimental** | Tries two audio models resident on CUDA; may switch to Hybrid | Never unloads external LLM | Yes |
| Full Resident GPU **experimental** | Requires enough GPU headroom for both audio models | Never unloads external LLM | Yes |

Sequential/Hybrid only apply to specified local provider IDs, with remote policy unchanged. The two new modes apply to **all** providers when explicitly selected. They override the legacy localBackend and global free-VRAM threshold; explicit ASR/TTS CPU overrides are respected by Adaptive, but cause Full Resident to refuse. Sequential never becomes an automatic fallback for Adaptive: external model unloading requires a separate explicit strategy.

### New settings

Open **Audio engine & resources → Local voice GPU strategy**.

| UI setting | JSON key | Default | Description |
|---|---|---|---|
| Local voice GPU strategy | `localVoiceMode` | `parallel` | `adaptive` or `resident` opt into new strategy; keep existing mode to preserve behavior |
| Keep resident audio models warm | `residentKeepWarm` | true | Resident engine: suppresses audio-model idle eviction and audio-process idle stop while voice is active |
| Extra local LLM headroom (MiB) | `residentLocalHeadroomMiB` | 2048 | Additional conservative VRAM left free for non-remote providers (0–262144) |
| Audio.cpp free memory reserve (MiB) | `gpuReserveMiB` | 512 | General free memory headroom |
| CPU fallback | `cpuFallback` | true | Adaptive may use CPU when one audio task no longer fits; Full Resident is strict |
| Unload idle audio model / Stop idle audio process | `idleSeconds` / `engineIdleSeconds` | 120 / 180 | Existing idle policies; used in resident mode when Keep warm is off and always in downgraded Hybrid |

The new engine uses lazy loading and a resident-model limit of two. It estimates the sum of each GGUF's weight size and runtime overhead, plus configured reserves. For the tested ASR/TTS this is about 5.3 GiB **before** extra local headroom (rough estimate, not a guarantee). The two audio models load on first use, then reuse the same process, without per-turn teardown when capacity permits. Check remaining headroom before additional lazy loads and sending the LLM prompt. A qualifying failure or reduced headroom downgrades Adaptive to existing single-model-per-action logic for the rest of the session; no aggressive upgrade loops. Restart LiveVoice to re-evaluate. Full Resident reports an error instead. Stop releases the owned audio process. Unknown telemetry fails closed for Full Resident and selects Hybrid in Adaptive.

Real memory depends on model format, KV cache, runtime buffers, context and other applications. A free-VRAM sample is not an atomic reservation. If a local model is unloaded when starting voice, set extra local headroom to cover its **actual** future allocation, or start with it already loaded. A fixed 2048 MiB reserve does not guarantee room for every LLM. Cloud requests can still contend with unrelated loaded GPU applications. No new mode controls their lifecycle.

Native first-turn handoff still follows the tested safe draft path, without guessing the provider or retaining draft audio resources across session creation; measure resident performance from turn two.

Read [hardware validation instructions](docs/HARDWARE-TESTS.md). Real high-memory GPU testing is still needed before promoting these modes out of experimental status.

## Privacy and troubleshooting

Speech conversion is local. Your recognized prompt is sent to the configured OpenCode provider; remote models may receive it. Model weights stay where you installed them. No automatic download, telemetry upload, or changes to your project, browser or global model settings are made. Optional release credentials stay on the user's machine. Do not share settings, backups, logs, reference audio or real prompts publicly without reviewing them.

- **No controls:** verify legacy GUI compatibility and registered plugin directory. Check Settings → LiveVoice.
- **No microphone:** check OS permission and chosen input.
- **Bad echo / interruption:** use Speaker for speakers; Headphone for headphones, then calibrate VAD/thresholds.
- **Wrong voice language:** configure language filter and preview spoken text; try a permitted OmniVoice instruction or reference clip.
- **Insufficient VRAM:** pick Adaptive, Hybrid or CPU; reduce other GPU usage. Do not lower safety reserves blindly.
- **Slow first turn:** model loading and native draft handoff can add latency; test warmed subsequent turns.
- **Report a bug:** provide OpenCode version/build, audio.cpp build, GPU and VRAM, OS, resource mode, safe diagnostic excerpt, and reproducible steps. Redact paths or model/provider metadata you consider private.

## Rollback

Close OpenCode. If possible switch to your previous mode before rollback, because older builds do not recognize the new mode values.

```sh
python3 upgrade.py --rollback --target "$HOME/LocalAI/OpenCode-LiveVoice-0.2.0"
```

The installer restores the previous plugin files, refusing overwrites of files changed since install. Settings are left unchanged; a private copy exists in the backup if explicitly needed. Never publish backup folders.

## Validation status

| Check | Result |
|---|---|
| Syntax and automated mock assertions | 326 passed |
| Installer upgrade, settings preservation and rollback | Passed in a temporary test environment |
| Existing 0.4.4 behavior | Accepted on development hardware (6 GiB NVIDIA GPU) |
| 0.5.0 real-hardware regression and high-memory GPU modes | Still require validation |
| Native GUI on newer host contracts | Not yet ported |

See the [test report](docs/TEST-RESULTS.md) and [hardware test checklist](docs/HARDWARE-TESTS.md).
These results are local development results, not a live CI status badge.

## Development

```sh
npm run check
npm test
python3 docs/test-installer.py
```

The mock suite covers the legacy modes, bilingual normalization, native draft handoff, GPU budgeting, resident engine reuse, pressure fallback, CPU override and no external unload in new modes. Mocks do not establish actual VRAM consumption, audio quality or OpenCode compatibility on another build. CI runs on Linux with Node.js 24. Contributions and hardware validation reports are welcome. The full [historical Persian 0.4.4 settings guide](docs/USER-GUIDE-0.4.4-fa.md) documents the preserved controls; use the current README for installation and new resource policies. These docs are supplied in the source archive, not copied into a minimal installed plugin directory.

## Contributing

Issues and hardware validation reports are welcome. For a reproducible report, include the host build, OS, engine revision, GPU, requested and effective voice modes, and sanitized diagnostics. Use the [hardware validation checklist](docs/HARDWARE-TESTS.md) for Adaptive and Full Resident. Keep user-specific settings, credentials, inference traces, and audio out of commits. See [publishing instructions](docs/PUBLISHING.md) if maintaining a release.

## License and dependencies

The LiveVoice plugin source and accompanying project documentation are [MIT licensed](LICENSE). OpenCode, audio.cpp, model weights, voice assets and other dependencies are separate projects with their own terms. This repository does not redistribute their code, weights or audio assets.

Technical references: [audio.cpp server configuration](https://github.com/0xShug0/audio.cpp/blob/main/app/server/README.md), [server API](https://github.com/0xShug0/audio.cpp/blob/main/app/server/api.md). Check your installed engine's actual version and schema.
