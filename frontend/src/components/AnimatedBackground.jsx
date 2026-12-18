/**
 * Continuous playful kidswear background animation layer using MOWS Brand Elements:
 * soft cream/yellow/navy pastel blobs, floating Signature Crown, 3-spark accent, and hand-drawn stars.
 */
export default function AnimatedBackground() {
  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0" aria-hidden="true">
      {/* Drifting soft pastel wash circles */}
      <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#FEB50D]/12 blur-3xl animate-mows-bg-drift" />
      <div className="absolute top-1/3 -right-24 w-[28rem] h-[28rem] rounded-full bg-[#09226C]/6 blur-3xl animate-mows-bg-drift-reverse" />
      <div className="absolute bottom-24 left-1/4 w-80 h-80 rounded-full bg-[#FEB50D]/10 blur-3xl animate-mows-bg-drift" />

      {/* Brand Element: Hand-drawn Navy Star */}
      <svg
        className="w-8 h-8 text-[#09226C]/22 absolute top-44 left-[5%] animate-mows-spark hidden md:block"
        viewBox="0 0 36 36"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.8"
      >
        <path d="M18 4 L21.5 13 L31 14 L23.5 20.5 L25.5 30 L18 25 L10.5 30 L12.5 20.5 L5 14 L14.5 13 Z" strokeLinejoin="round" />
      </svg>

      {/* Brand Element: Golden Crown Signature Icon */}
      <svg
        className="w-10 h-10 text-[#FEB50D]/40 absolute top-[54%] right-[3.5%] animate-mows-twinkle hidden md:block"
        viewBox="0 0 44 38"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 25 L10 9 L19 19 L25 6 L33 19 L38 11 L36 25" />
        <path d="M8 31 Q22 26 36 29" stroke="#09226C" strokeOpacity="0.22" />
      </svg>

      {/* Brand Element: 3 Golden Sparks + Arc */}
      <svg
        className="w-10 h-10 text-[#FEB50D]/40 absolute top-[76%] left-[4%] animate-mows-spark hidden lg:block"
        viewBox="0 0 44 44"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
      >
        <path d="M10 18 L4 12" />
        <path d="M17 11 L15 3" />
        <path d="M26 16 L32 10" />
        <path d="M8 33 Q24 22 39 28" />
      </svg>

      <div className="absolute top-[28%] right-[10%] w-3.5 h-3.5 rounded-full bg-[#FEB50D]/35 animate-mows-float hidden lg:block" />
      <div className="absolute top-[66%] left-[13%] w-3 h-3 rounded-full bg-[#09226C]/14 animate-mows-float-slow hidden lg:block" />
    </div>
  );
}
