import asyncio
import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import FileResponse, Response
from starlette.staticfiles import StaticFiles

from .analyzer import analyze_image
from .storage import DiagnosisStore, image_hash

load_dotenv()
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("skin_os")

ROOT = Path(__file__).resolve().parent.parent
STATIC = ROOT / "static"
STORE = DiagnosisStore()
MAX_BYTES = 8 * 1024 * 1024
ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp"}
EXT_TO_MIME = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}
ANALYZE_TIMEOUT = int(os.getenv("ANALYZE_TIMEOUT", "90"))
NO_CACHE = "no-store, no-cache, must-revalidate, max-age=0"

app = FastAPI(title="护肤人格解码器")
_analyze_locks: dict[str, asyncio.Lock] = {}


class NoCacheStaticFiles(StaticFiles):
    async def get_response(self, path: str, scope) -> Response:
        response = await super().get_response(path, scope)
        response.headers["Cache-Control"] = NO_CACHE
        response.headers["Pragma"] = "no-cache"
        return response


app.mount("/static", NoCacheStaticFiles(directory=STATIC), name="static")


@app.get("/")
async def index() -> FileResponse:
    return FileResponse(
        STATIC / "index.html",
        headers={"Cache-Control": NO_CACHE, "Pragma": "no-cache"},
    )


@app.get("/api/health")
async def health() -> dict[str, str]:
    provider = os.getenv("LLM_PROVIDER", "dashscope")
    key = (
        os.getenv("DASHSCOPE_API_KEY")
        if provider == "dashscope"
        else os.getenv("OPENAI_API_KEY")
    )
    return {
        "status": "online",
        "build": "V0.4.2 · UNSTABLE",
        "provider": provider,
        "api_format": "openai-compatible",
        "model":         os.getenv("DASHSCOPE_VISION_MODEL", "qwen-vl-max")
        if provider == "dashscope"
        else os.getenv("OPENAI_VISION_MODEL", "gpt-4o"),
        "configured": "yes" if key else "no",
        "data_dir": str(STORE.root),
    }


def _lock_for(digest: str) -> asyncio.Lock:
    if digest not in _analyze_locks:
        _analyze_locks[digest] = asyncio.Lock()
    return _analyze_locks[digest]


@app.post("/api/analyze")
async def analyze(file: UploadFile = File(...)) -> dict:
    mime_type = file.content_type or ""
    if mime_type not in ALLOWED_TYPES:
        ext = Path(file.filename or "").suffix.lower()
        mime_type = EXT_TO_MIME.get(ext, "")
    if mime_type not in ALLOWED_TYPES:
        raise HTTPException(
            status_code=400,
            detail="格式不对，只要 jpg、png 或 webp。iPhone 请在设置里把相机格式改成「最兼容」。",
        )

    data = await file.read()
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=400, detail="图片太大了，最大 8MB。")
    if len(data) == 0:
        raise HTTPException(status_code=400, detail="空文件，没拍到罪证。")

    digest = image_hash(data)
    filename = file.filename or "unknown.jpg"

    async with _lock_for(digest):
        cached = STORE.get_cached_diagnosis(digest)
        if cached is not None:
            logger.info(
                "analyze cache hit hash=%s… mbti=%s",
                digest[:12],
                cached.get("mbtiCode"),
            )
            return {**cached, "cached": True, "imageHash": digest}

        STORE.ensure_upload(digest, data, mime_type)
        logger.info(
            "analyze start hash=%s… filename=%s mime=%s bytes=%d model=%s",
            digest[:12],
            filename,
            mime_type,
            len(data),
            os.getenv("DASHSCOPE_VISION_MODEL", "qwen-vl-max"),
        )

        try:
            result = await asyncio.wait_for(
                analyze_image(data, mime_type),
                timeout=ANALYZE_TIMEOUT,
            )
            STORE.save_result(
                digest,
                result,
                original_filename=filename,
                mime_type=mime_type,
            )
            logger.info("analyze done hash=%s… mbti=%s", digest[:12], result.get("mbtiCode"))
            return {**result, "cached": False, "imageHash": digest}
        except asyncio.TimeoutError as exc:
            logger.error("analyze timeout after %ss hash=%s…", ANALYZE_TIMEOUT, digest[:12])
            raise HTTPException(
                status_code=504,
                detail=f"扫描超时（>{ANALYZE_TIMEOUT}s），模型可能在摸鱼，重试一下。",
            ) from exc
        except RuntimeError as exc:
            logger.error("analyze runtime error: %s", exc)
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except (ValueError, KeyError) as exc:
            logger.error("analyze parse error: %s", exc)
            raise HTTPException(
                status_code=502,
                detail=f"诊断引擎输出 corrupted，解析失败：{exc}",
            ) from exc
        except Exception as exc:
            logger.error("analyze failed: %s", exc)
            raise HTTPException(
                status_code=500,
                detail=f"分析失败：{exc}",
            ) from exc
