/**
 * Playful animated vector motion graphics matching the MOWS hand-drawn brush brand identity:
 * - 3 Golden Yellow Spark Lines (above M)
 * - Golden Yellow Hand-Drawn Crown (above S)
 * - Textured Dry-Brush Stroke Motion Ribbons
 */

export function MowsThreeSparks({ className = 'w-8 h-8', flip = false }) {
  return (
    <svg
      viewBox="0 0 46 44"
      fill="none"
      className={`${className} ${flip ? '-scale-x-100' : ''} pointer-events-none select-none`}
      aria-hidden="true"
    >
      <path
        d="M8 28 L3 17"
        stroke="#FEB50D"
        strokeWidth="4.4"
        strokeLinecap="round"
        className="animate-mows-spark-1"
      />
      <path
        d="M19 20 L17 5"
        stroke="#FEB50D"
        strokeWidth="4.8"
        strokeLinecap="round"
        className="animate-mows-spark-2"
      />
      <path
        d="M30 22 L38 11"
        stroke="#FEB50D"
        strokeWidth="4.4"
        strokeLinecap="round"
        className="animate-mows-spark-3"
      />
    </svg>
  );
}

export function MowsYellowCrown({ className = 'w-10 h-9' }) {
  return (
    <svg
      viewBox="0 0 56 46"
      fill="none"
      className={`${className} animate-mows-crown pointer-events-none select-none`}
      aria-hidden="true"
    >
      <path
        d="M9 32 L6 12 L19 22 L28 7 L37 22 L49 11 L46 32"
        stroke="#FEB50D"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9 38 Q27 33 47 37"
        stroke="#FEB50D"
        strokeWidth="3.8"
        strokeLinecap="round"
        className="animate-mows-brush-draw"
      />
    </svg>
  );
}

export function MowsBrushStroke({
  className = 'w-48 h-7',
  color = '#FEB50D',
  secondaryColor = '#09226C',
  showSecondary = false,
}) {
  return (
    <svg
      viewBox="0 0 320 34"
      fill="none"
      preserveAspectRatio="none"
      className={`${className} pointer-events-none select-none`}
      aria-hidden="true"
    >
      {showSecondary && (
        <path
          d="M10 25 Q140 12 310 21"
          stroke={secondaryColor}
          strokeOpacity="0.22"
          strokeWidth="6"
          strokeLinecap="round"
        />
      )}
      <path
        d="M6 21 Q145 5 314 14"
        stroke={color}
        strokeWidth="6.5"
        strokeLinecap="round"
        className="animate-mows-brush-draw"
      />
      <path
        d="M28 27 Q165 16 292 22"
        stroke={color}
        strokeOpacity="0.65"
        strokeWidth="3"
        strokeLinecap="round"
        className="animate-mows-brush-draw"
      />
    </svg>
  );
}

/**
 * Non-intrusive animated MOWS brand motion graphics for Homepage Hero Banners:
 * Animates the yellow 3-spark rays, yellow crown, and sweeping dry-brush strokes
 * cleanly along the banner corners/edges without blocking center models or text.
 */
export function HeroMotionGraphics({ isFullBanner = false }) {
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-10" aria-hidden="true">
      {/* Top-Left Animated 3 Yellow Lines (matching rays above M) */}
      <div
        className={`absolute ${
          isFullBanner ? 'top-2.5 left-2.5 sm:top-4 sm:left-4' : 'top-4 left-4 sm:top-6 sm:left-8'
        }`}
      >
        <MowsThreeSparks className="w-7 h-7 sm:w-9 sm:h-9 drop-shadow-xs" />
      </div>

      {/* Top-Right Animated Yellow Crown */}
      <div
        className={`absolute ${
          isFullBanner ? 'top-2.5 right-3 sm:top-4 sm:right-5' : 'top-5 right-5 sm:top-7 sm:right-10'
        }`}
      >
        <MowsYellowCrown className="w-9 h-8 sm:w-11 sm:h-10 drop-shadow-xs" />
      </div>

      {/* Sweeping Animated Golden Dry-Brush Motion Stroke at Bottom-Left */}
      <svg
        viewBox="0 0 260 56"
        fill="none"
        className="hidden sm:block absolute -bottom-1 -left-3 w-48 lg:w-64 h-12 opacity-90 animate-mows-swoosh"
      >
        <path
          d="M-8 46 Q95 16 245 34"
          stroke="#FEB50D"
          strokeWidth="8"
          strokeLinecap="round"
          className="animate-mows-brush-draw"
        />
        <path
          d="M12 52 Q120 28 232 43"
          stroke="#09226C"
          strokeOpacity="0.22"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>

      {/* Subtle Floating Golden Accent Dots */}
      <span className="hidden md:block absolute bottom-6 right-12 w-3 h-3 rounded-full bg-[#FEB50D]/75 animate-mows-float" />
      <span className="hidden md:block absolute top-1/2 left-5 w-2.5 h-2.5 rounded-full bg-[#FEB50D]/60 animate-mows-twinkle" />
    </div>
  );
}
