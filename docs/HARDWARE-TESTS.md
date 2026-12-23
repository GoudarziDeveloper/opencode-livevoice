# Hardware validation for 0.5.0

The legacy modes were accepted on a 6 GiB NVIDIA GPU development machine before the 0.5.0 changes. Automated tests mock the host GUI and audio.cpp. Adaptive and Full Resident are experimental until actual large-card tests are recorded. Do not assert performance from mock tests.

## Start with a baseline

Record: OS, OpenCode build/GUI plugin contract, audio.cpp --version, GPU/driver, total/free VRAM, model files and sizes, LLM provider/model quant/context, mode, hardware and runtime settings. Do not disclose keys, private prompt or personal file paths. Use a short non-private bilingual sample with numbers and emoji, e.g. "سلام، ۱۲۳ را به انگلیسی بگو. English 3.14 percent ✅".

1. Close Desktop; upgrade with the installer. Preserve settings. Start in the existing stable mode, e.g. Sequential (if already configured).
2. Test empty composer and existing session, both headsets and speakers, transcript review/automatic, short reply and a long answer. Check no duplicate prompt, no model/project picker, and no loss of language/voice configuration.
3. Open Engine diagnostics. Record ASR and TTS backend, duration, firstAudioMs, totalMs, model mode. Repeat cold + at least 3 warm turns. Do not compare first native draft with steady-state turns.

## Large GPU tests

1. Confirm audio.cpp supports resident limit two and minimum free memory guard. Choose a compatible small local LLM; load it via provider; leave sufficient VRAM for both audio weights, runtime overhead, configured reserve and future KV allocation. Observe with:
   ```sh
   nvidia-smi --query-gpu=memory.total,memory.used,memory.free,utilization.gpu --format=csv -l 1
   ```
2. Set Full Resident, keep warm on; leave extra local headroom appropriate to workload. Start a real existing session.
3. Speak three turns. Confirm metrics.mode=resident, diagnostics.residency=resident, ASR/TTS=cuda. Measure after each stage. The first use of each audio model may load it. Afterward the same audiocpp_server process should remain and LLM should remain loaded. Confirm with process list and provider status. The engine's process alone does not prove both model weights are resident; additionally inspect engine's supported model state/log or stable VRAM and warm timings.
4. Stop → confirm audio process exits and its memory is released; external LLM remains unchanged. Repeat Adaptive with the same setup; expect resident when capacity allows. With Keep warm off, test idle expiry and re-budgeting.
5. Test Adaptive with less free memory (use existing normal workloads, don't deliberately exhaust memory), with GPU telemetry unavailable, with explicit CPU override, and with CPU fallback disabled. Expect Hybrid/per-action selection or refusal, not external unload.
6. Test capacity pressure while audio active in a safe controlled environment; on memory guard or recognized OOM, Adaptive downgrades once and stays Hybrid until session restart. Full Resident refuses instead. Verify unrelated LLM is not unloaded. Report any driver error or stalled agent; do not assume recovery means no external contention.
7. Test a remote provider: local extra headroom is excluded only for exact configured remote IDs. Verify external GPU apps remain unaffected.
8. Verify settings after restart and exact rollback. Log cold/warm times separately. Submit a redacted diagnostic in an issue, including steps and whether model residency was actually observed.

## Acceptance

- Existing three policies pass baseline behavior, preserved settings.
- New modes never request external unload.
- Resident reuses engine and both models when actual runtime supports it.
- Adaptive downgrades safely when the specified budget is unavailable.
- Stop releases owned resources; no duplicate agent requests.
- No claim of support for a particular GPU memory size until measured.
