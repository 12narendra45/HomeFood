/**
 * src/components/ScrollStory.jsx
 * ----------------------------------------------------
 * 3D Frame-by-Frame Scroll Storytelling Engine (192 WebP Frames)
 * Smoothly scrubs through Kitchen -> Cooking -> Packing -> Plated Meal
 * using requestAnimationFrame + linear interpolation (lerp).
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ChefHat } from 'lucide-react';
import { STORY_CHAPTERS, TOTAL_FRAMES } from '../data/storyChapters';
import { drawImageCover, useFramePreloader } from '../hooks/useFramePreloader';
import '../styles/scrollStory.css';

export default function ScrollStory() {
  const trackRef = useRef(null);
  const canvasRef = useRef(null);
  const targetFrameRef = useRef(0);
  const currentFrameRef = useRef(0);

  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const { imagesRef, progressPercent, firstFrameReady, isFullyLoaded } =
    useFramePreloader(TOTAL_FRAMES);

  // Locate nearest loaded frame so fast scrolling never shows a blank canvas
  const getNearestLoadedFrame = useCallback(
    (index) => {
      const images = imagesRef.current;
      if (images[index]) return images[index];

      for (let offset = 1; offset < TOTAL_FRAMES; offset += 1) {
        if (index - offset >= 0 && images[index - offset]) return images[index - offset];
        if (index + offset < TOTAL_FRAMES && images[index + offset]) return images[index + offset];
      }
      return null;
    },
    [imagesRef]
  );

  // Draw frame 1 immediately once ready
  useEffect(() => {
    if (firstFrameReady && canvasRef.current && imagesRef.current[0]) {
      drawImageCover(canvasRef.current, imagesRef.current[0]);
    }
  }, [firstFrameReady, imagesRef]);

  // Bind scroll listener + smooth RAF render loop
  useEffect(() => {
    let rafId = null;
    let lastDrawnIdx = -1;

    const handleScroll = () => {
      const track = trackRef.current;
      if (!track) return;

      const rect = track.getBoundingClientRect();
      const scrollableDistance = track.offsetHeight - window.innerHeight;
      if (scrollableDistance <= 0) return;

      const rawProgress = Math.min(Math.max(-rect.top / scrollableDistance, 0), 1);
      targetFrameRef.current = rawProgress * (TOTAL_FRAMES - 1);

      const chapterIdx = STORY_CHAPTERS.findIndex(
        (ch) => rawProgress >= ch.start && rawProgress < ch.end
      );
      if (chapterIdx !== -1) {
        setActiveChapterIdx(chapterIdx);
      }
    };

    const renderLoop = () => {
      // Smooth lerp toward target frame for cinema-grade scroll inertia
      const diff = targetFrameRef.current - currentFrameRef.current;
      if (Math.abs(diff) > 0.05) {
        currentFrameRef.current += diff * 0.18;
      } else {
        currentFrameRef.current = targetFrameRef.current;
      }

      const frameIdx = Math.min(
        TOTAL_FRAMES - 1,
        Math.max(0, Math.round(currentFrameRef.current))
      );

      if (frameIdx !== lastDrawnIdx && canvasRef.current) {
        const img = getNearestLoadedFrame(frameIdx);
        if (img) {
          drawImageCover(canvasRef.current, img);
          lastDrawnIdx = frameIdx;
        }
      }

      rafId = window.requestAnimationFrame(renderLoop);
    };

    const handleResize = () => {
      const img = getNearestLoadedFrame(Math.round(currentFrameRef.current));
      if (img && canvasRef.current) {
        drawImageCover(canvasRef.current, img);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize);
    handleScroll();
    rafId = window.requestAnimationFrame(renderLoop);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [getNearestLoadedFrame]);

  return (
    <section id="story" ref={trackRef} className="story-track">
      <div className="story-sticky-viewport">
        {/* Fullscreen 3D Scrubbing Canvas */}
        <canvas ref={canvasRef} className="story-canvas" aria-label="HomeFood kitchen to meal animation" />

        {/* Left readability scrim + seamless bottom blend */}
        <div className="story-left-scrim" />
        <div className="story-bottom-blend" />

        {/* Non-blocking Frame Preload Indicator */}
        {!isFullyLoaded && (
          <div className="story-preload-toast">
            <ChefHat className="w-4 h-4 text-terracotta-500 animate-pulse" />
            <div>
              <p className="story-preload-label">
                Preparing Kitchen Experience • {progressPercent}%
              </p>
              <progress
                className="story-preload-bar mt-1 block"
                value={progressPercent}
                max="100"
              />
            </div>
          </div>
        )}

        {/* Synced Story Text Overlays */}
        <div className="story-overlay-container">
          <div className="story-chapter-stage">
            {STORY_CHAPTERS.map((chapter, idx) => {
              const isVisible = idx === activeChapterIdx;
              return (
                <div
                  key={chapter.id}
                  data-visible={isVisible}
                  className="story-chapter-card absolute inset-0 flex flex-col justify-center"
                >
                  <span className="story-chapter-badge">
                    {chapter.badge}
                  </span>

                  <h1 className="story-chapter-title">
                    {chapter.title}
                  </h1>

                  <p className="story-chapter-subtitle">
                    {chapter.subtitle}
                  </p>

                  {chapter.showScrollCue && (
                    <div className="story-scroll-cue">
                      <span className="story-scroll-cue-ring">
                        <ArrowDown className="w-4 h-4 scroll-cue-icon" />
                      </span>
                      <span>Scroll slowly to watch your meal being prepared</span>
                    </div>
                  )}

                  {chapter.showCta && (
                    <div>
                      <a href="#menu" className="story-cta-btn">
                        Explore Today&apos;s Bowls
                        <ArrowDown className="w-4 h-4" />
                      </a>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Minimal Chapter Progress Dots on Right Edge */}
        <div className="story-dots-rail" aria-hidden="true">
          {STORY_CHAPTERS.map((chapter, idx) => (
            <span
              key={chapter.id}
              data-active={idx === activeChapterIdx}
              className="story-dot"
            />
          ))}
        </div>
      </div>
    </section>
  );
}
