# Howology Web: a misconception-aware AI tutor

Web client and dataset for **"Closing the Loop: A Misconception-Aware Generative Tutor for Mobile Science Learning"**, the semester project for **ITL-815 Generative AI in Education** (Fall 2026, MS ITL, SEECS, NUST; instructor Dr. Sohail Iqbal).

Most AI tutors do not remember what a learner keeps getting wrong. In Howology, every wrong quiz option is labelled with the misconception behind it. A wrong answer adds that misconception to the learner's own profile, the AI tutor's hints are aimed at the learner's recorded mix-ups, and the learner can see, resolve and delete the record. In the report this loop is called **MAFL** (Misconception-Aware Feedback Loop).

- **Live demo:** https://howology-web-production.up.railway.app
- **Dataset:** [`dataset/hmq-120.json`](dataset/) (HMQ-120, 120 misconception-labelled science quiz items, CC BY 4.0)
- **Demo video:** [YouTube link]

## Try it

1. Open the live demo and finish the short onboarding.
2. Open the course *Gravity and Falling Objects* and start the practice quiz.
3. Pick a wrong answer, then tap **Ask the tutor about this**. The hint targets the misconception behind the option you chose.
4. Open **Profile → What I tend to mix up** to see the recorded misconception, and tap **I get it now** to resolve it.

## What is in this repository

| Path | Contents |
|---|---|
| `src/` | React + TypeScript web app. The MAFL parts: the tutor button after a wrong answer (`src/features/quiz/QuestionView.tsx`) and the "What I tend to mix up" profile section (`src/features/profile/MixUps.tsx`) |
| `dataset/` | HMQ-120 dataset, its licence and a description of its fields |
| `DEVELOPMENT.md` | Scripts, project layout and configuration of the web app |
| `DEPLOY.md`, `Dockerfile`, `deploy/` | How the live demo is built and served |

The API server, the AI prompts, the evaluation scripts and the report are not in this repository. The app talks to the hosted Howology API.

## Run it locally

Needs Node 22.

```bash
npm install
npm run dev        # http://localhost:5173, using the live API
npm test           # unit tests
npm run build      # production build in dist/
```

## Results in brief

On 60 simulated stuck-learner cases, a `gpt-4o` judge preferred the misconception-aware tutor over the same tutor without the learner record 75 times to 38 (7 ties); counting only verdicts that held when the two replies were shown in both orders, 20 to 2 (sign test p = 0.0001). Correctness and answer leakage were unchanged. 91% of the generated misconception labels were judged to fit. No study with real learners was run.

## Team

| Member | Registration no. |
|---|---|
| Kamran Ali | [reg. no.] |
| Romana | [reg. no.] |
| Asawir | [reg. no.] |

## Licence

Code: MIT (`LICENSE`). Dataset: CC BY 4.0 (`dataset/LICENSE`).
