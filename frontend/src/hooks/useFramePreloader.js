/**
 * src/hooks/useFramePreloader.js
 * ----------------------------------------------------
 * Reusable progressive preloader for WebP animation frame sequences
 * and high-DPI cover-fit canvas renderer.
 */

import { useEffect, useRef, useState } from 'react';
import { TOTAL_FRAMES } from '../data/storyChapters';

const buildFrameUrl = (basePath, index) => {
  const padded = String(index).padStart(4, '0');
  return `${basePath}/frame_${padded}.webp`;
};

/**
 * Draws an image onto a canvas using CSS `object-fit: cover` math
 * so 16:9 frames stay sharp and centered across all screen sizes.
 */
export function drawImageCover(canvas, img) {
  if (!canvas || !img || !img.complete || img.naturalWidth === 0) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const targetWidth = Math.round(rect.width * dpr);
  const targetHeight = Math.round(rect.height * dpr);

  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
  }

  const canvasRatio = canvas.width / canvas.height;
  const imgRatio = img.naturalWidth / img.naturalHeight;

  let drawWidth = canvas.width;
  let drawHeight = canvas.height;
  let offsetX = 0;
  let offsetY = 0;

  if (canvasRatio > imgRatio) {
    drawHeight = canvas.width / imgRatio;
    offsetY = (canvas.height - drawHeight) / 2;
  } else {
    drawWidth = canvas.height * imgRatio;
    offsetX = (canvas.width - drawWidth) / 2;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
}

export function useFramePreloader(totalFrames = TOTAL_FRAMES, basePath = '/frames') {
  const imagesRef = useRef(new Array(totalFrames));
  const [loadedCount, setLoadedCount] = useState(0);
  const [firstFrameReady, setFirstFrameReady] = useState(false);

  useEffect(() => {
    let isCancelled = false;
    imagesRef.current = new Array(totalFrames);

    const loadSingleFrame = (frameIndex) =>
      new Promise((resolve) => {
        const img = new Image();
        img.src = buildFrameUrl(basePath, frameIndex + 1);
        img.onload = () => {
          if (!isCancelled) {
            imagesRef.current[frameIndex] = img;
            setLoadedCount((prev) => prev + 1);
            if (frameIndex === 0) setFirstFrameReady(true);
          }
          resolve();
        };
        img.onerror = () => resolve();
      });

    // Prioritize frame 1 for instant first paint, then load remaining frames in batches
    const loadAllFrames = async () => {
      await loadSingleFrame(0);
      const batchSize = 12;
      for (let i = 1; i < totalFrames; i += batchSize) {
        if (isCancelled) break;
        const batch = [];
        for (let j = i; j < Math.min(i + batchSize, totalFrames); j += 1) {
          batch.push(loadSingleFrame(j));
        }
        await Promise.all(batch);
      }
    };

    loadAllFrames();

    return () => {
      isCancelled = true;
    };
  }, [totalFrames, basePath]);

  const progressPercent = Math.round((loadedCount / totalFrames) * 100);

  return {
    imagesRef,
    loadedCount,
    progressPercent,
    firstFrameReady,
    isFullyLoaded: loadedCount >= totalFrames,
  };
}
