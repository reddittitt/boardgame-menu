/* In-memory Google Apps Script services for tests/gameday-rules.mjs.
   By default, appendRow and setValues emulate Sheets' automatic parser:
   YYYY-MM-DD strings become Date objects at local midnight, ISO instants
   ending in Z become Date objects, and long all-digit strings that survive
   as exact integers become numbers. { raw: true } keeps the written values.
   Parsing stays on after setNumberFormat("@") so tests still see the Date
   cells an existing tab already holds. Real Sheets honors plain text. */
import { createHash } from "crypto";
import fs from "fs";
import path from "path";
import vm from "vm";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export function createBackend(options) {
  const raw = !!(options && options.raw);
  const sheets = {};
  const cache = {};
  const props = new Map();
  const scripted = [];
  const fetchLog = [];
  const cacheLog = [];
  const logs = [];
  let clockMs = null;
  const flags = { boom: false, lockFail: false, lockWaits: 0, lockHeld: false, onFetch: null };
  let seq = 0;

  function currentMs() {
    return clockMs == null ? Date.now() : clockMs;
  }

  function remember(kind, args) {
    const parts = [];
    for (let i = 0; i < args.length; i++) parts.push(String(args[i]));
    logs.push(kind + " " + parts.join(" "));
  }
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
            const row = cache[key];
            if (!row) return null;
            if (row.expires != null && currentMs() >= row.expires) {
              delete cache[key];
              return null;
            }
            return row.value;
          },
          put(key, value, ttl) {
            const seconds = typeof ttl === "number" ? ttl : 600;
            const stored = String(value);
            cache[key] = { value: stored, expires: currentMs() + seconds * 1000 };
            cacheLog.push({ key: String(key), value: stored });
          }
        };
      }
    },
    PropertiesService: {
      getScriptProperties() {
        return {
          getProperty(key) {
            return props.has(key) ? props.get(key) : null;
          },
          setProperty(key, value) {
            props.set(String(key), String(value));
          }
        };
      }
    },
    UrlFetchApp: {
      fetch(url, options) {
        const recorded = {
          url: String(url),
          options: {
            method: options && options.method,
            muteHttpExceptions: !!(options && options.muteHttpExceptions),
            followRedirects: !!(options && options.followRedirects),
            headers: Object.assign({}, options && options.headers)
          }
        };
        fetchLog.push(recorded);
        if (typeof flags.onFetch === "function") flags.onFetch(recorded);
        if (!scripted.length) throw new Error("unexpected network call");
        const next = scripted.shift();
        if (next && next.throw) throw new Error(String(next.throw));
        const code = next && next.code != null ? next.code : 200;
        const body = next && next.body != null ? String(next.body) : "";
        const headers = (next && next.headers) || {};
        return {
          getResponseCode() { return code; },
          getContentText() { return body; },
          getHeaders() { return headers; }
        };
      }
    },
    Logger: {
      log() { remember("log", arguments); }
    },
    console: {
      log() { remember("console", arguments); },
      info() { remember("console", arguments); },
      warn() { remember("console", arguments); },
      error() { remember("console", arguments); },
      debug() { remember("console", arguments); }
    },
    Utilities: {
      getUuid() {
        seq += 1;
        return "00000000-0000-4000-8000-" + String(seq).padStart(12, "0");
      },
      formatDate(date, timeZone, pattern) {
        return formatPart(date instanceof Date ? date : new Date(date), timeZone, pattern);
      },
      DigestAlgorithm: { SHA_256: "SHA_256" },
      computeDigest(algorithm, value) {
        if (algorithm !== "SHA_256") throw new Error("unsupported digest");
        const digest = createHash("sha256").update(String(value), "utf8").digest();
        const signed = [];
        for (let i = 0; i < digest.length; i++) signed.push(digest[i] > 127 ? digest[i] - 256 : digest[i]);
        return signed;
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
    clockMs = ms == null ? null : ms;
    context.nowMs = function () {
      return currentMs();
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
    flags.onFetch = null;
    Object.keys(cache).forEach(function (key) { delete cache[key]; });
    props.clear();
    scripted.length = 0;
    fetchLog.length = 0;
    cacheLog.length = 0;
    logs.length = 0;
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
    doPost: context.doPost,
    setToken: function (value) {
      props.set(["BGG", "_API_", "TOKEN"].join(""), value == null ? "" : String(value));
    },
    queueFetch: function (items) {
      (Array.isArray(items) ? items : [items]).forEach(function (item) { scripted.push(item); });
    },
    fetchLog: function () { return fetchLog.slice(); },
    cacheLog: function () { return cacheLog.slice(); },
    cacheDump: function () {
      return Object.keys(cache).map(function (key) {
        return { key: key, value: cache[key].value };
      });
    },
    logs: function () { return logs.slice(); }
  };
}
