/**
 * Phase 2: find salient visual regions and describe their shape.
 * Regions are geometric observations. They are not given invented object names.
 */
import { loadOpenCv } from "./opencv-loader.js";
import { regionColor } from "./colors.js";

export async function extractRegions(canvas, mode) {
  try {
    const cv = await loadOpenCv();
    return regionsFromOpenCv(cv, canvas, mode);
  } catch (error) {
    return {
      engine: "canvas-fallback",
      warning: `OpenCV unavailable (${error.message}). Used contrast-grid regions instead.`,
      regions: regionsFromCanvas(canvas, mode),
    };
  }
}

function regionsFromOpenCv(cv, canvas, mode) {
  const src = cv.imread(canvas);
  const gray = new cv.Mat();
  const blur = new cv.Mat();
  const edges = new cv.Mat();
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();

  try {
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, blur, new cv.Size(5, 5), 0);
    cv.Canny(blur, edges, 40, 120);

    const binary = new cv.Mat();
    cv.threshold(blur, binary, 0, 255, cv.THRESH_BINARY + cv.THRESH_OTSU);
    const binaryContours = new cv.MatVector();
    const binaryHierarchy = new cv.Mat();
    cv.findContours(edges, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
    cv.findContours(binary, binaryContours, binaryHierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

    const minArea = canvas.width * canvas.height * (mode === "compact" ? 0.007 : 0.006);
    const maxRegions = mode === "compact" ? 8 : 16;
    const found = [
      ...collectContours(cv, contours, canvas, minArea),
      ...collectContours(cv, binaryContours, canvas, minArea),
      ...colorBlocks(canvas, mode),
    ].filter((region) => region.area_pct <= 65);
    binary.delete();
    binaryContours.delete();
    binaryHierarchy.delete();

    const regions = dedupeRegions(found)
      .sort((a, b) => b.area_pct - a.area_pct)
      .slice(0, maxRegions)
      .map((region, index) => ({ ...region, id: `r${index + 1}` }));

    return { engine: "opencv", warning: null, regions };
  } finally {
    src.delete();
    gray.delete();
    blur.delete();
    edges.delete();
    contours.delete();
    hierarchy.delete();
  }
}

function regionsFromCanvas(canvas, mode) {
  const cols = 8;
  const rows = 8;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const cellW = canvas.width / cols;
  const cellH = canvas.height / rows;
  const hot = [];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = Math.floor(col * cellW);
      const y = Math.floor(row * cellH);
      const w = Math.max(1, Math.floor(cellW));
      const h = Math.max(1, Math.floor(cellH));
      const data = ctx.getImageData(x, y, w, h).data;
      if (variance(data) > 900) hot.push({ col, row });
    }
  }

  const merged = mergeCells(hot);
  const maxRegions = mode === "compact" ? 6 : 12;
  return merged.slice(0, maxRegions).map((cell, index) => {
    const box = [
      round((cell.col / cols) * 100, 1),
      round((cell.row / rows) * 100, 1),
      round((cell.w / cols) * 100, 1),
      round((cell.h / rows) * 100, 1),
    ];
    return {
      id: `r${index + 1}`,
      kind: "region",
      shape: "salient block",
      box,
      area_pct: round(box[2] * box[3] / 100, 1),
      color: regionColor(canvas, box),
    };
  });
}

function colorBlocks(canvas, mode) {
  const scale = 80 / canvas.width;
  const width = 80;
  const height = Math.max(1, Math.round(canvas.height * scale));
  const small = document.createElement("canvas");
  small.width = width;
  small.height = height;
  const ctx = small.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0, width, height);
  const data = ctx.getImageData(0, 0, width, height).data;
  const visited = new Uint8Array(width * height);
  const minArea = width * height * (mode === "compact" ? 0.008 : 0.015);
  const blocks = [];

  const colorAt = (index) => {
    const offset = index * 4;
    return [data[offset], data[offset + 1], data[offset + 2]];
  };
  const similar = (a, b) =>
    Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 48;

  for (let start = 0; start < width * height; start += 1) {
    if (visited[start]) continue;
    const target = colorAt(start);
    const queue = [start];
    visited[start] = 1;
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    let count = 0;
    while (queue.length) {
      const index = queue.pop();
      const x = index % width;
      const y = Math.floor(index / width);
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      count += 1;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const next = ny * width + nx;
        if (visited[next] || !similar(target, colorAt(next))) continue;
        visited[next] = 1;
        queue.push(next);
      }
    }
    if (count < minArea) continue;
    const box = [
      round((minX / width) * 100, 1),
      round((minY / height) * 100, 1),
      round(((maxX - minX + 1) / width) * 100, 1),
      round(((maxY - minY + 1) / height) * 100, 1),
    ];
    if (box[2] > 98 && box[3] > 98) continue;
    blocks.push({
      id: "",
      kind: "region",
      shape: box[2] / Math.max(1, box[3]) > 3 || box[3] / Math.max(1, box[2]) > 3 ? "elongated" : "rectangular",
      box,
      area_pct: round((count / (width * height)) * 100, 1),
      color: regionColor(canvas, box),
    });
  }
  return blocks;
}

