/**
 * Phase 1: local OCR with Tesseract.js.
 * Worker, WASM core, and English trained data are loaded from the extension
 * package so no image or language file is fetched from a CDN at runtime.
 */
import { assetUrl } from "./assets.js";

let workerPromise = null;

function loadTesseractScript() {
  if (globalThis.Tesseract) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = assetUrl("vendor/tesseract/tesseract.min.js");
    script.onload = resolve;
    script.onerror = () => reject(new Error("Could not load local Tesseract.js."));
    document.head.appendChild(script);
  });
}

async function getWorker(onProgress) {
  if (!workerPromise) {
    workerPromise = (async () => {
      await loadTesseractScript();
      return Tesseract.createWorker("eng", 1, {
        workerPath: assetUrl("vendor/tesseract/worker.min.js"),
        corePath: assetUrl("vendor/tesseract/core"),
        langPath: assetUrl("vendor/tessdata"),
        workerBlobURL: false,
        gzip: false,
        cacheMethod: "none",
        logger: (message) => {
          if (message.status === "recognizing text" && onProgress) {
            onProgress(message.progress);
          }
        },
      });
    })();
  }
  return workerPromise;
}

export async function extractText(canvas, imageWidth, imageHeight, onProgress) {
  const worker = await getWorker(onProgress);
  await worker.setParameters({
    tessedit_pageseg_mode: "3",
    preserve_interword_spaces: "1",
    user_defined_dpi: "150",
  });

  const result = await worker.recognize(canvas, {}, { text: true, blocks: true });
  const page = result.data || {};
  const lines = collectLines(page.blocks, canvas.width, canvas.height);
  const fullText = lines.map((line) => line.text).join("\n") || (page.text || "").trim();

  return {
    text: fullText,
    confidence: round((page.confidence || 0) / 100, 3),
    lines,
    imageWidth,
    imageHeight,
  };
}

function collectLines(blocks, width, height) {
  const words = [];
  const fallbackLines = [];
  for (const block of blocks || []) {
    for (const paragraph of block.paragraphs || []) {
      for (const line of paragraph.lines || []) {
        const lineWords = (line.words || [])
          .map((word) => ({
            text: (word.text || "").trim(),
            conf: round((word.confidence || 0) / 100, 3),
            box: bboxToPct(word.bbox, width, height),
          }))
          .filter((word) => word.text);
        if (lineWords.length) words.push(...lineWords);
        else {
          const text = (line.text || "").replace(/\s+/g, " ").trim();
          if (text) {
            fallbackLines.push({
              text,
              conf: round((line.confidence || 0) / 100, 3),
              box: bboxToPct(line.bbox, width, height),
              words: [],
            });
          }
        }
      }
    }
  }
  if (!words.length) return fallbackLines;
  return regroupWords(words);
}

function regroupWords(words) {
  const sorted = [...words].sort((a, b) => a.box[1] - b.box[1] || a.box[0] - b.box[0]);
  const rows = [];
  for (const word of sorted) {
    const row = rows.find((candidate) => verticalOverlap(candidate.box, word.box) > 0.45);
    if (row) {
      row.words.push(word);
      row.box = unionBox(row.box, word.box);
    } else {
      rows.push({ words: [word], box: [...word.box] });
    }
  }

  return rows.flatMap((row) => splitRowByGaps(row.words)).map((group) => {
    const box = group.reduce((acc, word) => unionBox(acc, word.box), [...group[0].box]);
    return {
      text: group.map((word) => word.text).join(" "),
      conf: round(group.reduce((sum, word) => sum + word.conf, 0) / group.length, 3),
      box,
      words: group,
    };
  });
}

function splitRowByGaps(words) {
  const ordered = [...words].sort((a, b) => a.box[0] - b.box[0]);
  const heights = ordered.map((word) => word.box[3]).sort((a, b) => a - b);
  const medianHeight = heights[Math.floor(heights.length / 2)] || 2;
  const groups = [[ordered[0]]];
  for (let i = 1; i < ordered.length; i += 1) {
    const prev = ordered[i - 1];
    const gap = ordered[i].box[0] - (prev.box[0] + prev.box[2]);
    if (gap > Math.max(3.5, medianHeight * 1.8)) groups.push([ordered[i]]);
    else groups[groups.length - 1].push(ordered[i]);
  }
  return groups;
}

function verticalOverlap(a, b) {
  const top = Math.max(a[1], b[1]);
  const bottom = Math.min(a[1] + a[3], b[1] + b[3]);
  const overlap = Math.max(0, bottom - top);
  return overlap / Math.max(0.1, Math.min(a[3], b[3]));
}

function unionBox(a, b) {
  const x = Math.min(a[0], b[0]);
  const y = Math.min(a[1], b[1]);
  const r = Math.max(a[0] + a[2], b[0] + b[2]);
  const btm = Math.max(a[1] + a[3], b[1] + b[3]);
  return [round(x, 1), round(y, 1), round(r - x, 1), round(btm - y, 1)];
}

function bboxToPct(bbox, width, height) {
  if (!bbox) return [0, 0, 0, 0];
  const x = (bbox.x0 / width) * 100;
  const y = (bbox.y0 / height) * 100;
  const w = ((bbox.x1 - bbox.x0) / width) * 100;
  const h = ((bbox.y1 - bbox.y0) / height) * 100;
  return [round(x, 1), round(y, 1), round(w, 1), round(h, 1)];
}

function round(value, digits) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
