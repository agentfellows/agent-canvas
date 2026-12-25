
### deepseek (deepseek-v4-pro)

| Arm | Trials | Valid first try | Valid after repair | Fell back to text | Median output tokens (first call) | Median answer tokens (first call, without reasoning) | Median seconds (first call) | Overflow at 360 | Overflow at 1,200 |
|---|---|---|---|---|---|---|---|---|---|
| A | 15 | 14 | 14 | 1 | 7287 | 1787 | 45.6 | 0 of 14 | 0 of 14 |
| B | 15 | 15 | 15 | 0 | 1892 | 717 | 13.3 | 4 of 15 | 0 of 15 |
| C | 15 | 14 | 15 | 0 | 2730 | 716 | 19.3 | 5 of 15 | 0 of 15 |

### local (qwen3.5:9b)

| Arm | Trials | Valid first try | Valid after repair | Fell back to text | Median output tokens (first call) | Median answer tokens (first call, without reasoning) | Median seconds (first call) | Overflow at 360 | Overflow at 1,200 |
|---|---|---|---|---|---|---|---|---|---|
| A | 15 | 0 | 2 | 13 | 788 | 788 | 20 | 0 of 2 | 0 of 2 |
| B | 15 | 4 | 7 | 8 | 449 | 449 | 11.9 | 2 of 7 | 0 of 7 |
| C | 15 | 0 | 3 | 12 | 542 | 542 | 13.9 | 0 of 3 | 0 of 3 |

### What the first-try failures were

| Model | Arm | Failed first try | Only unknown-property errors | Other (examples) |
|---|---|---|---|---|
| deepseek | A | 1 | 0 | the arguments are not valid JSON (Unterminated string in JSON at posit |
| deepseek | B | 0 | 0 |  |
| deepseek | C | 1 | 0 | /children/N must match pattern "^[\p{XID_Start}_][\p{XID_Continue}]*$"; /id must match pattern "^[\p{XID_Start}_][\p{XID_Continue}]*$" |
| local | A | 15 | 0 | /id must match pattern "^[\p{XID_Start}_][\p{XID_Continue}]*$"; /child must match pattern "^[\p{XID_Start}_][\p{XID_Continue}]*$"; /children/N must match pattern "^[\p{XID_Start}_][\p{XID_Continue}]*$" |
| local | B | 11 | 0 | /blocks must be array; the tool is called 'show', not 'Table'; the tool is called 'show', not 'Milestones' |
| local | C | 15 | 0 | /components must be array; /id must match pattern "^[\p{XID_Start}_][\p{XID_Continue}]*$"; no component has the id 'root' |

DeepSeek tokens, round main: 315069 in, 217409 out (of which 163483 reasoning). All rounds including smoke tests: 323222 in, 222617 out.
Final answers that the arm's full bundled schema refused although the trial's checks passed: 0.
