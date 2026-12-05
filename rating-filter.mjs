/* All Games rating filter. Pure helpers with no DOM.
   index.html keeps the same functions between the rating-filter markers.
   A missing rating is never treated as zero. */

export var RATING_SOURCES = { group: true, my: true, bgg: true };
export var RATING_MINIMUMS = { "6": true, "7": true, "7.5": true, "8": true, "8.5": true, "9": true };

export function ratingShown(value) {
  var n = typeof value === "number" ? value : parseFloat(value);
  if (!isFinite(n) || n <= 0) return null;
  return Math.round((n + 1e-9) * 10) / 10;
}

export function cleanRatingFields(raw) {
  raw = raw || {};
  var rate = String(raw.rate == null ? "" : raw.rate);
  if (!RATING_SOURCES[rate]) rate = "";
  var min = String(raw.min == null ? "" : raw.min);
  if (!rate || !RATING_MINIMUMS[min]) min = "";
  return { rate: rate, min: min };
}

export function matchesRatingFilter(shown, min) {
  if (shown == null || !isFinite(Number(shown))) return false;
  if (min == null || min === "") return true;
  var threshold = typeof min === "number" ? min : parseFloat(min);
  if (!isFinite(threshold)) return true;
  return Number(shown) >= threshold;
}

export function ratingSummaryPart(rate, min) {
  var label = rate === "group" ? "Group rating" : rate === "my" ? "My rating" : rate === "bgg" ? "BGG rating" : "";
  if (!label) return "";
  if (min == null || min === "") return label + " (any)";
  return label + " " + min + "+";
}

export function ratingHiddenReason(rate) {
  if (rate === "my") return "my rating yet";
  if (rate === "bgg") return "BGG rating yet";
  if (rate === "group") return "group rating yet";
  return "";
}
