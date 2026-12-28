/**
 * Phase 2: extract a small palette and name colors in plain language.
 * Named colors are more useful to a text-only LLM than raw RGB dumps.
 */
const NAMED = [
  ["black", 0, 0, 0],
  ["white", 255, 255, 255],
  ["gray", 128, 128, 128],
  ["red", 200, 40, 40],
  ["orange", 230, 130, 40],
  ["yellow", 230, 210, 50],
  ["green", 50, 150, 70],
  ["teal", 30, 150, 150],
  ["blue", 40, 90, 190],
  ["navy", 20, 35, 80],
  ["purple", 120, 60, 160],
  ["pink", 220, 120, 160],
  ["brown", 120, 75, 45],
  ["beige", 220, 205, 170],
];

export function extractPalette(canvas, maxColors = 6) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const { width, height } = canvas;
  const sample = ctx.getImageData(0, 0, width, height).data;
  const buckets = new Map();
  const step = Math.max(1, Math.floor((width * height) / 4000));

  for (let i = 0; i < width * height; i += step) {
    const offset = i * 4;
    if (sample[offset + 3] < 20) continue;
    const r = sample[offset] >> 4;
    const g = sample[offset + 1] >> 4;
    const b = sample[offset + 2] >> 4;
    const key = `${r},${g},${b}`;
    const current = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0 };
    current.n += 1;
    current.r += sample[offset];
    current.g += sample[offset + 1];
    current.b += sample[offset + 2];
    buckets.set(key, current);
  }

  return [...buckets.values()]
    .sort((a, b) => b.n - a.n)
    .slice(0, maxColors)
    .map((bucket) => {
      const r = Math.round(bucket.r / bucket.n);
      const g = Math.round(bucket.g / bucket.n);
      const b = Math.round(bucket.b / bucket.n);
      return {
        name: nameColor(r, g, b),
        hex: toHex(r, g, b),
        share: round(bucket.n / Math.max(1, [...buckets.values()].reduce((s, x) => s + x.n, 0)), 3),
      };
    });
}

export function regionColor(canvas, boxPct) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const x = Math.round((boxPct[0] / 100) * canvas.width);
  const y = Math.round((boxPct[1] / 100) * canvas.height);
  const w = Math.max(1, Math.round((boxPct[2] / 100) * canvas.width));
  const h = Math.max(1, Math.round((boxPct[3] / 100) * canvas.height));
  const data = ctx.getImageData(
    clamp(x, 0, canvas.width - 1),
    clamp(y, 0, canvas.height - 1),
    Math.min(w, canvas.width - x),
    Math.min(h, canvas.height - y)
  ).data;

  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let i = 0; i < data.length; i += 16) {
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
    n += 1;
  }
  if (!n) return { name: "unknown", hex: "#000000" };
  r = Math.round(r / n);
  g = Math.round(g / n);
  b = Math.round(b / n);
  return { name: nameColor(r, g, b), hex: toHex(r, g, b) };
}

export function nameColor(r, g, b) {
  let best = NAMED[0];
  let bestDist = Infinity;
  for (const entry of NAMED) {
    const dist = (r - entry[1]) ** 2 + (g - entry[2]) ** 2 + (b - entry[3]) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = entry;
    }
  }
  return best[0];
}

function toHex(r, g, b) {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function round(value, digits) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
