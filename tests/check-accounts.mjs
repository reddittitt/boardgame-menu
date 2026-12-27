/* Account foundation. Run: node tests/check-accounts.mjs
   Local only. Real emulator tests need Java and the emulator jar, which this
   repo does not carry. The Firebase console Rules Playground is the manual check. */
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  accountStatus,
  cleanFirstName,
  firstNameFromDisplayName,
  friendlyAuthError,
  isValidEmail,
  passwordProblem,
  profileSeed,
  shelfNameFrom
} from "../auth-core.mjs";
import { FIREBASE_CONFIG, FIREBASE_SDK } from "../auth-config.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const failures = [];
const BASE = "27396cc6889cefc11d7eaa57caf886ab9c201463";
const PUBLIC_KEY = "AIzaSyBDb8qGMyjItEv6eCdx4HXzCakDOjKzC5M";

function assert(cond, message) {
  if (!cond) failures.push(message);
}

function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

const expectedConfig = {
  apiKey: PUBLIC_KEY,
  authDomain: "bgquick-5b632.firebaseapp.com",
  projectId: "bgquick-5b632",
  storageBucket: "bgquick-5b632.firebasestorage.app",
  messagingSenderId: "284959495186",
  appId: "1:284959495186:web:02e963761770ae678174cb"
};
assert(JSON.stringify(FIREBASE_CONFIG) === JSON.stringify(expectedConfig), "firebase config mismatch");
assert(Object.keys(FIREBASE_CONFIG).length === 6, "firebase config key count");
assert(FIREBASE_SDK === "https://www.gstatic.com/firebasejs/13.4.0", "sdk pin");
["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"].forEach(function (file) {
  const url = FIREBASE_SDK + "/" + file;
  assert(url.startsWith("https://www.gstatic.com/firebasejs/13.4.0/"), url);
});

function walk(dir, hits) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (entry) {
    if (entry.name === "node_modules" || entry.name === ".git") return;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, hits);
      return;
    }
    if (!/\.(html|js|mjs)$/.test(entry.name)) return;
    hits.push(full);
  });
}

const sources = [];
walk(root, sources);
sources.forEach(function (full) {
  const text = fs.readFileSync(full, "utf8");
  const rel = path.relative(root, full);
  assert(!text.includes("/" + "latest" + "/"), rel + " uses an unpinned SDK");
  const versionRe = /firebasejs\/([^/"'\s]+)/g;
  let match;
  while ((match = versionRe.exec(text))) {
    assert(match[1] === "13.4.0", rel + " firebasejs/" + match[1]);
  }
});

function addedText() {
  const diff = execFileSync("git", ["diff", "--unified=0", BASE], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024
  });
  const added = diff.split("\n").filter(function (line) {
    return line.startsWith("+") && !line.startsWith("+++");
  });
  const untracked = execFileSync("git", ["ls-files", "--others", "--exclude-standard"], {
    cwd: root,
    encoding: "utf8"
  }).split("\n").filter(Boolean);
  const chunks = [added.join("\n")];
  untracked.forEach(function (rel) {
    if (!/\.(html|js|mjs|md|rules|css|json|txt)$/.test(rel)) return;
    chunks.push(read(rel));
  });
  return chunks.join("\n");
}

const fresh = addedText();
[
  ["private", "_key"].join(""),
  ["BEGIN ", "PRIVATE ", "KEY"].join(""),
  ["client", "_secret"].join(""),
  ["service", "_account"].join(""),
  ["ghp", "_"].join(""),
  ["github", "_pat_"].join("")
].forEach(function (needle) {
  assert(!fresh.includes(needle), "added text contains " + needle);
});
const keys = fresh.match(/AIza[0-9A-Za-z_-]+/g) || [];
keys.forEach(function (key) {
  assert(key === PUBLIC_KEY, "unexpected API key");
});
const emails = fresh.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [];
const priorMain = execFileSync("git", ["show", "origin/main:index.html"], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024
});
emails.forEach(function (email) {
  if (priorMain.includes(email)) return;
  const inIndex = ["rulebooks/index/ra-the-dice-game.json", "rulebooks/index/corps-of-discovery-duo.json", "rulebooks/index/gather-an-everdell-card-game.json", "rulebooks/index/everdell-journeys.json"].some(function (rel) {
    return fs.existsSync(path.join(root, rel)) && fs.readFileSync(path.join(root, rel), "utf8").includes(email);
  });
  if (inIndex) return;
  assert(email.toLowerCase().endsWith("@example.test"), "email outside example.test: " + email);
});

