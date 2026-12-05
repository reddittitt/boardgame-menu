/* Index math for Teach mode. The checklist and the stepper share one
   step list built by the page. This module only clamps that index,
   steps it, and remembers it for a game, count, and selection.
   Run: node tests/check-teach-mode.mjs */

export const source = "teach-mode-core";

export function clampIndex(index, count) {
  var total = Number(count);
  if (!isFinite(total) || total < 1) return 0;
  var n = Number(index);
  if (!isFinite(n)) return 0;
  n = Math.floor(n);
  if (n < 0) return 0;
  if (n >= total) return total - 1;
  return n;
}

export function stepBy(index, delta, count) {
  var n = Number(index);
  if (!isFinite(n)) n = 0;
  var d = Number(delta);
  if (!isFinite(d)) d = 0;
  return clampIndex(n + d, count);
}

export function resumeKey(slug) {
  return "bgq_teach_step:" + String(slug || "");
}

function selectionNames(list) {
  return (Array.isArray(list) ? list : [])
    .map(function (name) { return String(name || "").trim(); })
    .filter(Boolean)
    .sort()
    .join("\n");
}

/* Stable id for the player count and the selected expansions,
   factions, and scenario. Nothing about people is stored. */
export function selectionToken(selection) {
  selection = selection || {};
  return [
    selection.count == null ? "" : String(selection.count),
    selectionNames(selection.exps),
    selectionNames(selection.chars),
    selection.setup == null ? "" : String(selection.setup)
  ].join("\u0000");
}

/* Keep the same index when the rebuilt list still has that step.
   Otherwise go back to step 1. */
export function mapStepIndex(index, count) {
  var total = Number(count);
  if (!isFinite(total) || total < 1) return 0;
  var n = Number(index);
  if (!isFinite(n)) return 0;
  n = Math.floor(n);
  if (n >= 0 && n < total) return n;
  return 0;
}

export function resumeIndex(stored, selection, count) {
  if (!stored || typeof stored !== "object") return 0;
  if (stored.token !== selectionToken(selection)) return 0;
  return clampIndex(stored.index, count);
}

export function resumeRecord(selection, index) {
  return {
    token: selectionToken(selection),
    index: index
  };
}
