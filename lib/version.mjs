import { readFileSync } from "node:fs";

/**
 * Single source of truth for the package version.
 * `package.json` is always shipped (it is listed in `files`), and reading it
 * here keeps manifests/snapshots from drifting when only the package version
 * is bumped.
 */
function readPackageVersion() {
  try {
    const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
    return typeof manifest.version === "string" && manifest.version.trim() ? manifest.version.trim() : "0.0.0";
  } catch {
    return "0.0.0";
  }
}

export const PACKAGE_VERSION = readPackageVersion();
