/* Run every tests/check-*.mjs file. Usage: node scripts/run-check-tests.mjs */
import { readdirSync } from "fs";
import { spawnSync } from "child_process";
import path from "path";

const dir = path.resolve("tests");
const files = readdirSync(dir).filter((name) => name.startsWith("check-") && name.endsWith(".mjs")).sort();
let failed = 0;
for (const name of files) {
  const file = path.join(dir, name);
  const result = spawnSync(process.execPath, [file], { stdio: "inherit" });
  if (result.status) {
    failed += 1;
    console.error("failed " + name);
  }
}
if (failed) {
  console.error(failed + " check script" + (failed === 1 ? "" : "s") + " failed");
  process.exit(1);
}
console.log("ok " + files.length + " check scripts");
