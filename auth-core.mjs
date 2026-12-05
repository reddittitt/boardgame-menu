/* Pure account helpers. No DOM and no Firebase, so Node tests can import this file. */

var GENERIC = "Something went wrong. Please try again.";
var PASSWORD_HINT = "Use at least 8 characters.";
var NAME_RE = /^[\p{L}\p{M} .'\u2019-]+$/u;

var AUTH_MESSAGES = {
  "permission-denied": "Sign-in isn't switched on yet. Please try again later.",
  "firestore/permission-denied": "Sign-in isn't switched on yet. Please try again later.",
  "unavailable": "Can't reach the sign-in service. Check your connection.",
  "firestore/unavailable": "Can't reach the sign-in service. Check your connection.",
  "network": "Can't reach the sign-in service. Check your connection.",
  "auth/network-request-failed": "Can't reach the sign-in service. Check your connection.",
  "auth/popup-blocked": "The Google window was closed. You can try again or use email instead.",
  "auth/popup-closed-by-user": "The Google window was closed. You can try again or use email instead.",
  "auth/cancelled-popup-request": "The Google window was closed. You can try again or use email instead.",
  "auth/unauthorized-domain": "Sign-in only works on bgquick.com.",
  "auth/invalid-credential": "That email and password didn't match.",
  "auth/wrong-password": "That email and password didn't match.",
  "auth/user-not-found": "That email and password didn't match.",
  "auth/email-already-in-use": "That email already has an account. Try signing in instead, or use Continue with Google.",
  "auth/weak-password": PASSWORD_HINT,
  "auth/too-many-requests": "Too many tries. Please wait a few minutes."
};

export function cleanFirstName(value) {
  var text = String(value == null ? "" : value).trim().replace(/\s+/g, " ");
  if (!text || text.length > 24) return "";
  if (/[@<>/\\0-9]/.test(text)) return "";
  if (!NAME_RE.test(text)) return "";
  return text;
}

export function firstNameFromDisplayName(value) {
  var text = String(value == null ? "" : value).trim();
  if (!text) return "";
  return cleanFirstName(text.split(/\s+/)[0]);
}

export function shelfNameFrom(allowlistDoc, profileDoc) {
  if (allowlistDoc && allowlistDoc.firstName != null && String(allowlistDoc.firstName).trim() !== "") {
    return cleanFirstName(allowlistDoc.firstName);
  }
  var fromProfile = profileDoc && cleanFirstName(profileDoc.firstName);
  return fromProfile || "";
}

export function profileSeed(allowlistDoc, profileDoc, displayName) {
  var fromAllow = allowlistDoc && cleanFirstName(allowlistDoc.firstName);
  if (fromAllow) return fromAllow;
  var fromProfile = profileDoc && cleanFirstName(profileDoc.firstName);
  if (fromProfile) return fromProfile;
  return firstNameFromDisplayName(displayName);
}

export function accountStatus(input) {
  var user = input && input.user;
  var allowlistDoc = input && input.allowlistDoc;
  var error = input && input.error;
  if (error) return "error";
  if (!user) return "signed-out";
  if (user.emailVerified !== true) return "needs-verify";
  if (!allowlistDoc || allowlistDoc.approved !== true) return "pending";
  return "approved";
}

export function friendlyAuthError(code) {
  if (typeof code !== "string") return GENERIC;
  if (Object.prototype.hasOwnProperty.call(AUTH_MESSAGES, code)) return AUTH_MESSAGES[code];
  return GENERIC;
}

export function isValidEmail(value) {
  var text = String(value == null ? "" : value).trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);
}

export function passwordProblem(value) {
  var text = String(value == null ? "" : value);
  if (text.length >= 8) return "";
  return PASSWORD_HINT;
}