assert(cleanFirstName("  Ada   Lovelace  ") === "Ada Lovelace", "collapse spaces");
assert(cleanFirstName("Ann-Marie") === "Ann-Marie", "hyphen");
assert(cleanFirstName("O'Brien") === "O'Brien", "apostrophe");
assert(cleanFirstName("Ann.") === "Ann.", "period");
assert(cleanFirstName("José") === "José", "accent");
assert(cleanFirstName("李") === "李", "han");
assert(cleanFirstName("A".repeat(24)) === "A".repeat(24), "24 letters");
assert(cleanFirstName("A".repeat(25)) === "", "25 letters");
assert(cleanFirstName("Ada2") === "", "digit");
assert(cleanFirstName("A<b>") === "", "angle");
assert(cleanFirstName("A/B") === "", "slash");
assert(cleanFirstName("A\\B") === "", "backslash");
assert(cleanFirstName("A@B") === "", "at");
assert(cleanFirstName("!!!") === "", "punctuation");
assert(cleanFirstName("   ") === "", "blank");
assert(cleanFirstName(null) === "", "null name");
assert(firstNameFromDisplayName("Zeek Mora") === "Zeek", "display name");
assert(firstNameFromDisplayName("  Mina   Example ") === "Mina", "display trim");
assert(firstNameFromDisplayName("123 Bad") === "", "display digit");
assert(firstNameFromDisplayName("") === "", "display empty");
assert(profileSeed({ firstName: "Ada" }, { firstName: "Mina" }, "Someone Else") === "Ada", "allowlist wins");
assert(profileSeed(null, { firstName: "Mina" }, "Someone Else") === "Mina", "profile next");
assert(profileSeed({}, {}, "Mina Example") === "Mina", "display next");
assert(profileSeed(null, null, "") === "", "no name");
assert(shelfNameFrom({ firstName: "Ada" }, { firstName: "Mina" }) === "Ada", "shelf allowlist");
assert(shelfNameFrom({}, { firstName: "Mina" }) === "Mina", "shelf missing field");
assert(shelfNameFrom(null, { firstName: "Mina" }) === "Mina", "shelf missing allowlist");
assert(shelfNameFrom({ firstName: "" }, { firstName: "Mina" }) === "Mina", "shelf empty allowlist");
assert(shelfNameFrom({ firstName: "   " }, { firstName: "Mina" }) === "Mina", "shelf blank allowlist");
assert(shelfNameFrom({ firstName: "Ada2" }, { firstName: "Mina" }) === "Mina", "shelf invalid allowlist");
assert(shelfNameFrom(null, null) === "", "shelf no name");

assert(accountStatus({}) === "signed-out", "signed out");
assert(accountStatus({ user: null }) === "signed-out", "null user");
assert(accountStatus({ user: { emailVerified: false }, allowlistDoc: { approved: true } }) === "needs-verify", "unverified");
assert(accountStatus({ user: { emailVerified: true }, allowlistDoc: null }) === "pending", "no doc");
assert(accountStatus({ user: { emailVerified: true } }) === "pending", "missing doc");
assert(accountStatus({ user: { emailVerified: true }, allowlistDoc: { approved: false } }) === "pending", "not approved");
assert(accountStatus({ user: { emailVerified: true }, allowlistDoc: { approved: true } }) === "approved", "approved");
assert(accountStatus({
  user: { emailVerified: true },
  allowlistDoc: { approved: true },
  error: { code: "permission-denied" }
}) === "error", "permission error wins");

