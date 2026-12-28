/**
 * Phase 3: turn measured evidence into compact, LLM-readable JSON.
 * The compressor keeps uncertainty, drops low-value detail in Compact Mode,
 * and never invents objects or relationships that were not observed.
 */
import { extractRelations, positionLabel } from "./spatial.js";

const DECODE_ACCURACY = [
  "This is an EffiSight visual representation, not the original pixels.",
  "box = [x, y, width, height] as percentages of image size, origin top-left.",
  "conf is detector or OCR confidence from 0 to 1. Treat values under 0.5 as uncertain.",
  "objects are model detections. regions are geometric areas, not named things.",
  "relations are spatial only. Do not infer intent, identity, or unseen objects.",
  "If uncertainty is listed, keep those limits in the answer.",
].join(" ");

const DECODE_COMPACT = [
  "EffiSight compact image summary.",
  "Boxes are [x,y,w,h] percentages, origin top-left.",
  "Use only listed text, objects, regions, and relations.",
  "If a detail is missing or marked uncertain, say so.",
].join(" ");

export function buildRepresentation(evidence, mode) {
  const compact = mode === "compact";
  const textLines = selectText(evidence.ocr, compact).map((line, index) => ({
    ...line,
    id: `t${index + 1}`,
  }));
  const objects = (evidence.objects || []).map((item) => packObject(item, compact));
  const regions = selectRegions(evidence.regions || [], objects, compact);
  const relations = extractRelations([...objects, ...regions, ...textLines], mode);
  const uncertainty = collectUncertainty(evidence, compact);

  const representation = {
    effisight: "1.0",
    decode: compact ? DECODE_COMPACT : DECODE_ACCURACY,
    mode,
    image: {
      width: evidence.image.width,
      height: evidence.image.height,
      type: evidence.image.mime,
      orientation: evidence.image.width >= evidence.image.height ? "landscape" : "portrait",
      processed: evidence.processed,
    },
    scene: describeScene(evidence, textLines, objects, regions),
    text: compact
      ? textLines.map((line) => ({ id: line.id, t: line.text }))
      : textLines.map((line) => ({
          id: line.id,
          t: line.text,
          box: line.box,
          conf: line.conf,
          pos: positionLabel(line.box),
        })),
    objects,
    regions,
    relations,
    palette: (evidence.palette || []).map((color) =>
      compact ? color.name : { name: color.name, hex: color.hex, share: color.share }
    ),
    uncertainty,
  };

  if (!compact && evidence.ocr?.text) {
    representation.ocr_confidence = evidence.ocr.confidence;
  }

  return representation;
}

export function formatForClipboard(representation) {
  const { decode, ...payload } = representation;
  return `${decode}\n\n${JSON.stringify(payload)}`;
}

function selectText(ocr, compact) {
  const minConf = compact ? 0.55 : 0.35;
  const lines = (ocr?.lines || []).filter((line) => line.conf >= minConf && line.text);
  if (lines.length) return compact ? mergeNearbyLines(lines) : lines;
  if (ocr?.text) return [{ text: ocr.text, conf: ocr.confidence || 0, box: [0, 0, 100, 100] }];
  return [];
}

function mergeNearbyLines(lines) {
  if (lines.length < 2) return lines;
  const merged = [];
  let current = { ...lines[0] };
  for (let i = 1; i < lines.length; i += 1) {
    const next = lines[i];
    const sameBand = Math.abs(next.box[1] - current.box[1]) < 2.5;
    const closeX = next.box[0] <= current.box[0] + current.box[2] + 3;
    if (sameBand && closeX) {
      current.text = `${current.text} ${next.text}`.trim();
      current.conf = Math.min(current.conf, next.conf);
    } else {
      merged.push(current);
      current = { ...next };
    }
  }
  merged.push(current);
  return merged;
}

