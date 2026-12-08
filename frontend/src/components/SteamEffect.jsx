/**
 * src/components/SteamEffect.jsx
 * ----------------------------------------------------
 * Live animated rising steam wisps for hot meals,
 * or cool fresh aura for chilled dishes like Curd Rice.
 */

export default function SteamEffect({ isHot = true }) {
  if (!isHot) {
    return (
      <div className="steam-layer flex items-center justify-center" aria-hidden="true">
        <div className="relative w-44 h-24">
          <span className="cool-aura-dot absolute top-8 left-8 w-2.5 h-2.5 rounded-full bg-sky-300/70 blur-[1px]" />
          <span className="cool-aura-dot-delayed absolute top-4 right-10 w-3 h-3 rounded-full bg-emerald-300/60 blur-[1px]" />
          <span className="cool-aura-dot absolute bottom-4 left-1/2 w-2 h-2 rounded-full bg-white/80 blur-[1px]" />
        </div>
      </div>
    );
  }

  return (
    <div className="steam-layer" aria-hidden="true">
      <svg
        viewBox="0 0 240 160"
        fill="none"
        className="w-full h-full overflow-visible"
      >
        <path
          d="M78 135 C66 105, 92 85, 76 52 C64 28, 86 14, 78 0"
          stroke="rgba(255, 255, 255, 0.72)"
          strokeWidth="12"
          strokeLinecap="round"
          className="steam-wisp-1"
        />
        <path
          d="M124 142 C140 112, 108 88, 126 54 C138 30, 114 16, 122 2"
          stroke="rgba(255, 255, 255, 0.68)"
          strokeWidth="14"
          strokeLinecap="round"
          className="steam-wisp-2"
        />
        <path
          d="M166 132 C152 104, 178 82, 162 50 C150 26, 170 14, 164 2"
          stroke="rgba(255, 255, 255, 0.62)"
          strokeWidth="10"
          strokeLinecap="round"
          className="steam-wisp-3"
        />
      </svg>
    </div>
  );
}

