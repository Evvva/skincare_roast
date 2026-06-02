"""Persist uploads + diagnosis results; dedupe by image SHA-256."""

from __future__ import annotations

import hashlib
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

MIME_TO_EXT = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}


def image_hash(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


class DiagnosisStore:
    def __init__(self, root: Path | None = None) -> None:
        project_root = Path(__file__).resolve().parent.parent
        base = Path(os.getenv("DATA_DIR", str(root or project_root / "data")))
        self.root = base
        self.uploads_dir = base / "uploads"
        self.results_dir = base / "results"
        self.uploads_dir.mkdir(parents=True, exist_ok=True)
        self.results_dir.mkdir(parents=True, exist_ok=True)

    def result_path(self, digest: str) -> Path:
        return self.results_dir / f"{digest}.json"

    def upload_path(self, digest: str, mime_type: str) -> Path:
        ext = MIME_TO_EXT.get(mime_type, ".bin")
        return self.uploads_dir / f"{digest}{ext}"

    def get_cached_diagnosis(self, digest: str) -> dict[str, Any] | None:
        path = self.result_path(digest)
        if not path.is_file():
            return None
        with path.open(encoding="utf-8") as f:
            record = json.load(f)
        diagnosis = record.get("diagnosis")
        if isinstance(diagnosis, dict):
            return diagnosis
        if isinstance(record, dict) and record.get("mbtiCode"):
            return record
        return None

    def ensure_upload(self, digest: str, data: bytes, mime_type: str) -> Path:
        path = self.upload_path(digest, mime_type)
        if not path.is_file():
            path.write_bytes(data)
        return path

    def save_result(
        self,
        digest: str,
        diagnosis: dict[str, Any],
        *,
        original_filename: str,
        mime_type: str,
    ) -> Path:
        record = {
            "imageHash": digest,
            "originalFilename": original_filename,
            "mimeType": mime_type,
            "savedAt": datetime.now(timezone.utc).isoformat(),
            "diagnosis": diagnosis,
        }
        path = self.result_path(digest)
        tmp = path.with_suffix(".json.tmp")
        tmp.write_text(
            json.dumps(record, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        tmp.replace(path)
        return path