const messages = {
  "permission-denied": "Sign-in isn't switched on yet. Please try again later.",
  "unavailable": "Can't reach the sign-in service. Check your connection.",
  "network": "Can't reach the sign-in service. Check your connection.",
  "auth/popup-blocked": "The Google window was closed. You can try again or use email instead.",
  "auth/popup-closed-by-user": "The Google window was closed. You can try again or use email instead.",
  "auth/cancelled-popup-request": "The Google window was closed. You can try again or use email instead.",
  "auth/unauthorized-domain": "Sign-in only works on bgquick.com.",
  "auth/invalid-credential": "That email and password didn't match.",
  "auth/wrong-password": "That email and password didn't match.",
  "auth/user-not-found": "That email and password didn't match.",
  "auth/email-already-in-use": "That email already has an account. Try signing in instead, or use Continue with Google.",
  "auth/weak-password": "Use at least 8 characters.",
  "auth/too-many-requests": "Too many tries. Please wait a few minutes."
};
Object.keys(messages).forEach(function (code) {
  assert(friendlyAuthError(code) === messages[code], "message " + code);
});
const unknown = "auth/not-a-real-code-zz";
const generic = friendlyAuthError(unknown, "raw me@example.test");
assert(generic === "Something went wrong. Please try again.", "generic message");
assert(!generic.includes(unknown) && !generic.includes("not-a-real") && !generic.includes("@"), "generic echoes input");
assert(friendlyAuthError() === generic, "missing code");
assert(passwordProblem("1234567") === "Use at least 8 characters.", "short password");
assert(passwordProblem("12345678") === "", "eight characters");
assert(passwordProblem("abcdefghij") === "", "long password");
assert(passwordProblem("") !== "", "empty password");
assert(isValidEmail("friend@example.test") === true, "valid email");
assert(isValidEmail(" Friend@Example.TEST ") === true, "trimmed email");
assert(isValidEmail("friend@example") === false, "missing dot");
assert(isValidEmail("not an email") === false, "words");
assert(isValidEmail("") === false, "empty email");

