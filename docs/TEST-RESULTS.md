# Release validation — 2026-12-23

| Check | Result |
|---|---|
| Node.js 24.24.0 syntax check | PASS |
| Original 250 assertions from accepted Native Draft Fix, run after adding first new-mode implementation | PASS |
| Expanded 326 assertions, final source | PASS |
| Installer, Python 3.12.16 | PASS: fresh, nonempty refusal, upgrade, untouched settings, private backup, idempotence, modified-file refusal, exact rollback |
| Hardware/real GUI in this test workspace | Not available |
| Real high-VRAM residency and timing | Not yet tested |
| GitHub Actions | Workflow included, not executed on GitHub in this workspace |

Tests simulate the SDK, audio.cpp process/API and GPU free-memory readings. They verify process reuse and config, not physical GPU residency or sound quality. They include no-unload checks for new modes, CUDA/CPU fallback, unknown VRAM, explicit CPU, insufficient capacity, existing sequential/hybrid, native draft, bilingual text, and timeout logic. The 0.4.4 baseline was accepted by the user on their actual 6 GiB machine; 0.5.0 needs a real regression smoke on it with existing settings before recommendation as an upgrade. Adaptive and Full Resident stay opt-in.
