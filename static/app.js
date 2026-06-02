const MBTI_AXIS_ORDER = ["EI", "NS", "FT", "PJ"];

const MBTI_AXIS_META = {
  EI: {
    name: "护肤表达欲",
    E: { label: "外显型", vibe: "浴室像买手店。" },
    I: { label: "内隐型", vibe: "护肤像IT运维。" },
  },
  NS: {
    name: "护肤价值观",
    N: { label: "幻想驱动型", vibe: "相信精华水拥有精神疗愈能力。" },
    S: { label: "结果驱动型", vibe: "护肤像材料工程学。" },
  },
  FT: {
    name: "决策机制",
    F: { label: "情绪流动型", vibe: "被小红书精准脑控。" },
    T: { label: "体系构建型", vibe: "把护肤当系统架构设计。" },
  },
  PJ: {
    name: "routine稳定性",
    P: { label: "实验玩家型", vibe: "拥有六瓶功能相同的精华。" },
    J: { label: "秩序管理型", vibe: "把面霜库存当ERP系统管理。" },
  },
};

const BLOCK = {
  A: [" ███ ", "█   █", "█████", "█   █", "█   █"],
  B: ["████ ", "█   █", "████ ", "█   █", "████ "],
  C: [" ████", "█    ", "█    ", "█    ", " ████"],
  D: ["████ ", "█   █", "█   █", "█   █", "████ "],
  E: ["█████", "█    ", "████ ", "█    ", "█████"],
  F: ["█████", "█    ", "████ ", "█    ", "█    "],
  G: [" ████", "█    ", "█  ██", "█   █", " ████"],
  H: ["█   █", "█   █", "█████", "█   █", "█   █"],
  I: [" ███ ", "  █  ", "  █  ", "  █  ", " ███ "],
  J: ["  ███", "    █", "    █", "█   █", " ███ "],
  K: ["█   █", "█  █ ", "███  ", "█  █ ", "█   █"],
  L: ["█    ", "█    ", "█    ", "█    ", "█████"],
  M: ["█   █", "██ ██", "█ █ █", "█   █", "█   █"],
  N: ["█   █", "██  █", "█ █ █", "█  ██", "█   █"],
  O: [" ███ ", "█   █", "█   █", "█   █", " ███ "],
  P: ["████ ", "█   █", "████ ", "█    ", "█    "],
  Q: [" ███ ", "█   █", "█   █", "█  ██", " ████"],
  R: ["████ ", "█   █", "████ ", "█  █ ", "█   █"],
  S: [" ████", "█    ", " ███ ", "    █", "████ "],
  T: ["█████", "  █  ", "  █  ", "  █  ", "  █  "],
  U: ["█   █", "█   █", "█   █", "█   █", " ███ "],
  V: ["█   █", "█   █", "█   █", " █ █ ", "  █  "],
  W: ["█   █", "█   █", "█ █ █", "██ ██", "█   █"],
  X: ["█   █", " █ █ ", "  █  ", " █ █ ", "█   █"],
  Y: ["█   █", " █ █ ", "  █  ", "  █  ", "  █  "],
  Z: ["█████", "   █ ", "  █  ", " █   ", "█████"],
};

const BOOT_DONE = [
  { tag: "BOOT", text: "skin/os · v0.4.2-unstable" },
  { tag: "OK", text: "加载消费心理学权重" },
  { tag: "OK", text: "注入小红书语料（截断）" },
  { tag: "OK", text: "同步趋势图谱" },
  { tag: "OK", text: "初始化审美模块" },
];

const BOOT_PENDING = [
  "索引包装美学特征",
  "计算品牌迷信度",
  "扫描配方冲突层",
  "分析跟风下单痕迹",
  "扫描消费病灶",
  "写入人格诊断缓存",
];

const fileInput = document.getElementById("file-input");
const dropzone = document.getElementById("dropzone");
const dropzoneInner = document.getElementById("dropzone-inner");
const preview = document.getElementById("preview");
const evidenceStage = document.getElementById("evidence-stage");
const evidencePrompt = document.getElementById("evidence-prompt");
const statusLabel = document.getElementById("status-label");
const scanTerminal = document.getElementById("scan-terminal");
const scanOverlay = document.getElementById("scan-overlay");
const scanPct = document.getElementById("scan-pct");
const scanBarFill = document.getElementById("scan-bar-fill");
const bootLog = document.getElementById("boot-log");
const diagnosis = document.getElementById("diagnosis");
const shareViewport = document.getElementById("share-viewport");
const actionBar = document.getElementById("action-bar");
const errorBox = document.getElementById("error");
const copyBtn = document.getElementById("copy-btn");
const rescanBtn = document.getElementById("rescan-btn");

