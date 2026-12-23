# Changelog

## 0.5.0 — 2026-12-23

- Integrated the previously accepted 0.4.4 Native Draft Fix into the main release: initial-page buttons, native first-send handoff, no repeat project/model picker.
- Added experimental, opt-in Adaptive GPU and strict Full Resident GPU strategies.
- Two lazy audio models in one CUDA engine when the combined estimate permits; retain between turns and during text generation, optionally expire via existing idle settings.
- Conservative local LLM headroom, per-action checks, adaptive pressure fallback to Hybrid and optional CPU; never automatically unload external models in either new mode.
- Diagnostics distinguish requested mode, active residency plan and downgrade reason; no automatic recovery loop.
- Existing Parallel / Sequential / Hybrid settings and fallback rules remain the default behavior.
- Safer installer with backup checksums, idempotence, exact rollback and protection against overwriting post-install edits. MIT, bilingual README, CI, hardware test protocol.
- Mock test coverage expanded. Actual large-GPU hardware and newer GUI contracts remain unverified.

## 0.4.4 + Native Draft Fix
Hybrid GPU: leave LLM externally managed, choose ASR/TTS backend independently. Native empty composer first voice turn and integrated buttons. No duplicate prompt.
## 0.4.3
Bilingual text normalization, numbers and emoji, separate voice instructions and preview.
## 0.4.2
Sequential GPU handoff, longer agent wait and improvements to model switch and release.
## 0.4.1
Local model release controls, settings, and initial conversation affordance.
