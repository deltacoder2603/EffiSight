/**
 * Phase 2: local object detection with YOLOv8n on ONNX Runtime Web.
 * Labels are emitted only when the model confidence clears the mode threshold.
 * If the model cannot load, detection is skipped and the rest of the pipeline continues.
 */
import { assetUrl } from "./assets.js";
import { regionColor } from "./colors.js";

const COCO_LABELS = [
  "person", "bicycle", "car", "motorcycle", "airplane", "bus", "train", "truck", "boat",
  "traffic light", "fire hydrant", "stop sign", "parking meter", "bench", "bird", "cat",
  "dog", "horse", "sheep", "cow", "elephant", "bear", "zebra", "giraffe", "backpack",
  "umbrella", "handbag", "tie", "suitcase", "frisbee", "skis", "snowboard", "sports ball",
  "kite", "baseball bat", "baseball glove", "skateboard", "surfboard", "tennis racket",
  "bottle", "wine glass", "cup", "fork", "knife", "spoon", "bowl", "banana", "apple",
  "sandwich", "orange", "broccoli", "carrot", "hot dog", "pizza", "donut", "cake", "chair",
  "couch", "potted plant", "bed", "dining table", "toilet", "tv", "laptop", "mouse",
  "remote", "keyboard", "cell phone", "microwave", "oven", "toaster", "sink",
  "refrigerator", "book", "clock", "vase", "scissors", "teddy bear", "hair drier",
  "toothbrush",
];

const INPUT_SIZE = 640;
let sessionPromise = null;

function loadOrtScript() {
  if (globalThis.ort) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = assetUrl("vendor/onnxruntime/ort.wasm.min.js");
    script.onload = resolve;
    script.onerror = () => reject(new Error("Could not load local ONNX Runtime."));
    document.head.appendChild(script);
  });
}

async function getSession() {
  if (!sessionPromise) {
    sessionPromise = (async () => {
      await loadOrtScript();
      ort.env.wasm.wasmPaths = assetUrl("vendor/onnxruntime/");
      ort.env.wasm.numThreads = 1;
      return ort.InferenceSession.create(assetUrl("vendor/models/yolov8n.onnx"), {
        executionProviders: ["wasm"],
        graphOptimizationLevel: "all",
      });
    })().catch((error) => {
      sessionPromise = null;
      throw error;
    });
  }
  return sessionPromise;
}

export async function detectObjects(canvas, mode) {
  try {
    const session = await getSession();
    const threshold = mode === "compact" ? 0.5 : 0.35;
    const prepared = letterbox(canvas);
    const tensor = canvasToTensor(prepared.canvas);
    const inputName = session.inputNames[0];
    const results = await session.run({ [inputName]: tensor });
    const output = results[session.outputNames[0]];
    const detections = decodeYolo(output, prepared, canvas, threshold);
    const kept = nms(detections, 0.45).slice(0, mode === "compact" ? 8 : 16);
    return {
      engine: "yolov8n",
      warning: null,
      objects: kept.map((item, index) => ({
        id: `o${index + 1}`,
        label: item.label,
        conf: round(item.score, 3),
        box: item.box,
        color: regionColor(canvas, item.box),
      })),
    };
  } catch (error) {
    return {
      engine: "unavailable",
      warning: `Object detector unavailable (${error.message}). No object labels were invented.`,
      objects: [],
    };
  }
}

function letterbox(canvas) {
  const scale = Math.min(INPUT_SIZE / canvas.width, INPUT_SIZE / canvas.height);
  const width = Math.round(canvas.width * scale);
  const height = Math.round(canvas.height * scale);
  const dx = Math.floor((INPUT_SIZE - width) / 2);
  const dy = Math.floor((INPUT_SIZE - height) / 2);
  const out = document.createElement("canvas");
  out.width = INPUT_SIZE;
  out.height = INPUT_SIZE;
  const ctx = out.getContext("2d");
  ctx.fillStyle = "rgb(114,114,114)";
  ctx.fillRect(0, 0, INPUT_SIZE, INPUT_SIZE);
  ctx.drawImage(canvas, dx, dy, width, height);
  return { canvas: out, scale, dx, dy };
}

function canvasToTensor(canvas) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const { data } = ctx.getImageData(0, 0, INPUT_SIZE, INPUT_SIZE);
  const float = new Float32Array(3 * INPUT_SIZE * INPUT_SIZE);
  const plane = INPUT_SIZE * INPUT_SIZE;
  for (let i = 0; i < plane; i += 1) {
    float[i] = data[i * 4] / 255;
    float[plane + i] = data[i * 4 + 1] / 255;
    float[plane * 2 + i] = data[i * 4 + 2] / 255;
  }
  return new ort.Tensor("float32", float, [1, 3, INPUT_SIZE, INPUT_SIZE]);
}

function decodeYolo(output, prepared, source, threshold) {
  const data = output.data;
  const dims = output.dims;
  const detections = [];
  const attrMajor = dims[1] < dims[2];
  const count = attrMajor ? dims[2] : dims[1];
  const attrs = attrMajor ? dims[1] : dims[2];

  for (let i = 0; i < count; i += 1) {
    let best = 0;
    let bestScore = 0;
    for (let c = 0; c < 80; c += 1) {
      const score = attrMajor ? data[(4 + c) * count + i] : data[i * attrs + 4 + c];
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    if (bestScore < threshold) continue;

    const cx = attrMajor ? data[i] : data[i * attrs];
    const cy = attrMajor ? data[count + i] : data[i * attrs + 1];
    const w = attrMajor ? data[2 * count + i] : data[i * attrs + 2];
    const h = attrMajor ? data[3 * count + i] : data[i * attrs + 3];

    const x1 = (cx - w / 2 - prepared.dx) / prepared.scale;
    const y1 = (cy - h / 2 - prepared.dy) / prepared.scale;
    const x2 = (cx + w / 2 - prepared.dx) / prepared.scale;
    const y2 = (cy + h / 2 - prepared.dy) / prepared.scale;
    const box = [
      round((clamp(x1, 0, source.width) / source.width) * 100, 1),
      round((clamp(y1, 0, source.height) / source.height) * 100, 1),
      round((clamp(x2 - x1, 0, source.width) / source.width) * 100, 1),
      round((clamp(y2 - y1, 0, source.height) / source.height) * 100, 1),
    ];
    if (box[2] < 0.8 || box[3] < 0.8) continue;
    detections.push({
      label: COCO_LABELS[best] || "unknown",
      score: bestScore,
      box,
    });
  }
  return detections;
}

function nms(detections, iouThreshold) {
  const sorted = [...detections].sort((a, b) => b.score - a.score);
  const kept = [];
  for (const candidate of sorted) {
    const overlaps = kept.some(
      (item) => item.label === candidate.label && iou(item.box, candidate.box) > iouThreshold
    );
    if (!overlaps) kept.push(candidate);
  }
  return kept;
}

function iou(a, b) {
  const ax2 = a[0] + a[2];
  const ay2 = a[1] + a[3];
  const bx2 = b[0] + b[2];
  const by2 = b[1] + b[3];
  const ix = Math.max(0, Math.min(ax2, bx2) - Math.max(a[0], b[0]));
  const iy = Math.max(0, Math.min(ay2, by2) - Math.max(a[1], b[1]));
  const inter = ix * iy;
  const union = a[2] * a[3] + b[2] * b[3] - inter;
  return union > 0 ? inter / union : 0;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function round(value, digits) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