let busy = false;
let lastDiagnosis = null;
let uiState = "idle";
let scanTimer = null;
let bootTimer = null;
let scanStartTime = 0;
let pendingIdx = 0;

function $(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`页面元素缺失: #${id}，请强制刷新`);
  return el;
}

function fitCompletePhoto() {
  if (uiState !== "complete" || !preview?.src || preview.classList.contains("hidden")) {
    return;
  }

  const apply = () => {
    const nw = preview.naturalWidth;
    const nh = preview.naturalHeight;
    if (!nw || !nh) return;

    const frameW = shareViewport?.clientWidth || preview.parentElement?.clientWidth || window.innerWidth;
    const isDesktop = window.matchMedia("(min-width: 640px)").matches;
    const maxH = isDesktop ? Math.min(window.innerHeight * 0.32, 260) : Math.min(window.innerHeight * 0.26, 168);
    const ratio = nh / nw;
    const naturalH = frameW * ratio;
    const h = Math.round(Math.min(maxH, naturalH));
    dropzone.style.height = `${Math.max(64, h + 12)}px`;
  };

  if (preview.complete && preview.naturalWidth) {
    apply();
  } else {
    preview.onload = () => {
      apply();
      preview.onload = null;
    };
  }
}

function setUiState(state) {
  uiState = state;
  document.body.classList.toggle("is-complete", state === "complete");
  evidenceStage?.classList.toggle("has-photo", state !== "idle");
  evidenceStage?.classList.toggle("is-compact", state === "complete");
  dropzone?.classList.toggle("is-scanning", state === "scanning");
  scanTerminal?.classList.toggle("hidden", state !== "scanning");
  scanOverlay?.classList.toggle("hidden", state !== "scanning");
  diagnosis?.classList.toggle("hidden", state !== "complete");
  actionBar?.classList.toggle("hidden", state !== "complete");
  if (state === "complete") {
    requestAnimationFrame(fitCompletePhoto);
  }
}

function setEvidenceBar(prompt, status, scanning = false) {
  if (evidencePrompt) evidencePrompt.textContent = prompt;
  if (statusLabel) {
    statusLabel.textContent = status;
    statusLabel.classList.toggle("scanning", scanning);
  }
}

function showError(message) {
  errorBox.textContent = `[错误] ${message}`;
  errorBox.classList.remove("hidden");
}

function hideError() {
  errorBox.classList.add("hidden");
}

function parseErrorDetail(body) {
  if (!body?.detail) return "分析失败，系统拒绝背锅。";
  if (typeof body.detail === "string") return body.detail;
  if (Array.isArray(body.detail)) {
    return body.detail.map((item) => item.msg || String(item)).join("；");
  }
  return String(body.detail);
}

function isAllowedImage(file) {
  if (/^image\/(jpeg|png|webp)$/.test(file.type)) return true;
  const ext = file.name.split(".").pop()?.toLowerCase();
  return ["jpg", "jpeg", "png", "webp"].includes(ext || "");
}

function renderBootLine(tag, text, type) {
  const line = document.createElement("div");
  line.className = `boot-line boot-line--${type}`;
  line.innerHTML = `<span class="boot-tag">[${tag}]</span><span class="boot-text">${text}</span>`;
  if (type === "pending") {
    line.innerHTML += `<span class="boot-cursor">█</span>`;
  }
  return line;
}

let bootFinished = false;

function renderBootLog() {
  if (!bootLog) return;
  bootLog.innerHTML = "";

  BOOT_DONE.forEach((item) => {
    bootLog.appendChild(renderBootLine(item.tag, item.text, "ok"));
  });

  if (bootFinished) {
    BOOT_PENDING.forEach((text) => {
      bootLog.appendChild(renderBootLine("OK", text, "ok"));
    });
    bootLog.appendChild(renderBootLine("!!", "integrity check: COMPROMISED", "error"));
    return;
  }

  for (let i = 0; i < pendingIdx; i++) {
    bootLog.appendChild(renderBootLine("OK", BOOT_PENDING[i], "ok"));
  }
  bootLog.appendChild(
    renderBootLine("..", BOOT_PENDING[pendingIdx], "pending")
  );
}

function startBootLog() {
  bootFinished = false;
  pendingIdx = 0;
  renderBootLog();

  bootTimer = setInterval(() => {
    pendingIdx = (pendingIdx + 1) % BOOT_PENDING.length;
    renderBootLog();
  }, 1800);
}

