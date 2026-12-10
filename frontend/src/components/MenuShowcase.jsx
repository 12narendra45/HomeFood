/**
 * src/components/MenuShowcase.jsx
 * ----------------------------------------------------
 * Unified Single-Section Menu Specials Experience (#menu):
 * 1. Scroll 0% -> 72%: 94-frame canvas plays the 6 brass bowls descending
 *    and landing onto the round wooden dining table.
 * 2. Scroll 72% -> 100%: Crossfades inside the SAME viewport into the
 *    Single Interactive 3D Round Table (max 6 Specials on left) + Details (right).
 * Remaining catalog items appear cleanly in FullMenuSection (#full-menu) below.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  Snowflake,
  UtensilsCrossed,
} from 'lucide-react';
import { drawImageCover, useFramePreloader } from '../hooks/useFramePreloader';
import SteamEffect from './SteamEffect';
import DishDescription from './DishDescription';
import '../styles/menuShowcase.css';

const MENU_TRANSITION_FRAMES = 94;
const MAX_TABLE_BOWLS = 6;

export default function MenuShowcase({
  tableItems,
  remainingCount = 0,
  dataSource = 'loading',
  cart,
  onAddToCart,
  onUpdateQty,
}) {
  const trackRef = useRef(null);
  const canvasRef = useRef(null);
  const targetFrameRef = useRef(0);
  const currentFrameRef = useRef(0);

  const [isInteractive, setIsInteractive] = useState(false);
  const [rotationStep, setRotationStep] = useState(0);

  const { imagesRef, firstFrameReady } = useFramePreloader(
    MENU_TRANSITION_FRAMES,
    '/menu-frames'
  );

  const getNearestLoadedFrame = useCallback(
    (index) => {
      const images = imagesRef.current;
      if (images[index]) return images[index];

      for (let offset = 1; offset < MENU_TRANSITION_FRAMES; offset += 1) {
        if (index - offset >= 0 && images[index - offset]) return images[index - offset];
        if (index + offset < MENU_TRANSITION_FRAMES && images[index + offset]) {
          return images[index + offset];
        }
      }
      return null;
    },
    [imagesRef]
  );

  useEffect(() => {
    if (firstFrameReady && canvasRef.current && imagesRef.current[0]) {
      drawImageCover(canvasRef.current, imagesRef.current[0]);
    }
  }, [firstFrameReady, imagesRef]);

  // Scrub the 94 landing frames across the first 72% of #menu, then reveal interactive table
  useEffect(() => {
    let rafId = null;
    let lastDrawnIdx = -1;

    const handleScroll = () => {
      const track = trackRef.current;
      if (!track) return;

      const rect = track.getBoundingClientRect();
      const scrollableDistance = track.offsetHeight - window.innerHeight;
      if (scrollableDistance <= 0) return;

      const progress = Math.min(Math.max(-rect.top / scrollableDistance, 0), 1);

      const frameProgress = Math.min(progress / 0.72, 1);
      targetFrameRef.current = frameProgress * (MENU_TRANSITION_FRAMES - 1);
      setIsInteractive(progress >= 0.7);
    };

    const renderLoop = () => {
      const diff = targetFrameRef.current - currentFrameRef.current;
      if (Math.abs(diff) > 0.05) {
        currentFrameRef.current += diff * 0.22;
      } else {
        currentFrameRef.current = targetFrameRef.current;
      }

      const frameIdx = Math.min(
        MENU_TRANSITION_FRAMES - 1,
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

  // Strictly show up to 6 Special bowls on the single 3D oak table (no Table 2!)
  const bowlsOnTable = tableItems.slice(0, MAX_TABLE_BOWLS);
  const count = bowlsOnTable.length;
  const activeIndex = count > 0 ? ((rotationStep % count) + count) % count : 0;
  const activeDish = bowlsOnTable[activeIndex] || null;

  const rotateToIndex = (targetIdx) => {
    if (count <= 1) return;
    let delta = targetIdx - activeIndex;
    if (delta > count / 2) delta -= count;
    if (delta < -count / 2) delta += count;
    setRotationStep((prev) => prev + delta);
  };

  const cartItem = activeDish
    ? cart.find((c) => c.menuAvailabilityId === activeDish.menuAvailabilityId)
    : null;

  return (
    <section id="menu" ref={trackRef} className="menu-unified-track">
      <div className="menu-sticky-stage">
        {/* LAYER 1: 94-Frame Bowl Descent Video Canvas (Desktop) */}
        <div className="menu-frames-layer" data-interactive={isInteractive}>
          <canvas
            ref={canvasRef}
            className="menu-landing-canvas"
            aria-label="Brass food bowls descending onto round wooden table"
          />
          <div className="menu-landing-top-blend" />
        </div>

        {/* LAYER 2: Interactive 3D Oak Table (Left) + Special Dish Details (Right) */}
        <div data-interactive={isInteractive} className="menu-interactive-layer">
          <div className="max-w-7xl mx-auto">
            {/* Section Header */}
            <div className="menu-header-reveal">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-terracotta-600 mb-1.5">
                  <span>Today&apos;s Kitchen Specials</span>
                  {dataSource === 'live' && (
                    <span className="px-2 py-0.5 rounded-full bg-sage-600/10 text-sage-600">
                      Live
                    </span>
                  )}
                </div>
                <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-espresso-900 tracking-tight">
                  Pick Today&apos;s Special Bowl
                </h2>
              </div>

              {remainingCount > 0 && (
                <a href="#full-menu" className="menu-cat-btn" data-selected="true">
                  <span className="inline-flex items-center gap-1.5">
                    Explore {remainingCount} More Dishes
                    <ArrowDown className="w-3.5 h-3.5" />
                  </span>
                </a>
              )}
            </div>

            {/* Split Layout: LEFT = Single 3D Round Table | RIGHT = Details (or No Specials Today) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* LEFT SIDE: Interactive 3D Round Table Carousel */}
              <div className="menu-table-col">
                <div className="round-table-stage">
                  <img
                    src="/menu/table.webp"
                    alt="Oak round dining table"
                    className="round-table-photo"
                  />

                  {bowlsOnTable.map((item, idx) => {
                    const isActive = idx === activeIndex;
                    const slotIdx = ((idx - activeIndex) + count) % count;

                    return (
                      <button
                        key={item.menuAvailabilityId}
                        type="button"
                        onClick={() => rotateToIndex(idx)}
                        data-active={isActive}
                        data-count={count}
                        data-slot={slotIdx}
                        aria-label={`Select ${item.name}`}
                        className="round-table-bowl"
                      >
                        {isActive && <div className="active-bowl-halo" />}
                        {isActive && <SteamEffect isHot={item.isHot} />}
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="bowl-image select-none"
                        />
                      </button>
                    );
                  })}
                </div>

                {/* Rotate Table Controls */}
                {count > 0 ? (
                  <div className="flex items-center gap-4 mt-1">
                    <button
                      type="button"
                      onClick={() => setRotationStep((prev) => prev - 1)}
                      aria-label="Rotate table left"
                      className="menu-rotate-btn"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>

                    <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-cream-200/65 text-xs font-semibold text-espresso-700">
                      {activeIndex + 1} / {count} Specials
                    </span>

                    <button
                      type="button"
                      onClick={() => setRotationStep((prev) => prev + 1)}
                      aria-label="Rotate table right"
                      className="menu-rotate-btn"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                ) : (
                  <span className="inline-flex items-center px-4 py-1.5 rounded-full bg-cream-200/65 text-xs font-semibold text-espresso-700 mt-1">
                    0 Specials on Table
                  </span>
                )}
              </div>

              {/* RIGHT SIDE: Food Details & Switcher, or No Specials Today */}
              {activeDish ? (
                <div className="menu-details-col">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                        activeDish.isVeg
                          ? 'border-sage-600/30 bg-sage-600/10 text-sage-600'
                          : 'border-red-600/30 bg-red-600/10 text-red-700'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          activeDish.isVeg ? 'bg-sage-600' : 'bg-red-600'
                        }`}
                      />
                      {activeDish.isVeg ? 'Pure Veg' : 'Non-Veg'}
                    </span>

                    <span className="px-3 py-1 rounded-full text-xs font-semibold bg-cream-200/80 text-espresso-700 uppercase tracking-wide">
                      {activeDish.category} • {activeDish.portionSize}
                    </span>

                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-terracotta-600">
                      {activeDish.isHot ? (
                        <>
                          <Flame className="w-3.5 h-3.5" /> Served Piped Hot
                        </>
                      ) : (
                        <>
                          <Snowflake className="w-3.5 h-3.5" /> Served Cool &amp; Fresh
                        </>
                      )}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display text-2xl sm:text-3xl font-semibold text-espresso-900 leading-tight mb-2">
                      {activeDish.name}
                    </h3>
                    <DishDescription text={activeDish.description} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-cream-100 border border-cream-200/80">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-espresso-700/80 block">
                        Meal Price
                      </span>
                      <span className="font-display text-3xl sm:text-4xl font-bold text-espresso-900">
                        ₹{activeDish.price}
                      </span>
                    </div>

                    <div className="text-right space-y-0.5">
                      <div className="text-sm font-bold text-sage-600">
                        {activeDish.availableQuantity} bowls left today
                      </div>
                      <div className="inline-flex items-center gap-1.5 text-xs text-espresso-700">
                        <Clock className="w-3.5 h-3.5 text-terracotta-500" />
                        Order ahead for fresh home cooking
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    {cartItem ? (
                      <div className="inline-flex items-center gap-4 px-5 py-2.5 rounded-full bg-espresso-900 text-cream-50 shadow-md">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(activeDish.menuAvailabilityId, cartItem.quantity - 1)
                          }
                          aria-label="Decrease quantity"
                          className="w-7 h-7 rounded-full bg-white/15 hover:bg-terracotta-500 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="font-bold text-base min-w-[2ch] text-center">
                          {cartItem.quantity} in cart
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(activeDish.menuAvailabilityId, cartItem.quantity + 1)
                          }
                          aria-label="Increase quantity"
                          className="w-7 h-7 rounded-full bg-white/15 hover:bg-terracotta-500 flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAddToCart(activeDish)}
                        className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-terracotta-500 hover:bg-terracotta-600 text-white font-semibold text-base shadow-lg shadow-terracotta-500/20 transition-all cursor-pointer"
                      >
                        <ShoppingBag className="w-4 h-4" />
                        Add to Cart • ₹{activeDish.price}
                      </button>
                    )}
                  </div>

                  <div className="pt-4 border-t border-cream-200 space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-espresso-700/80">
                      On Today&apos;s Table ({count})
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {bowlsOnTable.map((item, idx) => (
                        <button
                          key={item.menuAvailabilityId}
                          type="button"
                          onClick={() => rotateToIndex(idx)}
                          data-selected={idx === activeIndex}
                          className="menu-quick-btn"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="w-9 h-9 rounded-full object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-espresso-900 truncate">
                                {item.name}
                              </p>
                              <p className="text-[11px] text-espresso-700 capitalize">
                                {item.category} • {item.isVeg ? 'Veg' : 'Non-Veg'}
                              </p>
                            </div>
                          </div>
                          <span className="text-xs font-bold text-terracotta-600 shrink-0 pr-1">
                            ₹{item.price}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="menu-details-col">
                  <div className="menu-empty-panel">
                    <div className="menu-empty-icon">
                      {dataSource === 'loading' ? (
                        <Loader2 className="w-6 h-6 animate-spin" />
                      ) : (
                        <UtensilsCrossed className="w-6 h-6" />
                      )}
                    </div>
                    <h3 className="menu-empty-title">
                      {dataSource === 'loading'
                        ? 'Loading today’s specials...'
                        : 'No specials today'}
                    </h3>
                    <p className="menu-empty-text">
                      {dataSource === 'loading'
                        ? 'Checking our kitchen table for today’s featured special bowls.'
                        : remainingCount > 0
                          ? `No special bowls have been placed on today’s table. All ${remainingCount} available dishes are ready in the full menu below.`
                          : 'No special bowls have been placed on today’s table yet. Check back shortly or explore our meal plans below.'}
                    </p>
                    {remainingCount > 0 && dataSource !== 'loading' && (
                      <a href="#full-menu" className="menu-cat-btn mt-1" data-selected="true">
                        <span className="inline-flex items-center gap-1.5">
                          Explore Full Menu ({remainingCount})
                          <ArrowDown className="w-3.5 h-3.5" />
                        </span>
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
