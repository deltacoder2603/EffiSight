/**
 * Downloads and copies every runtime the website needs so conversion
 * stays fully local. Run: npm run vendor
 */
import { createWriteStream, existsSync, mkdirSync, copyFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const vendor = join(root, "public", "vendor");

function ensureDir(path) {
  mkdirSync(path, { recursive: true });
}

function copyDirFiles(from, to, predicate = () => true) {
  ensureDir(to);
  for (const name of readdirSync(from)) {
    const src = join(from, name);
    if (!statSync(src).isFile()) continue;
    if (!predicate(name)) continue;
    copyFileSync(src, join(to, name));
    console.log(`copied ${name}`);
  }
}

async function download(url, dest) {
  if (existsSync(dest) && statSync(dest).size > 1024) {
    console.log(`exists ${dest}`);
    return;
  }
  ensureDir(dirname(dest));
  console.log(`download ${url}`);
  const response = await fetch(url, { redirect: "follow" });
  if (!response.ok) {
    throw new Error(`Failed ${response.status} for ${url}`);
  }
  await pipeline(response.body, createWriteStream(dest));
  console.log(`saved ${dest} (${statSync(dest).size} bytes)`);
}

async function main() {
  ensureDir(vendor);

  const tesseractDist = dirname(require.resolve("tesseract.js/dist/tesseract.min.js"));
  const tesseractCore = dirname(require.resolve("tesseract.js-core/tesseract-core.wasm.js"));
  copyDirFiles(tesseractDist, join(vendor, "tesseract"), (name) =>
    ["tesseract.min.js", "worker.min.js"].includes(name)
  );
  copyDirFiles(tesseractCore, join(vendor, "tesseract", "core"), (name) =>
    name.startsWith("tesseract-core-lstm") || name.startsWith("tesseract-core-simd-lstm")
  );

  await download(
    "https://github.com/tesseract-ocr/tessdata_fast/raw/main/eng.traineddata",
    join(vendor, "tessdata", "eng.traineddata")
  );

  const opencvSrc = join(root, "node_modules", "@techstark", "opencv-js", "dist", "opencv.js");
  ensureDir(join(vendor, "opencv"));
  copyFileSync(opencvSrc, join(vendor, "opencv", "opencv.js"));
  console.log("copied opencv.js");

  const ortDist = join(root, "node_modules", "onnxruntime-web", "dist");
  const ortOut = join(vendor, "onnxruntime");
  copyDirFiles(ortDist, ortOut, (name) =>
    name === "ort.wasm.min.js" ||
    name === "ort-wasm-simd-threaded.mjs" ||
    name === "ort-wasm-simd-threaded.wasm"
  );

  await download(
    "https://huggingface.co/webml/yolov8n/resolve/main/onnx/yolov8n.onnx",
    join(vendor, "models", "yolov8n.onnx")
  );

  console.log("Vendor assets ready.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