function stopBootLog() {
  if (bootTimer) {
    clearInterval(bootTimer);
    bootTimer = null;
  }
  bootFinished = true;
  renderBootLog();
}

function startScanAnimation() {
  stopScanAnimation(false);
  setUiState("scanning");
  setEvidenceBar("> 正在解析罪证", "扫描中…", true);
  scanStartTime = Date.now();
  startBootLog();

  let pct = 0;
  const tick = () => {
    const elapsed = Date.now() - scanStartTime;
    const target = Math.min(96, 12 * Math.log1p(elapsed / 800) + elapsed / 350);
    pct += (target - pct) * 0.15;
    const display = Math.floor(Math.max(pct, 0));
    if (scanPct) scanPct.textContent = `${display}%`;
    if (scanBarFill) scanBarFill.style.width = `${display}%`;
  };

  tick();
  scanTimer = setInterval(tick, 120);
  if (scanPct) scanPct.textContent = "0%";
  if (scanBarFill) scanBarFill.style.width = "0%";
}

function finishScanAnimation() {
  if (scanPct) scanPct.textContent = "100%";
  if (scanBarFill) scanBarFill.style.width = "100%";
  stopBootLog();
}

function stopScanAnimation() {
  if (scanTimer) {
    clearInterval(scanTimer);
    scanTimer = null;
  }
  stopBootLog();
}

function renderAsciiBanner(code) {
  const letters = code.toUpperCase().split("").slice(0, 4);
  const rows = ["", "", "", "", ""];
  for (const ch of letters) {
    const block = BLOCK[ch] || [" ??? ", " ??? ", " ??? ", " ??? ", " ??? "];
    for (let i = 0; i < 5; i++) {
      rows[i] += (block[i] || "     ") + "  ";
    }
  }
  return rows.join("\n");
}

function renderAsciiBox() {
  return [
    "+────────────────────────────────────+",
    "|  △ AI_DIAGNOSIS // INTEGRITY: LOST  |",
    "+────────────────────────────────────+",
  ].join("\n");
}

function isMetricCritical(metric, value) {
  if (metric.critical) return true;
  return value >= 85;
}

function buildMetricBar(filled, total) {
  return "█".repeat(filled) + "░".repeat(Math.max(0, total - filled));
}

function renderMetricRow(metric, animate = false) {
  const value = metric.value ?? 0;
  const critical = isMetricCritical(metric, value);
  const barLen = 24;
  const row = document.createElement("div");
  row.className = `metric-row${critical ? " critical" : ""}`;

  const suffix = critical ? " (CRITICAL)" : "";
  row.innerHTML = `
    <div class="metric-row-head">
      <span class="metric-row-name">[ ${metric.name} ]</span>
      <span class="metric-row-val" data-target="${value}">0%${suffix}</span>
    </div>
    <div class="metric-row-bar" aria-hidden="true" data-target="${value}">${buildMetricBar(0, barLen)}</div>
  `;

  if (animate) {
    requestAnimationFrame(() => {
      const valEl = row.querySelector(".metric-row-val");
      const barEl = row.querySelector(".metric-row-bar");
      const filled = Math.round((value / 100) * barLen);
      let current = 0;
      const step = Math.max(1, Math.ceil(value / 28));
      const anim = setInterval(() => {
        current = Math.min(value, current + step);
        const f = Math.round((current / 100) * barLen);
        if (valEl) valEl.textContent = `${current}%${suffix}`;
        if (barEl) barEl.textContent = buildMetricBar(f, barLen);
        if (current >= value) clearInterval(anim);
      }, 35);
    });
  } else {
    const filled = Math.round((value / 100) * barLen);
    row.querySelector(".metric-row-val").textContent = `${value}%${suffix}`;
    row.querySelector(".metric-row-bar").textContent = buildMetricBar(filled, barLen);
  }

  return row;
}

function formatParagraphs(text) {
  const parts = String(text)
    .split(/(?<=[。！？!?\n])\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length <= 1) return `<p>${text}</p>`;
  return parts.map((p) => `<p>${p}</p>`).join("");
}

