# openworker-file-organizer

Practice Build from [DeepLearning.AI — Agent Harness Engineering](https://www.deeplearning.ai/courses/agent-harness-engineering).

A file-organizer web app built with the [OpenWorker Harness SDK](https://github.com/andrewyng/openworker): list/read/move tools, guardrails (block `.env` / `*.key`, redact API keys, approve moves into `Confidential/`), and saved organizing preferences.

## Run

```bash
npm install
npm start
```

Open the URL the server prints (lab default port was 4000 when `PORT` is set). Needs OpenAI-compatible env vars as documented in `AGENTS.md` for a live coding agent; local smoke uses the harness UI alone.

## Layout

- `server.mjs` — harness + HTTP app
- `security.mjs` — guardrails
- `preferences.mjs` — memory for organizing preference
- `public/` — UI
- `test/` — security and preferences tests
- `samples/Downloads/` — small unsorted fixtures for manual demos

Built as **Wow Bot** on the free Practice Build path (Dec 2026).
