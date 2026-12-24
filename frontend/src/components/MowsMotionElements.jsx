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

/**
 * Stylish animated streetwear AI robot mascot for the MOWS AI Stylist launcher.
 * Combines sleek robotic visor/antenna cues with MOWS navy, gold crown, and walking/hopping motion.
 */
export function MowsAiBotIcon({ className = 'w-8 h-8' }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={`${className} pointer-events-none select-none overflow-visible`}
      aria-hidden="true"
    >
      {/* Ground shadow scaling subtly with hop */}
      <ellipse cx="24" cy="43.5" rx="10" ry="2.2" fill="#09226C" className="animate-mows-bot-shadow" />

      <g className="animate-mows-bot-hop">
        {/* Crown-style AI Antenna Beacon */}
        <path
          d="M19 10 L17.5 5.2 L21.8 8 L24 4.2 L26.2 8 L30.5 5.2 L29 10"
          stroke="#FEB50D"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="#FEB50D"
          fillOpacity="0.22"
        />
        <circle cx="24" cy="3.6" r="1.6" fill="#FEB50D" />

        {/* Ear Pods / Headphones */}
        <rect x="10.2" y="14.5" width="3.2" height="7" rx="1.6" fill="#FEB50D" stroke="#09226C" strokeWidth="1.2" />
        <rect x="34.6" y="14.5" width="3.2" height="7" rx="1.6" fill="#FEB50D" stroke="#09226C" strokeWidth="1.2" />

        {/* Head / Visor Shell */}
        <rect x="13" y="10.5" width="22" height="14.5" rx="5.5" fill="#09226C" stroke="#FFF9EB" strokeWidth="1.2" />
        {/* Sleek Digital Visor */}
        <rect x="15.6" y="13.5" width="16.8" height="8.5" rx="3.4" fill="#102F8C" stroke="#FEB50D" strokeOpacity="0.55" strokeWidth="0.9" />

        {/* Blinking LED Eyes + Subtle Smile Arc */}
        <g className="animate-mows-bot-blink">
          <rect x="18.2" y="15.8" width="3.2" height="3.8" rx="1.5" fill="#FEB50D" />
          <rect x="26.6" y="15.8" width="3.2" height="3.8" rx="1.5" fill="#FEB50D" />
        </g>
        <path d="M21.8 20.3 Q24 21.6 26.2 20.3" stroke="#FFF9EB" strokeWidth="1.3" strokeLinecap="round" />

        {/* Left Steady Arm */}
        <path d="M14.5 27.5 L10.8 32" stroke="#09226C" strokeWidth="3.1" strokeLinecap="round" />
        <circle cx="10.5" cy="32.4" r="1.7" fill="#FEB50D" stroke="#09226C" strokeWidth="1.1" />

        {/* Right Waving Arm */}
        <g className="animate-mows-bot-wave">
          <path d="M33.5 27.5 L38.2 23.2" stroke="#09226C" strokeWidth="3.1" strokeLinecap="round" />
          <circle cx="38.5" cy="22.8" r="1.9" fill="#FEB50D" stroke="#09226C" strokeWidth="1.1" />
        </g>

        {/* Streetwear Bot Hoodie Torso */}
        <rect x="15.8" y="25.5" width="16.4" height="10.5" rx="4.2" fill="#09226C" />
        <path d="M19.8 25.6 Q24 28.4 28.2 25.6" stroke="#FEB50D" strokeWidth="1.4" strokeLinecap="round" />
        {/* Stylized 'M' emblem on chest */}
        <path
          d="M21.2 32.8 V29.3 L24 31.6 L26.8 29.3 V32.8"
          stroke="#FEB50D"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Alternating Walking Sneaker Legs */}
        <g className="animate-mows-bot-step-l">
          <rect x="18.2" y="35.5" width="3.6" height="4.8" rx="1.6" fill="#09226C" />
          <rect x="17.2" y="39.2" width="5.4" height="2.4" rx="1.2" fill="#FEB50D" stroke="#09226C" strokeWidth="0.9" />
        </g>
        <g className="animate-mows-bot-step-r">
          <rect x="26.2" y="35.5" width="3.6" height="4.8" rx="1.6" fill="#09226C" />
          <rect x="25.4" y="39.2" width="5.4" height="2.4" rx="1.2" fill="#FEB50D" stroke="#09226C" strokeWidth="0.9" />
        </g>
      </g>
    </svg>
  );
}