function formatReportDate() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())}`;
}

function normalizeDimensions(raw, code) {
  if (Array.isArray(raw?.dimensions) && raw.dimensions.length === 4) {
    return raw.dimensions.map((item, i) => {
      const axis = String(item?.axis || MBTI_AXIS_ORDER[i]).toUpperCase();
      const letter = String(item?.letter || code[i] || "?").toUpperCase();
      const meta = MBTI_AXIS_META[axis]?.[letter] || {};
      return {
        axis,
        letter,
        label: item?.label || meta.label || letter,
        vibe: item?.vibe || meta.vibe || "",
        reason: String(item?.reason || "").trim(),
      };
    });
  }

  return MBTI_AXIS_ORDER.map((axis, i) => {
    const letter = code[i] || "?";
    const meta = MBTI_AXIS_META[axis]?.[letter] || {};
    return {
      axis,
      letter,
      label: meta.label || letter,
      vibe: meta.vibe || "",
      reason: "",
    };
  });
}

function normalizeMetrics(raw) {
  const LEGACY = {
    brand: "品牌迷信度",
    conflict: "配方冲突率",
    herd: "跟风下单率",
    absorption: "囤货溢出系数",
  };

  if (Array.isArray(raw?.metrics) && raw.metrics.length >= 4) {
    return raw.metrics.slice(0, 4).map((item, i) => {
      const value = Math.max(0, Math.min(100, Number(item?.value) || 0));
      return {
        name: String(item?.name || item?.label || `指标${i + 1}`).trim(),
        value,
        critical: item?.critical != null ? Boolean(item.critical) : value >= 85,
      };
    });
  }

  if (raw?.metrics && typeof raw.metrics === "object" && !Array.isArray(raw.metrics)) {
    return Object.entries(raw.metrics)
      .slice(0, 4)
      .map(([key, value]) => {
        const val = Math.max(0, Math.min(100, Number(value) || 0));
        return {
          name: LEGACY[key] || String(key),
          value: val,
          critical: val >= 85,
        };
      });
  }

  return [
    { name: "品牌迷信度", value: 50, critical: false },
    { name: "配方冲突率", value: 50, critical: false },
    { name: "跟风下单率", value: 50, critical: false },
    { name: "囤货溢出系数", value: 50, critical: false },
  ];
}

function normalizeDiagnosis(raw) {
  const code = String(raw?.mbtiCode || raw?.classificationCode || "ESTJ")
    .replace(/[^a-zA-Z]/g, "")
    .slice(0, 4)
    .toUpperCase()
    .padEnd(4, "X");

  return {
    mbtiCode: code,
    mbtiLabel: raw?.mbtiLabel || raw?.classificationLabel || "未知护肤型",
    tagline: raw?.tagline || raw?.headline || "#待解码",
    dimensions: normalizeDimensions(raw, code),
    metrics: normalizeMetrics(raw),
    toxicTrait: raw?.toxicTrait || "系统拒绝补充 toxic 特质。",
  };
}

function buildPlainTextReport(data) {
  const lines = [
    "AI 护肤人格诊断报告",
    `日期: ${formatReportDate()}`,
    `MBTI: ${data.mbtiCode} · ${data.mbtiLabel}`,
    data.tagline,
    "",
    ">> 判定依据",
  ];
  data.dimensions.forEach((d) => {
    const axisName = MBTI_AXIS_META[d.axis]?.name || d.axis;
    lines.push(`${d.letter} ${d.label}（${axisName}）· ${d.vibe}${d.reason ? ` · ${d.reason}` : ""}`);
  });
  lines.push("", ">> 消费病灶扫描");
  data.metrics.forEach((m) => {
    lines.push(`[ ${m.name} ] ${m.value}%${m.critical ? " (CRITICAL)" : ""}`);
  });
  lines.push("", ">> 致命缺点", data.toxicTrait);
  return lines.join("\n");
}

function revealSections() {
  const sections = diagnosis.querySelectorAll(".reveal-section");
  sections.forEach((el, i) => {
    el.classList.remove("is-visible");
    el.style.animationDelay = `${i * 0.12}s`;
    requestAnimationFrame(() => el.classList.add("is-visible"));
  });
}

function renderDimensions(dimensions) {
  const el = $("mbti-dimensions");
  el.innerHTML = "";
  dimensions.forEach((dim) => {
    const axisName = MBTI_AXIS_META[dim.axis]?.name || dim.axis;
    const row = document.createElement("div");
    row.className = "mbti-dim-row";
    row.innerHTML = `
      <div class="mbti-dim-head">
        <span class="mbti-dim-letter">${dim.letter}</span>
        <span class="mbti-dim-label">${dim.label}</span>
        <span class="mbti-dim-axis">${axisName}</span>
      </div>
      <div class="mbti-dim-vibe">${dim.vibe}</div>
      ${dim.reason ? `<div class="mbti-dim-reason">↳ ${dim.reason}</div>` : ""}
    `;
    el.appendChild(row);
  });
}

function renderDiagnosis(raw) {
  const data = normalizeDiagnosis(raw);
  lastDiagnosis = data;

  $("ascii-box").textContent = renderAsciiBox();
  $("report-date").textContent = formatReportDate();
  $("report-ascii").textContent = renderAsciiBanner(data.mbtiCode);
  $("mbti-code").textContent = data.mbtiCode;
  $("mbti-label").textContent = data.mbtiLabel;
  $("tagline").textContent = data.tagline;
  renderDimensions(data.dimensions);
  $("toxic-trait").innerHTML = formatParagraphs(data.toxicTrait);

  const metricsEl = $("report-metrics");
  metricsEl.innerHTML = "";
  data.metrics.forEach((metric, i) => {
    setTimeout(() => {
      metricsEl.appendChild(renderMetricRow(metric, true));
    }, i * 150);
  });

  setUiState("complete");
  setEvidenceBar(
    raw.cached ? "> 缓存命中" : "> 诊断完成",
    raw.cached ? "CACHE HIT" : "INTEGRITY: COMPROMISED"
  );
  fitCompletePhoto();
  revealSections();
}

function resetUpload() {
  stopScanAnimation();
  fileInput.value = "";
  preview.classList.add("hidden");
  preview.removeAttribute("src");
  preview.onload = null;
  dropzone.style.height = "";
  dropzoneInner.classList.remove("hidden");
  diagnosis.classList.add("hidden");
  if (bootLog) bootLog.innerHTML = "";
  hideError();
  setUiState("idle");
  setEvidenceBar("> 等待上传罪证", "状态：待机");
  lastDiagnosis = null;
  busy = false;
}

async function copyDiagnosis() {
  if (!lastDiagnosis) return;
  const text = buildPlainTextReport(lastDiagnosis);
  try {
    await navigator.clipboard.writeText(text);
    if (copyBtn) {
      const orig = copyBtn.textContent;
      copyBtn.textContent = "[ 已复制 ]";
      setTimeout(() => {
        copyBtn.textContent = orig;
      }, 1600);
    }
  } catch {
    showError("复制失败，请手动长按选择文本。");
  }
}

async function analyzeFile(file) {
  if (busy) return;
  if (!isAllowedImage(file)) {
    showError("格式不对，只要 jpg / png / webp。iPhone 请把相机格式设成「最兼容」。");
    return;
  }
  if (file.size > 8 * 1024 * 1024) {
    showError("图片太大了，最大 8MB。");
    return;
  }

  busy = true;
  hideError();

  const reader = new FileReader();
  reader.onload = (e) => {
    preview.src = e.target.result;
    preview.classList.remove("hidden");
    dropzoneInner.classList.add("hidden");
    startScanAnimation();
  };
  reader.readAsDataURL(file);

  const form = new FormData();
  form.append("file", file);

  const controller = new AbortController();
  const timeoutMs = 120000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      body: form,
      signal: controller.signal,
    });
    clearTimeout(timer);

    let body;
    try {
      body = await res.json();
    } catch {
      throw new Error("服务器返回了无法解析的内容。");
    }

    if (!res.ok) throw new Error(parseErrorDetail(body));

    finishScanAnimation();
    await new Promise((r) => setTimeout(r, body.cached ? 180 : 450));
    stopScanAnimation();
    renderDiagnosis(body);
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  } catch (err) {
    clearTimeout(timer);
    stopScanAnimation();
    setUiState("idle");
    preview.classList.add("hidden");
    dropzoneInner.classList.remove("hidden");
    if (err.name === "AbortError") {
      showError("扫描超时（>2分钟），模型可能在摸鱼，重试一下。");
    } else {
      showError(err.message || "未知错误");
    }
    setEvidenceBar("> 等待上传罪证", "状态：系统崩溃");
  } finally {
    busy = false;
  }
}

if (!fileInput || !dropzone || !diagnosis || !errorBox) {
  console.error("页面结构不完整，请强制刷新缓存");
} else {
  copyBtn?.addEventListener("click", copyDiagnosis);
  rescanBtn?.addEventListener("click", resetUpload);

  fileInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) analyzeFile(file);
  });

  dropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  });

  dropzone.addEventListener("dragleave", () => {
    dropzone.classList.remove("dragover");
  });

  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    const file = e.dataTransfer.files?.[0];
    if (file) analyzeFile(file);
  });

  setUiState("idle");

  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(fitCompletePhoto, 120);
  });
}
