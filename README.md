# 护肤人格解码器 (SKIN/OS)

Upload a photo of your skincare shelf and get an AI-generated MBTI-style roast diagnosis — built for screenshot sharing.

## Stack

- **Backend:** Python · FastAPI · OpenAI-compatible vision API (DashScope / OpenAI)
- **Frontend:** Static HTML / CSS / JS served by FastAPI
- **Python env:** Conda `llm` (used by `./run.sh`)

## Project layout

```
backend/          Python API (analyzer, prompts, storage)
static/           Web UI (index.html, app.js, style.css)
data/
  uploads/        Cached upload images (gitignored)
  results/        Cached diagnosis JSON (gitignored)
run.sh            Dev server launcher (activates conda env llm)
requirements.txt  Python dependencies
```

## Setup

1. Activate the `llm` conda environment:

   ```bash
   conda activate llm
   pip install -r requirements.txt
   ```

2. Create a `.env` file with your API key:

   ```bash
   LLM_PROVIDER=dashscope
   DASHSCOPE_API_KEY=your-key-here
   ```

3. Start the server:

   ```bash
   ./run.sh
   ```

   `run.sh` activates `llm`, installs deps, and runs `uvicorn backend.main:app`.

   Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

## Environment variables

| Variable | Default | Description |
|----------|---------|-------------|
| `LLM_PROVIDER` | `dashscope` | `dashscope` or `openai` |
| `DASHSCOPE_API_KEY` | — | DashScope API key |
| `DASHSCOPE_VISION_MODEL` | `qwen-vl-max` | Vision model for DashScope |
| `OPENAI_API_KEY` | — | OpenAI API key (when provider is `openai`) |
| `OPENAI_VISION_MODEL` | `gpt-4o` | Vision model for OpenAI |
| `DATA_DIR` | `./data` | Upload and result cache directory |
| `PORT` | `3000` | Server port |
| `ANALYZE_TIMEOUT` | `90` | Analysis timeout in seconds |
