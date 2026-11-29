import { createRequire } from "node:module";
import { unwrapCv } from "@/vision/unwrapCv";
import type { CV } from "@/vision/types";

let cached: Promise<CV> | null = null;

export function loadCv(): Promise<CV> {
  if (!cached) {
    cached = (async () => {
      const require = createRequire(import.meta.url);
      const mod = require("@techstark/opencv-js");
      return unwrapCv(mod);
    })();
  }
  return cached;
}
