# EffiSight

EffiSight is a website that converts an image into compact, structured text that ChatGPT, Claude, Gemini, or any text-only LLM can read.

The goal is to keep enough visual information to answer questions about the image while using fewer input tokens than sending the original image to a vision model. Lower token cost is recorded separately from accuracy.

All conversion runs locally in the browser. Images are not uploaded, API keys are not required, and images are not stored.

## Features

- Paste, drop, or upload PNG, JPG, JPEG, or WebP
- Local OCR, region analysis, and object detection
- Accuracy and Compact modes
- Copy or download the structured representation
- Estimated token cost, compression ratio, and processing time
- Black-and-white interface built with the default shadcn theme

## Run locally

1. Clone or download this repository.
2. Install dependencies and local runtimes:

```bash
npm install
npm run vendor
```

3. Start the website:

```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000).

If `public/vendor/` is already present, `npm run vendor` can be skipped.

## Use it

1. Open the site.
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
| `src/app/page.tsx` | Website layout, convert section, benchmark summary |
| `src/components/converter.tsx` | Upload, paste, preview, convert, copy, download |
| `src/components/ui/` | shadcn components |
| `src/lib/engine/input.js` | Image intake |
| `src/lib/engine/image-processor.js` | Resize and OCR canvas preparation |
| `src/lib/engine/ocr.js` | Local Tesseract.js OCR |
| `src/lib/engine/opencv-loader.js` | Local OpenCV.js loader |
| `src/lib/engine/colors.js` | Palette and color names |
| `src/lib/engine/regions.js` | OpenCV contours and region shapes |
| `src/lib/engine/detector.js` | YOLOv8n object detection with ONNX Runtime Web |
| `src/lib/engine/spatial.js` | Spatial relationships from measured boxes |
| `src/lib/engine/compressor.js` | Semantic compression and decoding instructions |
| `src/lib/engine/tokens.js` | Token and compression estimates |
| `src/lib/engine/pipeline.js` | End-to-end conversion |
| `scripts/vendor.mjs` | Copies and downloads local OCR and vision runtimes |
| `public/vendor/` | Packaged Tesseract, OpenCV, ONNX Runtime, and YOLOv8n |
| `RESULTS.md` | Benchmark tables and information-loss notes |

## Privacy

- Processing stays in the browser page.
- Runtime libraries and models are packaged in `public/vendor/`.
- Images are not uploaded for conversion.
- Preview and output live in memory until you copy or download them.

## Limits

- OCR can misread text, especially on photos, handwriting, or low-resolution screenshots.
- Object detection only knows the 80 COCO classes. Charts, UI widgets, and diagrams are described with text, regions, and uncertainty instead of invented labels.
- Token counts are estimates based on character length and a GPT-4o-style vision tiling formula.
- Compact Mode can drop low-confidence detail. Use Accuracy Mode when a question depends on small text or layout.

Third-party runtimes in `public/vendor/` keep their own licenses: Tesseract.js, OpenCV.js, ONNX Runtime Web, tessdata, and YOLOv8n.
