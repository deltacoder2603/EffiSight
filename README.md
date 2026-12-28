# EffiSight

EffiSight is a Chrome extension that converts an image into compact, structured text that ChatGPT, Claude, Gemini, or any text-only LLM can read.

The goal is to keep enough visual information to answer questions about the image while using fewer input tokens than sending the original image to a vision model. Lower token cost is recorded separately from accuracy.

All conversion runs locally in the browser. Images are not uploaded, API keys are not required, and images are not stored.

## Features

- Paste, drop, or upload PNG, JPG, JPEG, or WebP
- Local OCR, region analysis, and object detection
- Accuracy and Compact modes
- Copy or download the structured representation
- Estimated token cost, compression ratio, and processing time

## Install from GitHub

1. Clone or download this repository.
2. If `vendor/` is missing, install the local runtimes:

```bash
npm install
npm run vendor
npm run icons
```

3. Open `chrome://extensions` in Chrome, or `brave://extensions` in Brave.
4. Enable **Developer mode**.
5. Click **Load unpacked**.
6. Select the EffiSight folder.

The packaged `vendor/` files are under GitHub’s 100 MB file limit, so the extension can be loaded after a normal clone.

## Use it

1. Click the EffiSight icon.
2. Paste an image with Ctrl+V, drop a file, or upload PNG, JPG, JPEG, or WebP.
3. Choose **Accuracy** or **Compact**.
4. Click **Convert**.
5. Copy the representation into a text LLM, or download the JSON.

The copied text starts with a short decoding instruction, then the structured representation.

## What the output contains

- Image size, type, and orientation
- OCR text and, in Accuracy Mode, text boxes
- Detected objects with positions, when the local model is confident
- Geometric regions, shapes, and colors
- Spatial relationships such as `o1 left-of o2`
- Uncertainty notes when the image cannot be read confidently

Coordinates are percentages of image width and height, origin at the top-left.

EffiSight does not dump raw RGB pixels. Numerical values are used for boxes, confidence, size, and token estimates.

## Modes

- **Accuracy Mode** keeps more OCR detail, boxes, confidence scores, and relationships.
- **Compact Mode** keeps the essential text, objects, and layout with fewer tokens.

## Benchmark summary

Eight public images were converted in both modes: a screenshot, two photographs, two charts, two diagrams, and a tax form. Full tables are in [RESULTS.md](RESULTS.md).

| Mode | Mean image tokens | Mean text tokens | Mean ratio | Mean time | Reviewed facts |
| --- | ---: | ---: | ---: | ---: | ---: |
| Accuracy | 893 | 1,256 | 0.89× | 1,133 ms | 27/40 |
| Compact | 893 | 607 | 1.73× | 919 ms | 24/40 |

- Compact Mode usually used fewer tokens than the GPT-4o-style vision estimate.
- Accuracy Mode kept more OCR detail and often used more tokens on dense documents and diagrams.
- Screenshots and flowcharts retained the key facts. Photos missed some people and signs. Charts kept titles and task names, with weaker month, bar, and old-type OCR. The N2 diagram kept only Input and Output.
- Token counts are estimates. This benchmark checked whether facts appear in the EffiSight output. It did not run a live vision-LLM VQA comparison.

## Architecture

| File | Purpose |
| --- | --- |
| `manifest.json` | Manifest V3 definition, popup, local-only CSP |
| `popup.html` / `popup.css` / `popup.js` | Upload, paste, preview, convert, copy, download |
| `src/input.js` | Image intake |
| `src/image-processor.js` | Resize and OCR canvas preparation |
| `src/ocr.js` | Local Tesseract.js OCR |
| `src/opencv-loader.js` | Local OpenCV.js loader |
| `src/colors.js` | Palette and color names |
| `src/regions.js` | OpenCV contours and region shapes |
| `src/detector.js` | YOLOv8n object detection with ONNX Runtime Web |
| `src/spatial.js` | Spatial relationships from measured boxes |
| `src/compressor.js` | Semantic compression and decoding instructions |
| `src/tokens.js` | Token and compression estimates |
| `src/pipeline.js` | End-to-end conversion |
| `scripts/vendor.mjs` | Copies and downloads local OCR and vision runtimes |
| `vendor/` | Packaged Tesseract, OpenCV, ONNX Runtime, and YOLOv8n |
| `RESULTS.md` | Benchmark tables and information-loss notes |

## Privacy

- Processing stays in the extension page.
- Runtime libraries and models are packaged in `vendor/`.
- The extension does not request host permissions or network access for conversion.
- Preview and output live in memory until you copy or download them.

## Limits

- OCR can misread text, especially on photos, handwriting, or low-resolution screenshots.
- Object detection only knows the 80 COCO classes. Charts, UI widgets, and diagrams are described with text, regions, and uncertainty instead of invented labels.
- Token counts are estimates based on character length and a GPT-4o-style vision tiling formula.
- Compact Mode can drop low-confidence detail. Use Accuracy Mode when a question depends on small text or layout.

Third-party runtimes in `vendor/` keep their own licenses: Tesseract.js, OpenCV.js, ONNX Runtime Web, tessdata, and YOLOv8n.
