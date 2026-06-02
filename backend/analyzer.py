import base64
import json
import os
import re
from typing import Any

from openai import AsyncOpenAI

from .prompt import SYSTEM_PROMPT, USER_PROMPT
from .mbti_definitions import AXIS_ORDER, letters_from_code, pole_for_letter

DASHSCOPE_COMPAT_BASE = "https://dashscope.aliyuncs.com/compatible-mode/v1"

LEGACY_METRIC_NAMES = {
    "brand": "品牌迷信度",
    "conflict": "配方冲突率",
    "herd": "跟风下单率",
    "absorption": "囤货溢出系数",
}


def _extract_json(text: str) -> dict[str, Any]:
    text = text.strip()
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", text)
    if fence:
        text = fence.group(1).strip()
    return json.loads(text)


def _validate_diagnosis(data: dict[str, Any]) -> dict[str, Any]:
    required = [
        "mbtiCode",
        "mbtiLabel",
        "tagline",
        "dimensions",
        "metrics",
        "toxicTrait",
    ]
    for key in required:
        if key not in data:
            raise ValueError(f"Missing field: {key}")

    code = str(data["mbtiCode"]).strip().upper()
    if len(code) != 4 or not code.isalpha():
        raise ValueError("mbtiCode must be 4 letters")
    data["mbtiCode"] = code

    dimensions = data.get("dimensions")
    if not isinstance(dimensions, list) or len(dimensions) != 4:
        raise ValueError("Expected exactly 4 dimensions")

    expected = letters_from_code(code)
    normalized_dims: list[dict[str, str]] = []
    for i, axis_key in enumerate(AXIS_ORDER):
        item = dimensions[i]
        if not isinstance(item, dict):
            raise ValueError("Invalid dimension shape")

        axis = str(item.get("axis", axis_key)).upper()
        if axis != axis_key:
            raise ValueError(f"Dimension {i + 1} axis must be {axis_key}")

        letter = str(item.get("letter", "")).upper()
        if letter not in axis_key:
            raise ValueError(f"Invalid letter {letter} for axis {axis_key}")
        if letter != expected[axis_key]:
            raise ValueError(f"Dimension {axis_key} letter {letter} mismatches mbtiCode {code}")

        pole = pole_for_letter(axis_key, letter)
        normalized_dims.append(
            {
                "axis": axis_key,
                "letter": letter,
                "label": str(item.get("label") or pole["label"]),
                "vibe": str(item.get("vibe") or pole["vibe"]),
                "reason": str(item.get("reason") or "").strip(),
            }
        )
    data["dimensions"] = normalized_dims

    metrics = data["metrics"]
    normalized_metrics: list[dict[str, Any]] = []

    if isinstance(metrics, list):
        if len(metrics) != 4:
            raise ValueError("Expected exactly 4 metrics")
        for i, item in enumerate(metrics):
            if not isinstance(item, dict):
                raise ValueError("Invalid metric shape")
            name = str(item.get("name") or item.get("label") or f"指标{i + 1}").strip()
            if not name:
                raise ValueError("Metric name cannot be empty")
            value = max(0, min(100, int(item.get("value", 0))))
            critical = bool(item.get("critical", value >= 85))
            normalized_metrics.append({"name": name, "value": value, "critical": critical})
    elif isinstance(metrics, dict):
        for key, value in list(metrics.items())[:4]:
            val = max(0, min(100, int(value)))
            normalized_metrics.append(
                {
                    "name": LEGACY_METRIC_NAMES.get(key, str(key)),
                    "value": val,
                    "critical": val >= 85,
                }
            )
        if len(normalized_metrics) != 4:
            raise ValueError("Expected exactly 4 metrics")
    else:
        raise ValueError("metrics must be an array or object")

    data["metrics"] = normalized_metrics

    return data


def _resolve_client_config() -> tuple[str, str | None, str, bool]:
    provider = os.getenv("LLM_PROVIDER", "dashscope").lower()

    if provider == "openai":
        api_key = os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise RuntimeError("没配 OPENAI_API_KEY，AI 拒绝上岗。")
        base_url = os.getenv("OPENAI_BASE_URL") or None
        model = os.getenv("OPENAI_VISION_MODEL", "gpt-4o")
        return api_key, base_url, model, True

    api_key = os.getenv("DASHSCOPE_API_KEY") or os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise RuntimeError("没配 DASHSCOPE_API_KEY，AI 拒绝上岗。")

    base_url = os.getenv("OPENAI_BASE_URL", DASHSCOPE_COMPAT_BASE)
    model = os.getenv("DASHSCOPE_VISION_MODEL", "qwen-vl-max")
    return api_key, base_url, model, False


async def analyze_image(image_bytes: bytes, mime_type: str) -> dict[str, Any]:
    raw = await _analyze_vision(image_bytes, mime_type)
    data = _extract_json(raw)
    return _validate_diagnosis(data)


async def _analyze_vision(image_bytes: bytes, mime_type: str) -> str:
    api_key, base_url, model, use_json_mode = _resolve_client_config()

    client_kwargs: dict[str, str] = {"api_key": api_key}
    if base_url:
        client_kwargs["base_url"] = base_url

    client = AsyncOpenAI(**client_kwargs, timeout=90.0)

    b64 = base64.b64encode(image_bytes).decode("ascii")
    data_url = f"data:{mime_type};base64,{b64}"

    request_kwargs: dict[str, Any] = {
        "model": model,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": USER_PROMPT},
                    {"type": "image_url", "image_url": {"url": data_url}},
                ],
            },
        ],
        "max_tokens": 2000,
        "temperature": 0.95,
    }
    if use_json_mode:
        request_kwargs["response_format"] = {"type": "json_object"}

    response = await client.chat.completions.create(**request_kwargs)
    return response.choices[0].message.content or ""