function collectContours(cv, contours, canvas, minArea) {
  const found = [];
  for (let i = 0; i < contours.size(); i += 1) {
    const contour = contours.get(i);
    const area = cv.contourArea(contour);
    const rect = cv.boundingRect(contour);
    const boxArea = rect.width * rect.height;
    if (area < minArea && boxArea < minArea) {
      contour.delete();
      continue;
    }
    if (rect.width >= canvas.width * 0.98 && rect.height >= canvas.height * 0.98) {
      contour.delete();
      continue;
    }
    const peri = cv.arcLength(contour, true);
    const approx = new cv.Mat();
    cv.approxPolyDP(contour, approx, 0.03 * peri, true);
    const box = [
      round((rect.x / canvas.width) * 100, 1),
      round((rect.y / canvas.height) * 100, 1),
      round((rect.width / canvas.width) * 100, 1),
      round((rect.height / canvas.height) * 100, 1),
    ];
    found.push({
      id: "",
      kind: "region",
      shape: describeShape(approx.rows, Math.max(area, boxArea * 0.6), peri, rect),
      box,
      area_pct: round((Math.max(area, boxArea * 0.5) / (canvas.width * canvas.height)) * 100, 1),
      color: regionColor(canvas, box),
    });
    approx.delete();
    contour.delete();
  }
  return found;
}

function dedupeRegions(regions) {
  const kept = [];
  for (const region of regions.sort((a, b) => b.area_pct - a.area_pct)) {
    const duplicate = kept.some((item) => boxIou(item.box, region.box) > 0.7);
    if (!duplicate) kept.push(region);
  }
  return kept;
}

function boxIou(a, b) {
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

function describeShape(vertices, area, peri, rect) {
  const circularity = peri > 0 ? (4 * Math.PI * area) / (peri * peri) : 0;
  const aspect = rect.width / Math.max(1, rect.height);
  if (circularity > 0.75) return "circular";
  if (vertices === 3) return "triangular";
  if (vertices === 4 && aspect > 0.8 && aspect < 1.25) return "square-like";
  if (vertices === 4) return "rectangular";
  if (aspect > 3 || aspect < 0.33) return "elongated";
  return "irregular";
}

function variance(data) {
  let sum = 0;
  let sumSq = 0;
  let n = 0;
  for (let i = 0; i < data.length; i += 16) {
    const y = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    sum += y;
    sumSq += y * y;
    n += 1;
  }
  if (!n) return 0;
  const mean = sum / n;
  return sumSq / n - mean * mean;
}

function mergeCells(cells) {
  const used = new Set();
  const groups = [];
  const key = (c, r) => `${c},${r}`;
  const lookup = new Set(cells.map((cell) => key(cell.col, cell.row)));

  for (const cell of cells) {
    const start = key(cell.col, cell.row);
    if (used.has(start)) continue;
    const queue = [cell];
    used.add(start);
    let minC = cell.col;
    let maxC = cell.col;
    let minR = cell.row;
    let maxR = cell.row;
    while (queue.length) {
      const current = queue.pop();
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nc = current.col + dc;
        const nr = current.row + dr;
        const id = key(nc, nr);
        if (!lookup.has(id) || used.has(id)) continue;
        used.add(id);
        queue.push({ col: nc, row: nr });
        minC = Math.min(minC, nc);
        maxC = Math.max(maxC, nc);
        minR = Math.min(minR, nr);
        maxR = Math.max(maxR, nr);
      }
    }
    groups.push({ col: minC, row: minR, w: maxC - minC + 1, h: maxR - minR + 1 });
  }

  return groups.sort((a, b) => b.w * b.h - a.w * a.h);
}

function round(value, digits) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
