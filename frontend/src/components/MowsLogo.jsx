import { useEffect, useState } from 'react';
import { MowsBrushStroke, MowsThreeSparks, MowsYellowCrown } from './MowsMotionElements';

/**
 * Renders the brand-owner's supplied MOWS logo if placed at /assets/mows-logo.png (or configured in Admin),
 * and falls back cleanly to a faithful vector lockup preserving the original M-O-W-S + golden crown + "Mows Kids Clothing" design.
 * When `animated` is true, adds lively motion accents to the yellow crown, 3 yellow spark rays above M, and brush stroke underline.
 */
export default function MowsLogo({
  variant = 'dark',
  logoUrl = '/assets/mows-logo.png',
  logoLightUrl = '',
  className = 'h-11',
  animated = false,
}) {
  const [imgFailed, setImgFailed] = useState(false);

  const primaryStroke = variant === 'light' ? '#FFFFFF' : '#09226C';
  const subText = variant === 'light' ? '#FFF9EB' : '#09226C';

  const resolvedUrl =
    variant === 'light'
      ? logoLightUrl ||
        (!logoUrl || logoUrl === '/assets/mows-logo.png' ? '/assets/mows-logo-light.png' : logoUrl)
      : logoUrl || '/assets/mows-logo.png';

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedUrl]);

  if (resolvedUrl && !imgFailed) {
    const imgEl = (
      <img
        src={resolvedUrl}
        alt="Mows Kids Clothing"
        className={`${className} w-auto object-contain relative z-10`}
        onError={() => setImgFailed(true)}
      />
    );

    if (!animated) return imgEl;

    return (
      <span className="relative inline-flex items-center justify-center group">
        {/* Animated Golden 3-Spark Accent echoing the 3 yellow strokes above M */}
        <MowsThreeSparks className="w-4 h-4 sm:w-5 sm:h-5 absolute -top-1.5 -left-2 z-20 opacity-90" />
        {/* Animated Golden Crown glint echoing the crown above S */}
        <MowsYellowCrown className="w-5 h-4 sm:w-6 sm:h-5 absolute -top-2 -right-2 z-20 opacity-90" />
        {/* Subtle pulsing golden aura behind the yellow O */}
        <span className="pointer-events-none absolute inset-x-[32%] inset-y-[18%] rounded-full bg-[#FEB50D]/20 blur-md animate-mows-badge z-0" />
        {imgEl}
        {/* Animated Dry Brush Stroke Underline */}
        <MowsBrushStroke className="w-4/5 h-2.5 absolute -bottom-1 left-1/2 -translate-x-1/2 z-0 opacity-85" />
      </span>
    );
  }

  return (
    <div className={`inline-flex flex-col items-center select-none ${className}`} aria-label="MOWS Kids Clothing">
      <svg viewBox="0 0 180 74" className="h-full w-auto" role="img" aria-label="MOWS Kids Clothing">
        {/* Playful 3 Golden Spark Lines above M */}
        <g className={animated ? 'animate-mows-spark-2' : ''}>
          <path d="M9 22 L4 15" stroke="#FEB50D" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M16 17 L14 8" stroke="#FEB50D" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M24 19 L28 11" stroke="#FEB50D" strokeWidth="2.8" strokeLinecap="round" />
        </g>
        {/* Playful Golden Crown above the O/S */}
        <path
          d="M124 18 L121 7 L131 13 L137 4 L143 13 L153 7 L150 18 Z"
          fill="#FEB50D"
          stroke={primaryStroke}
          strokeWidth="2.4"
          strokeLinejoin="round"
          className={animated ? 'animate-mows-crown' : ''}
        />
        {/* M */}
        <text
          x="10"
          y="46"
          fill={primaryStroke}
          fontFamily="Fredoka, Poppins, sans-serif"
          fontWeight="700"
          fontSize="36"
          letterSpacing="-1"
        >
          M
        </text>
        {/* Golden O */}
        <circle
          cx="102"
          cy="34"
          r="14.5"
          fill="#FEB50D"
          stroke={primaryStroke}
          strokeWidth="3.2"
          className={animated ? 'animate-mows-badge' : ''}
        />
        <circle cx="102" cy="34" r="5" fill={variant === 'light' ? '#09226C' : '#FFF9EB'} />
        {/* W */}
        <text
          x="45"
          y="46"
          fill={primaryStroke}
          fontFamily="Fredoka, Poppins, sans-serif"
          fontWeight="700"
          fontSize="36"
          letterSpacing="-1"
        >
          W
        </text>
        {/* S */}
        <text
          x="126"
          y="46"
          fill={primaryStroke}
          fontFamily="Fredoka, Poppins, sans-serif"
          fontWeight="700"
          fontSize="36"
        >
          S
        </text>
        {/* — Mows Kids Clothing — */}
        <line x1="12" y1="61" x2="28" y2="61" stroke={subText} strokeWidth="1.8" strokeLinecap="round" />
        <text
          x="90"
          y="64.5"
          textAnchor="middle"
          fill={subText}
          fontFamily="Poppins, sans-serif"
          fontWeight="600"
          fontSize="11.5"
        >
          Mows Kids Clothing
        </text>
        <line x1="152" y1="61" x2="168" y2="61" stroke={subText} strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    </div>
  );
}