function packObject(item, compact) {
  const packed = {
    id: item.id,
    label: item.label,
    box: item.box,
    pos: positionLabel(item.box),
  };
  if (!compact) {
    packed.conf = item.conf;
    packed.color = item.color?.name;
  } else if (item.conf < 0.6) {
    packed.conf = item.conf;
  }
  return packed;
}

function selectRegions(regions, objects, compact) {
  const filtered = regions.filter((region) => {
    if (region.area_pct < (compact ? 0.7 : 0.6)) return false;
    return !objects.some((object) => overlap(region.box, object.box) > 0.6);
  });
  return filtered.slice(0, compact ? 6 : 12).map((region) => {
    const packed = {
      id: region.id,
      shape: region.shape,
      box: region.box,
      pos: positionLabel(region.box),
      color: region.color?.name,
    };
    if (!compact) packed.area_pct = region.area_pct;
    return packed;
  });
}

function describeScene(evidence, textLines, objects, regions) {
  const notes = [];
  if (textLines.length >= 4) notes.push("contains multiple lines of readable text");
  else if (textLines.length) notes.push("contains some readable text");
  if (objects.length) {
    const counts = {};
    for (const object of objects) counts[object.label] = (counts[object.label] || 0) + 1;
    notes.push(
      `detected ${Object.entries(counts)
        .map(([label, count]) => `${count} ${label}`)
        .join(", ")}`
    );
  }
  if (regions.length) {
    notes.push(`${regions.length} salient visual region${regions.length === 1 ? "" : "s"}`);
  }
  if (!notes.length) {
    return "No confident text or objects were extracted. Use regions, palette, and uncertainty only.";
  }
  const kind = guessKind(evidence, textLines, objects);
  return `${kind}; ${notes.join("; ")}.`;
}

function guessKind(evidence, textLines, objects) {
  const textChars = textLines.reduce((sum, line) => sum + line.text.length, 0);
  if (textChars > 80 && objects.length === 0) return "Likely a document, screenshot, or text-heavy graphic";
  if (objects.length && textChars < 40) return "Likely a photograph or scene with detected objects";
  if (textChars > 20 && regionsLookChartLike(evidence.regions)) {
    return "Possible chart, diagram, or UI; treat this guess as uncertain";
  }
  return "Mixed visual content";
}

function regionsLookChartLike(regions) {
  const rects = (regions || []).filter((region) =>
    ["rectangular", "square-like", "elongated"].includes(region.shape)
  );
  return rects.length >= 3;
}

function collectUncertainty(evidence, compact) {
  const notes = [];
  if (evidence.resized) {
    notes.push("Image was resized for processing; very small details may be weaker.");
  }
  if ((evidence.ocr?.confidence || 0) < 0.6) {
    notes.push("OCR confidence is limited. Quoted text may contain errors.");
  }
  if (!evidence.ocr?.text) {
    notes.push("No reliable OCR text was found. Do not assume the image is text-free.");
  }
  if (evidence.detectorWarning) notes.push(evidence.detectorWarning);
  if (evidence.regionWarning) notes.push(evidence.regionWarning);
  if (compact) {
    notes.push("Compact Mode omitted lower-confidence text and extra geometry.");
  }
  if (!evidence.objects?.length && !evidence.ocr?.text) {
    notes.push("Interpretation is incomplete. Prefer saying the image is only partly described.");
  }
  return notes;
}

function overlap(a, b) {
  const ax2 = a[0] + a[2];
  const ay2 = a[1] + a[3];
  const bx2 = b[0] + b[2];
  const by2 = b[1] + b[3];
  const ix = Math.max(0, Math.min(ax2, bx2) - Math.max(a[0], b[0]));
  const iy = Math.max(0, Math.min(ay2, by2) - Math.max(a[1], b[1]));
  const inter = ix * iy;
  const area = Math.min(a[2] * a[3], b[2] * b[3]);
  return area > 0 ? inter / area : 0;
}
