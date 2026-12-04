/* Test stand-in. The site never requests this file. */
function root() {
  var stub = window.__fbStub || (window.__fbStub = {});
  if (!Array.isArray(stub.log)) stub.log = [];
  if (!stub.errors || typeof stub.errors !== "object") stub.errors = {};
  return stub;
}

export function initializeApp(config) {
  var stub = root();
  stub.log.push({ fn: "initializeApp", projectId: config && config.projectId });
  return { name: "stub", options: config || {} };
}
