# HMQ-120

120 science quiz items in which every wrong option of a multiple-choice or true/false question can carry the misconception it represents. Built for the evaluation of the misconception-aware tutor described in the main [README](../README.md).

- **Topics (6):** Gravity and Falling Objects, Photosynthesis, States of Matter, The Water Cycle, Electric Circuits, Phases of the Moon
- **Levels (4) × items (5)** per topic
- **65 items** carry misconception labels, **151 labelled wrong options** in total
- **Generated** on 13 December 2026 by Howology's quiz-writer prompt with `gpt-4o-mini`, then checked with the same quality rules as production content. Not reviewed by a subject expert; two model judges rated the labels, and 91% were judged to fit.

## Format

`hmq-120.json` is a JSON object with `meta` (name, licence, generation date, model, topics, levels) and `items`, the 120 items. Each item has:

| Field | Meaning |
|---|---|
| `id` | Item id |
| `topic`, `level` | Topic and difficulty level (1–4) |
| `type` | `mcq` (70), `trueFalse` (32), `fill` (16) or `order` (2); only `mcq` and `trueFalse` carry labels |
| `prompt`, `options`, `answer`, `explanation` | The question, its options, the index of the correct option, and why |
| `skillTag`, `difficulty` | The skill tested and a difficulty estimate |
| `misconceptions` | One entry per option: the misconception a learner who picks that option probably holds, or `null` (always `null` at the correct option) |

## Licence

CC BY 4.0, see [`LICENSE`](LICENSE).
