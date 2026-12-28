/**
 * Phase 2: derive spatial relationships from measured boxes.
 * Relationships are geometric only: above, below, left of, right of, overlaps, contains.
 */
export function extractRelations(items, mode) {
  const labeled = items.filter((item) => item.box && item.id);
  const relations = [];
  const limit = mode === "compact" ? 12 : 28;

  for (let i = 0; i < labeled.length; i += 1) {
    for (let j = i + 1; j < labeled.length; j += 1) {
      const a = labeled[i];
      const b = labeled[j];
      const relation = relate(a.box, b.box);
      if (!relation) continue;
      relations.push(`${a.id} ${relation} ${b.id}`);
      if (relations.length >= limit) return relations;
    }
  }
  return relations;
}

export function positionLabel(box) {
  const cx = box[0] + box[2] / 2;
  const cy = box[1] + box[3] / 2;
  const horiz = cx < 33 ? "left" : cx > 66 ? "right" : "center";
  const vert = cy < 33 ? "top" : cy > 66 ? "bottom" : "middle";
  return `${vert}-${horiz}`;
}

function relate(a, b) {
  if (contains(a, b)) return "contains";
  if (contains(b, a)) return "inside";
  if (iou(a, b) > 0.15) return "overlaps";

  const ac = center(a);
  const bc = center(b);
  const dx = bc.x - ac.x;
  const dy = bc.y - ac.y;
  if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return "near";
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "left-of" : "right-of";
  return dy > 0 ? "above" : "below";
}

function center(box) {
  return { x: box[0] + box[2] / 2, y: box[1] + box[3] / 2 };
}

function contains(outer, inner) {
  return (
    inner[0] >= outer[0] &&
    inner[1] >= outer[1] &&
    inner[0] + inner[2] <= outer[0] + outer[2] &&
    inner[1] + inner[3] <= outer[1] + outer[3]
  );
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
