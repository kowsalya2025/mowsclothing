import { Link } from 'react-router-dom';

const PILLARS = [
  {
    num: '01',
    title: 'FABRIC STORIES',
    img: '/assets/quality/fabric-stories.jpg',
    desc: 'We evaluate fabric composition, weight (GSM), texture and breathability for Indian weather and active everyday wear.',
  },
  {
    num: '02',
    title: 'MADE WITH DETAIL',
    img: '/assets/quality/made-with-detail.jpg',
    desc: 'We inspect neckline ribbing, seam alignment, double stitching and comfortable elasticated waistbands built for movement.',
  },
  {
    num: '03',
    title: 'PRINT & COLOUR',
    img: '/assets/quality/print-colour.jpg',
    desc: 'We verify artwork placement, vibrant colour appearance and wash care instructions tailored to each print technique.',
  },
  {
    num: '04',
    title: 'QUALITY CHECKS',
    img: '/assets/quality/quality-checks.jpg',
    desc: 'Every garment goes through measurement tolerance, stitching and visual defect checks before dispatch.',
  },
];

export default function QualityPage() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
      <div className="bg-white rounded-3xl border border-[#09226C]/10 p-8 sm:p-12 text-center max-w-4xl mx-auto shadow-xs">
        <span className="inline-block px-3.5 py-1 rounded-full bg-[#FFF4D6] text-[#09226C] text-xs font-bold uppercase tracking-wider">
          Good Style Begins With Thoughtful Choices
        </span>
        <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#09226C] mt-3">
          THE MOWS QUALITY STANDARD
        </h1>
        <p className="text-sm sm:text-base text-[#09226C]/75 mt-3 leading-relaxed">
          At MOWS, we pay attention to the details that matter in everyday children’s clothing — from fabric selection and age-appropriate fit to final inspection before dispatch.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        {PILLARS.map((item) => (
          <div
            key={item.num}
            className="group bg-white rounded-3xl border border-[#09226C]/10 p-6 sm:p-8 flex flex-col sm:flex-row gap-5 items-center shadow-xs hover:border-[#FEB50D] transition-all"
          >
            <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-2xl bg-[#FFF9EB] border-2 border-[#FEB50D]/45 overflow-hidden shrink-0 shadow-xs">
              <img
                src={item.img}
                alt={item.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </div>
            <div>
              <span className="text-xs font-bold text-[#FEB50D] tracking-widest">{item.num}</span>
              <h2 className="font-display text-xl font-bold text-[#09226C] mt-0.5">{item.title}</h2>
              <p className="text-sm text-[#09226C]/75 mt-2 leading-relaxed">{item.desc}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-[#09226C] text-white rounded-3xl p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#FEB50D]">
            Thoughtful kidswear that looks good and feels comfortable.
          </h2>
          <p className="text-sm text-white/80 mt-1">
            Check garment-specific fabric composition & care instructions on each product page.
          </p>
        </div>
        <Link
          to="/shop"
          className="px-7 py-3 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-sm shrink-0"
        >
          Browse Collection
        </Link>
      </div>
    </div>
  );
}
