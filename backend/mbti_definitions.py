"""护肤 MBTI 四维判定依据（内部 rubric，供 prompt / 校验 / 前端展示复用）。"""

from __future__ import annotations

from typing import TypedDict


class PoleDef(TypedDict):
    letter: str
    label: str
    core: str
    signals: list[str]
    vibe: str


class AxisDef(TypedDict):
    axis: str
    name: str
    poles: dict[str, PoleDef]


# axis key → 对应 mbtiCode 的第几位 (0=E/I, 1=N/S, 2=F/T, 3=P/J)
AXIS_ORDER: tuple[str, ...] = ("EI", "NS", "FT", "PJ")

DIMENSIONS: dict[str, AxisDef] = {
    "EI": {
        "axis": "EI",
        "name": "护肤表达欲",
        "poles": {
            "E": {
                "letter": "E",
                "label": "外显型",
                "core": "护肤是人格表达与身份展示",
                "signals": [
                    "重视包装与仪式感",
                    "产品具有展示属性",
                    "贵妇感/高级感敏感",
                    "精致摆放、成套产品",
                    "玻璃瓶、金色、luxury branding",
                ],
                "vibe": "浴室像买手店。",
            },
            "I": {
                "letter": "I",
                "label": "内隐型",
                "core": "护肤只是后台维护系统",
                "signals": [
                    "功能主义、实用优先",
                    "不在意展示与包装",
                    "大白瓶、pharmacy skincare",
                    "泵装、无香、医学感",
                ],
                "vibe": "护肤像IT运维。",
            },
        },
    },
    "NS": {
        "axis": "NS",
        "name": "护肤价值观",
        "poles": {
            "N": {
                "letter": "N",
                "label": "幻想驱动型",
                "core": "相信护肤中的概念、氛围、愿景",
                "signals": [
                    "相信发光感、由内而外",
                    "对品牌哲学/故事敏感",
                    "essence obsession",
                    "glow/radiance、韩系概念",
                    "修护能量、肌肤觉醒",
                ],
                "vibe": "相信精华水拥有精神疗愈能力。",
            },
            "S": {
                "letter": "S",
                "label": "结果驱动型",
                "core": "相信护肤应有明确机制与结果",
                "signals": [
                    "成分党、看浓度与机制",
                    "酸类、VC、A醇",
                    "ingredient-first、临床风包装",
                ],
                "vibe": "护肤像材料工程学。",
            },
        },
    },
    "FT": {
        "axis": "FT",
        "name": "决策机制",
        "poles": {
            "F": {
                "letter": "F",
                "label": "情绪流动型",
                "core": "消费受情绪与互联网趋势驱动",
                "signals": [
                    "跟风、容易被种草",
                    "impulse buying、收藏夹爆炸",
                    "viral products、爆款合集",
                    "多品牌混搭",
                ],
                "vibe": "被小红书精准脑控。",
            },
            "T": {
                "letter": "T",
                "label": "体系构建型",
                "core": "倾向建立护肤理论体系",
                "signals": [
                    "有 layering 逻辑",
                    "研究兼容性、自建 routine",
                    "早C晚A、功能分层清晰",
                ],
                "vibe": "把护肤当系统架构设计。",
            },
        },
    },
    "PJ": {
        "axis": "PJ",
        "name": "routine 稳定性",
        "poles": {
            "P": {
                "letter": "P",
                "label": "实验玩家型",
                "core": "护肤像开放世界探索",
                "signals": [
                    "SKU 数量爆炸",
                    "routine 随机、爱尝鲜",
                    "功能重叠、品类冗余",
                    "混乱摆放、切换频繁",
                ],
                "vibe": "拥有六瓶功能相同的精华。",
            },
            "J": {
                "letter": "J",
                "label": "秩序管理型",
                "core": "routine 具有稳定秩序",
                "signals": [
                    "routine 稳定、复购固定品",
                    "分类明确、摆放整齐",
                    "品类分工清晰、inventory 可控",
                ],
                "vibe": "把面霜库存当ERP系统管理。",
            },
        },
    },
}


def pole_for_letter(axis_key: str, letter: str) -> PoleDef:
    axis = DIMENSIONS[axis_key]
    pole = axis["poles"].get(letter.upper())
    if not pole:
        raise ValueError(f"Invalid letter {letter} for axis {axis_key}")
    return pole


def letters_from_code(code: str) -> dict[str, str]:
    code = code.upper()
    if len(code) != 4:
        raise ValueError("mbtiCode must be 4 letters")
    return {axis: code[i] for i, axis in enumerate(AXIS_ORDER)}


def build_prompt_rubric() -> str:
    """压缩版判定 rubric，注入 system prompt。"""
    lines = [
        "═══════════════════════════════════════",
        "MBTI 判定依据（INTERNAL · 必须按此四维独立打分后再拼 mbtiCode）",
        "═══════════════════════════════════════",
        "",
        "流程：逐维观察图片 → 选 E/I、N/S、F/T、P/J → 四字母拼接成 mbtiCode。",
        "mbtiLabel 需呼应四维气质，可创意命名（如「买手店运维型」），不要照搬标准 MBTI 中文名。",
        "",
    ]
    for axis_key in AXIS_ORDER:
        axis = DIMENSIONS[axis_key]
        lines.append(f"## {axis_key[0]}/{axis_key[1]} — {axis['name']}")
        for letter in axis_key:
            p = axis["poles"][letter]
            signals = "、".join(p["signals"][:4])
            lines.append(f"- {letter} {p['label']}：{p['core']}。signal：{signals}。气质：{p['vibe']}")
        lines.append("")
    lines.extend(
        [
            "dimensions 必须输出 4 条，顺序固定 EI→NS→FT→PJ，letter 必须与 mbtiCode 对应位一致。",
            "每条 reason ≤20 字，写从图片看到的具体依据（品牌/包装/摆放/品类），不要推测开罐或用量。",
            "",
        ]
    )
    return "\n".join(lines)
