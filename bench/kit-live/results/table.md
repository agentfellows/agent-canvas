| Task | Model | Valid first try | Repaired | Fell back | Choice round trip | Cost | Seconds |
|---|---|---|---|---|---|---|---|
| offsite | Claude Code, sonnet | yes | no | no | not asked | $0.073 | 23 |
| database | Claude Code, sonnet | yes | no | no | yes | $0.057 | 16 |
| incident | Claude Code, sonnet | yes | no | no | not asked | $0.047 | 12 |
| laptops | Claude Code, sonnet | yes | no | no | not asked | $0.040 | 8 |
| release | Claude Code, sonnet | yes | no | no | yes | $0.060 | 17 |
| offsite | qwen3.5:9b, short schema | no | yes | no | not asked | none (local) | 27 |
| database | qwen3.5:9b, short schema | no | no | yes | no | none (local) | 105 |
| incident | qwen3.5:9b, short schema | yes | no | no | not asked | none (local) | 13 |
| laptops | qwen3.5:9b, short schema | no | no | yes | not asked | none (local) | 181 |
| release | qwen3.5:9b, short schema | no | no | yes | no | none (local) | 60 |
| offsite | qwen3.5:9b, full schema | no | no | yes | not asked | none (local) | 64 |
| database | qwen3.5:9b, full schema | yes | no | no | no | none (local) | 49 |
| incident | qwen3.5:9b, full schema | yes | no | no | not asked | none (local) | 17 |
| laptops | qwen3.5:9b, full schema | no | no | yes | not asked | none (local) | 54 |
| release | qwen3.5:9b, full schema | no | no | yes | no | none (local) | 52 |
