# Agent notes

Python FastAPI app — not Next.js.

- **Run:** `./run.sh` (conda env `llm`, uvicorn `backend.main:app`)
- **Backend:** `backend/` — analyzer, prompts, storage, MBTI definitions
- **Frontend:** `static/` — plain HTML/CSS/JS
- **Data:** `data/uploads/`, `data/results/` (gitignored except `.gitkeep`)

When editing Python, use the `llm` conda environment.
