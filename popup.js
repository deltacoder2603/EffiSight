/**
 * Popup controller: paste/upload, preview, convert, copy, and download.
 * Conversion runs in this page so OCR workers and WASM stay inside the extension.
 */
import { decodeImageFile, fileFromClipboard, isAcceptedImage } from "./src/input.js";
import { convertImage } from "./src/pipeline.js";

const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("fileInput");
const uploadBtn = document.getElementById("uploadBtn");
const convertBtn = document.getElementById("convertBtn");
const previewWrap = document.getElementById("previewWrap");
const preview = document.getElementById("preview");
const previewMeta = document.getElementById("previewMeta");
const statusBox = document.getElementById("status");
const statusBar = document.getElementById("statusBar");
const statusText = document.getElementById("statusText");
const statsBox = document.getElementById("stats");
const output = document.getElementById("output");
const copyBtn = document.getElementById("copyBtn");
const downloadBtn = document.getElementById("downloadBtn");
const errorBox = document.getElementById("error");

let currentFile = null;
let currentResult = null;
let previewUrl = null;

uploadBtn.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => {
  if (fileInput.files?.[0]) setFile(fileInput.files[0]);
});

dropzone.addEventListener("dragover", (event) => {
  event.preventDefault();
  dropzone.classList.add("dragover");
});
dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
dropzone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropzone.classList.remove("dragover");
  const file = event.dataTransfer?.files?.[0];
  if (file) setFile(file);
});

document.addEventListener("paste", (event) => {
  const file = fileFromClipboard(event);
  if (file) {
    event.preventDefault();
    setFile(file);
  }
});

convertBtn.addEventListener("click", runConvert);
copyBtn.addEventListener("click", copyOutput);
downloadBtn.addEventListener("click", downloadOutput);

async function setFile(file) {
  clearError();
  if (!isAcceptedImage(file)) {
    showError("Use a PNG, JPG, JPEG, or WebP image.");
    return;
  }

  currentFile = file;
  currentResult = null;
  output.value = "";
  copyBtn.disabled = true;
  downloadBtn.disabled = true;
  statsBox.classList.add("hidden");

  const decoded = await decodeImageFile(file);
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(file);
  preview.src = previewUrl;
  previewMeta.textContent = `${decoded.width}×${decoded.height} · ${file.type || "image"} · ${formatBytes(file.size)}`;
  previewWrap.classList.remove("hidden");
  convertBtn.disabled = false;
  decoded.bitmap.close();
}

async function runConvert() {
  if (!currentFile) return;
  clearError();
  convertBtn.disabled = true;
  statusBox.classList.remove("hidden");
  setStatus("Starting", 0.02);

  try {
    const mode = document.querySelector('input[name="mode"]:checked')?.value || "accuracy";
    currentResult = await convertImage(currentFile, mode, ({ message, progress }) => {
      setStatus(message, progress);
    });
    output.value = JSON.stringify(currentResult.representation, null, 2);
    renderStats(currentResult.stats);
    copyBtn.disabled = false;
    downloadBtn.disabled = false;
  } catch (error) {
    showError(error.message || "Conversion failed.");
  } finally {
    convertBtn.disabled = false;
  }
}

async function copyOutput() {
  if (!currentResult) return;
  await navigator.clipboard.writeText(currentResult.clipboardText);
  copyBtn.textContent = "Copied";
  setTimeout(() => {
    copyBtn.textContent = "Copy";
  }, 1200);
}

function downloadOutput() {
  if (!currentResult) return;
  const blob = new Blob([JSON.stringify(currentResult.representation, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "effisight-representation.json";
  link.click();
  URL.revokeObjectURL(url);
}

function renderStats(stats) {
  statsBox.classList.remove("hidden");
  document.getElementById("statImageTokens").textContent = stats.estimated_image_tokens;
  document.getElementById("statTextTokens").textContent = stats.estimated_text_tokens;
  document.getElementById("statRatio").textContent = `${stats.compression_ratio}×`;
  document.getElementById("statTime").textContent = `${stats.processing_ms} ms`;
  document.getElementById("statNote").textContent =
    `${formatBytes(stats.original_bytes)} original vs ${formatBytes(stats.representation_bytes)} representation. ${stats.note}`;
}

function setStatus(message, progress) {
  statusText.textContent = message;
  statusBar.style.width = `${Math.round((progress || 0) * 100)}%`;
}

function showError(message) {
  errorBox.textContent = message;
  errorBox.classList.remove("hidden");
}

function clearError() {
  errorBox.textContent = "";
  errorBox.classList.add("hidden");
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
