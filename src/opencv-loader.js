/**
 * Phase 2: lazy-load the packaged OpenCV.js build.
 * OpenCV is used for edges, contours, and region geometry. If it fails to
 * initialize, callers fall back to canvas-only analysis.
 */
import { assetUrl } from "./assets.js";

let loadPromise = null;

export function loadOpenCv() {
  if (loadPromise) return loadPromise;
  loadPromise = new Promise((resolve, reject) => {
    const finish = async () => {
      try {
        let cv = globalThis.cv;
        if (cv && typeof cv.then === "function") cv = await cv;
        if (!cv) throw new Error("OpenCV.js did not attach to the page.");
        if (cv.Mat) {
          globalThis.cv = cv;
          resolve(cv);
          return;
        }
        const started = Date.now();
        const timer = setInterval(() => {
          if (cv.Mat) {
            clearInterval(timer);
            globalThis.cv = cv;
            resolve(cv);
          } else if (Date.now() - started > 20000) {
            clearInterval(timer);
            reject(new Error("OpenCV.js initialization timed out."));
          }
        }, 50);
        cv.onRuntimeInitialized = () => {
          clearInterval(timer);
          globalThis.cv = cv;
          resolve(cv);
        };
      } catch (error) {
        reject(error);
      }
    };

    if (globalThis.cv) {
      finish();
      return;
    }

    const script = document.createElement("script");
    script.src = assetUrl("vendor/opencv/opencv.js");
    script.async = true;
    script.onload = finish;
    script.onerror = () => reject(new Error("Could not load local OpenCV.js."));
    document.head.appendChild(script);
  }).catch((error) => {
    loadPromise = null;
    throw error;
  });
  return loadPromise;
}
