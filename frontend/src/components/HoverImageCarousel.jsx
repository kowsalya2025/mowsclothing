import { useEffect, useMemo, useState } from 'react';

/**
 * Reusable hover-activated image carousel with smooth zoom & crossfade transition.
 * If multiple images are provided, hovering cycles through every uploaded image on a
 * fixed interval and resets cleanly back to the primary image on mouse leave.
 */
export function buildImageList(sources = [], fallback = '') {
  const seen = new Set();
  const list = [];
  for (const src of sources) {
    if (typeof src !== 'string') continue;
    const clean = src.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    list.push(clean);
  }
  if (list.length === 0 && fallback) {
    list.push(fallback);
  }
  return list;
}

export default function HoverImageCarousel({
  images = [],
  fallbackSrc = '/assets/products/mini-rebels-tee.jpg',
  alt = 'MOWS Kids Clothing',
  className = 'w-full h-full object-cover object-top',
  intervalMs = 1500,
  initialDelayMs = 380,
  zoomClass = 'scale-[1.08]',
  hovered,
  showDots = true,
  lazy = true,
}) {
  const validImages = useMemo(() => buildImageList(images, fallbackSrc), [images, fallbackSrc]);
  const [localHovered, setLocalHovered] = useState(false);
  const [hasHovered, setHasHovered] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  const isHovered = hovered !== undefined ? hovered : localHovered;

  useEffect(() => {
    if (isHovered) setHasHovered(true);
  }, [isHovered]);

  useEffect(() => {
    if (activeIdx >= validImages.length) {
      setActiveIdx(0);
    }
  }, [validImages.length, activeIdx]);

  useEffect(() => {
    if (!isHovered || validImages.length <= 1) {
      setActiveIdx(0);
      return undefined;
    }

    let repeatTimer = null;
    const firstTimer = setTimeout(() => {
      setActiveIdx((prev) => (prev + 1) % validImages.length);
      repeatTimer = setInterval(() => {
        setActiveIdx((prev) => (prev + 1) % validImages.length);
      }, intervalMs);
    }, initialDelayMs);

    return () => {
      clearTimeout(firstTimer);
      if (repeatTimer) clearInterval(repeatTimer);
    };
  }, [isHovered, validImages.length, intervalMs, initialDelayMs]);

  const handleMouseEnter = hovered === undefined ? () => setLocalHovered(true) : undefined;
  const handleMouseLeave = hovered === undefined ? () => setLocalHovered(false) : undefined;

  if (validImages.length <= 1) {
    const src = validImages[0] || fallbackSrc;
    return (
      <div
        className="relative w-full h-full overflow-hidden"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <img
          src={src}
          alt={alt}
          loading={lazy ? 'lazy' : undefined}
          className={`${className} transition-transform duration-500 ease-out ${isHovered ? zoomClass : 'group-hover:scale-108'}`}
          onError={(e) => {
            if (fallbackSrc && e.currentTarget.src !== fallbackSrc) {
              e.currentTarget.src = fallbackSrc;
            }
          }}
        />
      </div>
    );
  }

  const slidesToRender = hasHovered ? validImages : [validImages[0]];

  return (
    <div
      className="relative w-full h-full overflow-hidden"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {slidesToRender.map((src, idx) => {
        const isCurrent = idx === activeIdx;
        return (
          <img
            key={`${src}-${idx}`}
            src={src}
            alt={`${alt}${validImages.length > 1 ? ` (${idx + 1}/${validImages.length})` : ''}`}
            loading={lazy && idx === 0 ? 'lazy' : undefined}
            className={`absolute inset-0 ${className} transition-all duration-700 ease-out ${
              isCurrent
                ? `opacity-100 z-[1] ${isHovered ? zoomClass : 'scale-100'}`
                : 'opacity-0 z-0 scale-100 pointer-events-none'
            }`}
            onError={(e) => {
              if (fallbackSrc && e.currentTarget.src !== fallbackSrc) {
                e.currentTarget.src = fallbackSrc;
              }
            }}
          />
        );
      })}

      {showDots && validImages.length > 1 && (
        <div
          className={`absolute bottom-2 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/85 backdrop-blur-xs shadow-2xs pointer-events-none transition-opacity duration-300 ${
            isHovered ? 'opacity-100' : 'opacity-0'
          }`}
          aria-hidden="true"
        >
          {validImages.map((_, idx) => (
            <span
              key={idx}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                idx === activeIdx ? 'w-3.5 bg-[#09226C]' : 'w-1.5 bg-[#09226C]/30'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
