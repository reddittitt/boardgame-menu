/* In-memory Google Apps Script services for tests/gameday-rules.mjs.
   By default, appendRow and setValues emulate Sheets' automatic parser:
   YYYY-MM-DD strings become Date objects at local midnight, ISO instants
   ending in Z become Date objects, and long all-digit strings that survive
   as exact integers become numbers. { raw: true } keeps the written values.
   Parsing stays on after setNumberFormat("@") so tests still see the Date
   cells an existing tab already holds. Real Sheets honors plain text. */
import fs from "fs";
import path from "path";
import vm from "vm";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function createBackend(options) {
  const raw = !!(options && options.raw);
  const sheets = {};
  const cache = {};
  const flags = { boom: false, lockFail: false, lockWaits: 0, lockHeld: false };
  let seq = 0;
  let coerce = function (value) { return value; };

  function makeSheet() {
    const rows = [];
    let textFormat = false;
    return {
      appendRow(values) {
        rows.push(Array.from(values, coerce));
      },
      getLastRow() {
        return rows.length;
      },
      deleteRow(row) {
        rows.splice(row - 1, 1);
      },
      getMaxRows() {
        return 1000;
      },
      getMaxColumns() {
        return 26;
      },
      isTextFormat() {
        return textFormat;
      },
      peek(rowNumber, columnNumber) {
        const line = rows[rowNumber - 1] || [];
        return line[columnNumber - 1];
      },
      getDataRange() {
        return {
          getValues() {
            if (flags.boom) throw new Error("SECRET_STACK");
            const width = rows.reduce(function (max, line) { return Math.max(max, line.length); }, 0);
            return rows.map(function (line) {
              const copy = line.slice();
              while (copy.length < width) copy.push("");
              return copy;
            });
          }
        };
      },
      getRange(row, column, numRows, numColumns) {
        const height = numRows == null ? 1 : numRows;
        const width = numColumns == null ? 1 : numColumns;
        return {
          setNumberFormat(format) {
            if (format === "@") textFormat = true;
          },
          setValues(values) {
            for (let i = 0; i < height; i++) {
              while (rows.length < row + i) rows.push([]);
              const line = rows[row - 1 + i];
              const src = values[i] || [];
              for (let j = 0; j < width; j++) {
                while (line.length < column + j) line.push("");
                line[column - 1 + j] = coerce(src[j]);
              }
            }
          }
        };
      }
    };
  }

  function formatPart(date, timeZone, pattern) {
    const options = {
      timeZone: timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hourCycle: "h23"
    };
    if (pattern === "yyyy-MM-dd HH:mm") {
      options.hour = "2-digit";
      options.minute = "2-digit";
    } else if (pattern !== "yyyy-MM-dd") {
      throw new Error("unsupported format " + pattern);
    }
    const parts = new Intl.DateTimeFormat("en-US", options).formatToParts(date);
    const map = {};
    parts.forEach(function (part) { map[part.type] = part.value; });
    let hour = map.hour || "00";
    if (hour === "24") hour = "00";
    const day = map.year + "-" + map.month + "-" + map.day;
    if (pattern === "yyyy-MM-dd") return day;
    return day + " " + hour + ":" + map.minute;
  }

  const sheetTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const context = {
    SpreadsheetApp: {
      getActive() {
        return {
          getSpreadsheetTimeZone() {
            return sheetTimeZone;
          },
          getSheetByName(name) {
            return sheets[name] || null;
          },
          insertSheet(name) {
            sheets[name] = makeSheet();
            return sheets[name];
          }
        };
      }
    },
    LockService: {
      getScriptLock() {
        return {
          waitLock() {
            if (flags.lockFail) throw new Error("busy");
            flags.lockWaits += 1;
            flags.lockHeld = true;
          },
          releaseLock() {
            flags.lockHeld = false;
          }
        };
      }
    },
    CacheService: {
      getScriptCache() {
        return {
          get(key) {
            return Object.prototype.hasOwnProperty.call(cache, key) ? cache[key] : null;
          },
          put(key, value) {
            cache[key] = String(value);
          }
        };
      }
    },
    Utilities: {
      getUuid() {
        seq += 1;
        return "00000000-0000-4000-8000-" + String(seq).padStart(12, "0");
      },
      formatDate(date, timeZone, pattern) {
        return formatPart(date instanceof Date ? date : new Date(date), timeZone, pattern);
      }
    },
    ContentService: {
      MimeType: { JSON: "JSON" },
      createTextOutput(text) {
        return {
          setMimeType(mime) {
            return { text: text, mime: mime };
          }
        };
      }
    }
  };

  vm.createContext(context);
  vm.runInContext(
    "this.makeLocalDate = function (y, m, d) { return new Date(y, m - 1, d); };" +
    "this.makeInstant = function (iso) { return new Date(iso); };",
    context
  );
  if (!raw) {
    coerce = function (value) {
      if (typeof value !== "string") return value;
      if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        const parts = value.split("-").map(Number);
        return context.makeLocalDate(parts[0], parts[1], parts[2]);
      }
      if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) {
        const instant = context.makeInstant(value);
        if (!Number.isNaN(instant.getTime())) return instant;
      }
      if (/^\d{16,}$/.test(value)) {
        const n = Number(value);
        if (Number.isSafeInteger(n) && String(n) === value) return n;
      }
      return value;
    };
  }

  vm.runInContext(fs.readFileSync(path.join(root, "apps-script/gameday.gs"), "utf8"), context, {
    filename: "apps-script/gameday.gs"
  });

  function setNow(ms) {
    context.nowMs = function () {
      return ms == null ? Date.now() : ms;
    };
  }

  function setUpdated(iso) {
    context.updatedStamp = function () {
      return iso == null ? new Date().toISOString() : iso;
    };
  }

  function reset() {
    Object.keys(sheets).forEach(function (key) { delete sheets[key]; });
    Object.keys(cache).forEach(function (key) { delete cache[key]; });
    flags.boom = false;
    flags.lockFail = false;
    flags.lockWaits = 0;
    flags.lockHeld = false;
    setNow(null);
    setUpdated(null);
  }

  return {
    flags: flags,
    raw: raw,
    reset: reset,
    setNow: setNow,
    setUpdated: setUpdated,
    textFormat: function (name) {
      return !!(sheets[name] && sheets[name].isTextFormat());
    },
    peek: function (name, rowNumber, columnNumber) {
      if (!sheets[name]) return undefined;
      return sheets[name].peek(rowNumber, columnNumber);
    },
    get: function (eventId) {
      return context.handleGet({ parameter: { event: eventId } });
    },
    getVotes: function (eventId) {
      return context.handleGet({ parameter: { event: eventId, view: "votes" } });
    },
    post: function (body) {
      return context.handlePost({ postData: { contents: JSON.stringify(body) } });
    },
    postRaw: function (rawBody) {
      return context.handlePost({ postData: { contents: rawBody } });
    },
    handlePost: context.handlePost,
    doGet: context.doGet,
    doPost: context.doPost
  };
}
