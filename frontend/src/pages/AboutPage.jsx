import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { DEFAULT_ABOUT_VALUES } from '../lib/fallbackData';
import {
  MowsBrushStroke,
  MowsThreeSparks,
  MowsYellowCrown,
} from '../components/MowsMotionElements';

export default function AboutPage() {
  const { settings } = useStore();

  const storyImage =
    settings.about_story_image || settings.about_preview_image || '/assets/about-preview.jpg';

  let brandValues = DEFAULT_ABOUT_VALUES;
  if (settings.about_values_json) {
    try {
      const parsed = JSON.parse(settings.about_values_json);
      if (Array.isArray(parsed) && parsed.length > 0) {
        brandValues = DEFAULT_ABOUT_VALUES.map((def, idx) => {
          const custom =
            parsed.find((x) => x && (x.key === def.key || x.title === def.title)) || parsed[idx];
          if (!custom) return def;
          return {
            ...def,
            ...custom,
            title: custom.title || def.title,
            desc: custom.desc || def.desc,
            img: custom.img || def.img,
            badge: custom.badge || def.badge,
            bg: custom.bg || def.bg,
          };
        });
      }
    } catch {}
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
      <div className="bg-white rounded-3xl border border-[#09226C]/10 p-8 sm:p-12 grid lg:grid-cols-12 gap-8 items-center shadow-xs">
        <div className="lg:col-span-7 space-y-4">
          <span className="inline-block px-3.5 py-1 rounded-full bg-[#FFF4D6] text-[#09226C] text-xs font-bold uppercase tracking-wider">
            Our Story
          </span>
          <h1 className="font-display text-3xl sm:text-5xl text-[#09226C] leading-tight relative inline-block">
            <span>WELCOME TO THE WORLD OF MOWS</span>
            <MowsBrushStroke className="w-56 h-3.5 mt-1" />
          </h1>
          <p className="text-base text-[#09226C]/80 leading-relaxed">
            At MOWS, we believe childhood is full of imagination, energy and individuality.
          </p>
          <p className="text-sm sm:text-base text-[#09226C]/75 leading-relaxed">
            Our inspiration comes from modern Korean fashion, street-style trends and the colourful personality of Indian kids. We aim to create clothing that brings together contemporary style, everyday comfort and playful creativity.
          </p>
          <p className="text-sm sm:text-base text-[#09226C]/75 leading-relaxed">
            From casual everyday outfits to statement streetwear looks, MOWS celebrates every child’s unique personality. <strong>Little styles. Big personalities.</strong>
          </p>
        </div>

        <div className="lg:col-span-5 bg-[#FFF9EB] rounded-3xl p-4 sm:p-5 border border-[#09226C]/10 flex items-center justify-center relative overflow-hidden">
          <MowsYellowCrown className="w-9 h-8 absolute top-3 right-4 z-10" />
          <img
            src={storyImage}
            alt="MOWS Kids Clothing Story"
            className="w-full max-w-xs aspect-[4/5] object-cover object-top rounded-2xl shadow-xs"
            onError={(e) => {
              e.currentTarget.src = '/assets/about-preview.jpg';
            }}
          />
        </div>
      </div>

      {/* Mission & Vision */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-[#09226C] text-white rounded-3xl p-8 space-y-3 shadow-xs">
          <h2 className="font-display text-2xl sm:text-3xl text-[#FEB50D]">Our Mission</h2>
          <p className="text-sm sm:text-base text-white/90 leading-relaxed">
            To create stylish, comfortable and expressive everyday clothing for boys aged 4–16 — designed for movement, play, discovery and confidence.
          </p>
        </div>
        <div className="bg-[#FEB50D] text-[#09226C] rounded-3xl p-8 space-y-3 shadow-xs">
          <h2 className="font-display text-2xl sm:text-3xl">Our Vision</h2>
          <p className="text-sm sm:text-base font-medium leading-relaxed">
            To build a recognised kidswear brand known for distinctive Korean-inspired designs, thoughtful quality and happy everyday experiences.
          </p>
        </div>
      </div>

      {/* Brand Values — WHAT WE STAND FOR */}
      <div className="bg-white rounded-3xl border border-[#09226C]/10 p-6 sm:p-8 shadow-xs">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2.5">
            <MowsThreeSparks className="w-6 h-6 sm:w-7 sm:h-7 -mt-2" />
            <h2 className="font-display text-3xl sm:text-4xl text-[#09226C] relative inline-block">
              WHAT WE STAND FOR
              <MowsBrushStroke className="w-full h-3 -mt-1 opacity-85" />
            </h2>
            <MowsYellowCrown className="w-7 h-6 sm:w-8 sm:h-7 -mt-2" />
          </div>
          <p className="text-xs sm:text-sm text-[#09226C]/70 mt-2">
            Crafted for play, comfort, and bold everyday self-expression.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {brandValues.map((item, idx) => {
            const defaultFallbackImg = DEFAULT_ABOUT_VALUES[idx]?.img || '/assets/values/creativity.jpg';
            return (
              <div
                key={item.key || item.title}
                className="group bg-[#FFF9EB] rounded-3xl p-3 border border-[#09226C]/10 shadow-2xs mows-card-hover flex flex-col justify-between relative overflow-hidden"
              >
                <span className="absolute top-4 right-4 z-10 w-6 h-6 rounded-full bg-white/90 text-[#FEB50D] text-xs font-bold flex items-center justify-center shadow-2xs animate-mows-twinkle">
                  {item.badge}
                </span>

                <div
                  className="aspect-square rounded-2xl overflow-hidden border border-[#09226C]/10 mb-3"
                  style={{ backgroundColor: item.bg }}
                >
                  <img
                    src={item.img || defaultFallbackImg}
                    alt={item.title}
                    loading="lazy"
                    className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                    onError={(e) => {
                      if (e.currentTarget.src !== window.location.origin + defaultFallbackImg) {
                        e.currentTarget.src = defaultFallbackImg;
                      }
                    }}
                  />
                </div>

                <div className="text-center px-1 pb-1 space-y-1">
                  <h3 className="font-display text-xl text-[#09226C] leading-none">{item.title}</h3>
                  <p className="text-xs text-[#09226C]/75 leading-snug">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="text-center">
        <Link
          to="/collections"
          className="inline-block px-8 py-3.5 rounded-full bg-[#09226C] text-white font-bold text-sm hover:bg-[#09226C]/90 mows-btn-bounce"
        >
          Explore Our Collections →
        </Link>
      </div>
    </div>
  );
}
