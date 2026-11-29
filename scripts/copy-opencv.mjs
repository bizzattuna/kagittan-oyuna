// OpenCV.js'i public/ altına kopyalar; Web Worker onu buradan indirir ve Service Worker önbelleğe alır.
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const src = join(dirname(require.resolve("@techstark/opencv-js/package.json")), "dist", "opencv.js");
mkdirSync("public/opencv", { recursive: true });
copyFileSync(src, "public/opencv/opencv.js");
console.log("opencv.js -> public/opencv/opencv.js");