const rulesPath = path.join(root, "docs/accounts/firestore.rules");
const rules = fs.readFileSync(rulesPath, "utf8");
const v95Candidates = [
  "/cursor/stores/bot/briefs/firestore-v95.rules",
  "/workspace/board-games/plans/firestore-v95.rules"
];
const v95Brief = v95Candidates.find(function (candidate) { return fs.existsSync(candidate); });
const v97Candidates = [
  "/cursor/stores/bot/briefs/firestore-v97.rules",
  "/workspace/board-games/plans/firestore-v97.rules"
];
const v97Brief = v97Candidates.find(function (candidate) { return fs.existsSync(candidate); });
const statsBrief = "/cursor/stores/bot/briefs/accounts-firestore-stats.rules";
const legacyBrief = "/cursor/stores/bot/briefs/accounts-firestore.rules";
const briefRules = v97Brief || v95Brief || (fs.existsSync(statsBrief) ? statsBrief : legacyBrief);
function matchBlock(text, header) {
  const start = text.indexOf(header);
  if (start < 0) return "";
  let i = start + header.length;
  while (i < text.length && text[i] !== "{") i += 1;
  let depth = 0;
  for (; i < text.length; i++) {
    if (text[i] === "{") depth += 1;
    else if (text[i] === "}") {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return "";
}
if (fs.existsSync(briefRules)) {
  const normalize = function (text) {
    return text
      .replace(/d\.custom\.size\(\) <= \d+/, "d.custom.size() <= CAP")
      .replace("VERSION 2026.11.21.96", "VERSION 2026.11.21.97")
      .replace("function claimShape(d)", "function claimShape(d, listUid)")
      .replace(/claimShape\(request\.resource\.data\)/g, "claimShape(request.resource.data, listUid)");
  };
  const briefText = fs.readFileSync(briefRules, "utf8");
  if (rules.includes("match /voteEvents/")) {
    ["match /allowlist/{email}", "match /users/{uid}", "match /shelves/{uid}", "match /stats/{uid}", "match /giftLists/{uid}", "match /giftClaims/{listUid}"].forEach(function (header) {
      if (!briefText.includes(header)) return;
      assert(matchBlock(normalize(rules), header) === matchBlock(normalize(briefText), header), header + " differs from the brief");
    });
  } else {
    assert(normalize(rules) === normalize(briefText), "rules differ from the brief copy beyond the custom cap and the claimShape parameter");
  }
}
assert(rules.includes("d.custom.size() <= 200"), "custom cap is 200");
assert(rules.startsWith("rules_version = '2'"), "rules version");
const lastAt = rules.lastIndexOf("match /");
const last = rules.slice(lastAt);
assert(last.startsWith("match /{document=**}"), "last match is the catch-all");
assert(/allow read,\s*write:\s*if false;/.test(last), "catch-all is closed");
assert((rules.match(/allow get: if true;/g) || []).length === 1, "one public vote-page read");
assert(!/if\s+true\b/.test(rules.replace("allow get: if true;", "")), "rules contain if true");
const head = rules.slice(0, lastAt).replace(/allow read,\s*write:\s*if false;/g, "");
assert(!/allow\s+read\b/.test(head), "allow read outside the catch-all");
assert(!/allow\s+write\b/.test(head), "allow write outside the catch-all");
const allowlist = rules.slice(rules.indexOf("match /allowlist/"), rules.indexOf("match /users/"));
assert(allowlist.includes("allow list: if false;"), "allowlist list");
assert(allowlist.includes("allow create, update, delete: if false;"), "allowlist writes");
assert(!/allow\s+(?:create|update|delete|list)\s*:\s*if\s+(?!false\b)/.test(allowlist), "allowlist open rule");
const verified = rules.slice(rules.indexOf("function verified()"), rules.indexOf("function myEmail()"));
assert(verified.includes("email_verified == true"), "verified requires the claim");
const users = rules.slice(rules.indexOf("match /users/"), lastAt);
assert(users.includes("allow create: if approved()"), "create requires approved");
assert(users.includes("allow update: if approved()"), "update requires approved");
assert((users.match(/request\.auth\.uid == uid/g) || []).length >= 2, "uid check on write");
assert(users.includes("hasOnly(['firstName', 'createdAt', 'updatedAt'])"), "profile fields");
assert(!/firebase\.storage/.test(rules) && !/\bstorage\b/i.test(rules), "no storage rules");

const sw = read("sw.js");
const fetchAt = sw.indexOf('addEventListener("fetch"');
const guardAt = sw.indexOf("if (url.origin !== self.location.origin) return;", fetchAt);
const respondAt = sw.indexOf("respondWith", fetchAt);
assert(fetchAt > 0 && guardAt > fetchAt && guardAt < respondAt, "origin guard precedes the first respondWith");
["gstatic.com", "googleapis.com", "firebaseapp.com", "accounts.google.com"].forEach(function (host) {
  assert(!sw.includes(host), "sw.js names " + host);
});
assert(sw.includes("Firebase sign-in and Google accounts"), "worker comment names sign-in");
const shell = sw.slice(sw.indexOf("var SHELL_FILES = ["), sw.indexOf("];", sw.indexOf("var SHELL_FILES = [")));
["./auth.js", "./auth-core.mjs", "./auth-config.mjs", "./shelves.js", "./shelves-core.mjs"].forEach(function (file) {
  assert(shell.includes('"' + file + '"'), "shell missing " + file);
});
const authJs = read("auth.js");
const shelvesJs = read("shelves.js");
assert(!/\bgetDocs\b/.test(authJs) && !/\bonSnapshot\b/.test(authJs), "auth.js stays on getDoc and setDoc");
assert((shelvesJs.match(/\bgetDocs\b/g) || []).length === 1, "shelves.js getDocs " + (shelvesJs.match(/\bgetDocs\b/g) || []).length);
assert(!/\bonSnapshot\b/.test(shelvesJs), "shelves.js onSnapshot");
assert(!/https?:/.test(shell), "shell lists a cross-origin URL");

const bannedNames = [
  ["cody", "bumpus"],
  ["Bronze", "Toe"],
  ["flying", " penguin"],
  ["jj", "leavelle"],
  ["rholla", "27"],
  ["foreigner", "56"]
].map(function (parts) { return parts.join(""); });

["index.html", "game-day.html"].forEach(function (file) {
  const html = read(file);
  const header = html.slice(html.indexOf("<header>"), html.indexOf("</header>"));
  const actionsStart = header.indexOf('<div class="header-actions">');
  const actions = header.slice(actionsStart, header.indexOf("</div>", actionsStart));
  const opens = actions.match(/id="account-open"/g) || [];
  assert(opens.length === 1, file + " account button count " + opens.length);
  assert(html.match(/id="account-open"/g).length === 1, file + " has extra account ids");
  assert(actions.indexOf("account-open") < actions.indexOf("themeToggle"), file + " button order");
  assert(html.includes('src="./auth.js"'), file + " missing auth.js");
  assert(!html.includes("firebasejs"), file + " loads the SDK up front");
  assert(!html.includes("affiliate"), file + " affiliate");
});

["auth.js", "auth-core.mjs", "auth-config.mjs", "docs/ACCOUNTS.md", "docs/accounts/firestore.rules", "tests/accounts.spec.mjs"].forEach(function (file) {
  const text = read(file);
  bannedNames.forEach(function (name) {
    assert(!text.includes(name), file + " has a BGG username");
  });
  assert(!/affiliate/i.test(text), file + " affiliate");
});
fs.readdirSync(path.join(root, "tests/fixtures/firebase-stub")).forEach(function (name) {
  const text = read(path.join("tests/fixtures/firebase-stub", name));
  bannedNames.forEach(function (banned) {
    assert(!text.includes(banned), name + " has a BGG username");
  });
  assert(!text.includes("@"), name + " has an address");
});

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("accounts checks ok");
