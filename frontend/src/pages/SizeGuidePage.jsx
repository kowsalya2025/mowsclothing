import { useState } from 'react';
import { Ruler, Info } from 'lucide-react';

const TOPS_CHART = [
  { size: '4-5Y', age: '4–5 Years', chest: '27–28"', length: '18.5"', shoulder: '13.5"' },
  { size: '6-7Y', age: '6–7 Years', chest: '29–30"', length: '20.0"', shoulder: '14.5"' },
  { size: '8-9Y', age: '8–9 Years', chest: '31–32"', length: '21.5"', shoulder: '15.5"' },
  { size: '10-11Y', age: '10–11 Years', chest: '33–34"', length: '23.0"', shoulder: '16.5"' },
  { size: '12-13Y', age: '12–13 Years', chest: '35–36"', length: '24.5"', shoulder: '17.5"' },
  { size: '14-16Y', age: '14–16 Years', chest: '37–39"', length: '26.5"', shoulder: '18.5"' },
];

const BOTTOMS_CHART = [
  { size: '4-5Y', age: '4–5 Years', waist: '20–21"', hip: '26"', inseam: '15.5"' },
  { size: '6-7Y', age: '6–7 Years', waist: '22–23"', hip: '28"', inseam: '18.0"' },
  { size: '8-9Y', age: '8–9 Years', waist: '23–24"', hip: '30"', inseam: '20.5"' },
  { size: '10-11Y', age: '10–11 Years', waist: '25–26"', hip: '32"', inseam: '23.0"' },
  { size: '12-13Y', age: '12–13 Years', waist: '27–28"', hip: '34"', inseam: '25.5"' },
  { size: '14-16Y', age: '14–16 Years', waist: '29–31"', hip: '37"', inseam: '28.0"' },
];

export default function SizeGuidePage() {
  const [tab, setTab] = useState('tops');

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8 overflow-x-hidden">
      <div className="text-center max-w-2xl mx-auto">
        <div className="w-12 h-12 rounded-2xl bg-[#FEB50D] text-[#09226C] mx-auto flex items-center justify-center mb-3">
          <Ruler className="w-6 h-6" />
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#09226C]">MOWS SIZE GUIDE</h1>
        <p className="text-sm text-[#09226C]/75 mt-2">
          Find the right fit across our 4–7 yrs, 8–11 yrs, and 12–16 yrs age ranges using garment measurements.
        </p>
      </div>

      <div className="bg-[#FFF4D6] border border-[#FEB50D] rounded-2xl p-4 flex items-start gap-3 text-xs sm:text-sm text-[#09226C]">
        <Info className="w-5 h-5 shrink-0 mt-0.5" />
        <p>
          <strong>Fit Note:</strong> Children’s measurements vary by build. Please measure a well-fitting tee or trouser flat and compare below. Values shown are reference garment measurements (confirm final approved sample specs before launch).
        </p>
      </div>

      <div className="flex justify-center gap-3">
        <button
          type="button"
          onClick={() => setTab('tops')}
          className={`px-6 py-2.5 rounded-full font-bold text-sm transition ${
            tab === 'tops' ? 'bg-[#09226C] text-white' : 'bg-white border border-[#09226C]/20 text-[#09226C]'
          }`}
        >
          Tees & Hoodies
        </button>
        <button
          type="button"
          onClick={() => setTab('bottoms')}
          className={`px-6 py-2.5 rounded-full font-bold text-sm transition ${
            tab === 'bottoms' ? 'bg-[#09226C] text-white' : 'bg-white border border-[#09226C]/20 text-[#09226C]'
          }`}
        >
          Cargos, Joggers & Shorts
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-[#09226C]/10 overflow-x-auto shadow-xs">
        {tab === 'tops' ? (
          <table className="w-full text-xs sm:text-sm text-left">
            <thead className="bg-[#09226C] text-white">
              <tr>
                <th className="px-3 sm:px-5 py-3">Size</th>
                <th className="px-3 sm:px-5 py-3">Age</th>
                <th className="px-3 sm:px-5 py-3">Chest</th>
                <th className="px-3 sm:px-5 py-3">Length</th>
                <th className="px-3 sm:px-5 py-3">Shoulder</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#09226C]/10">
              {TOPS_CHART.map((row) => (
                <tr key={row.size} className="hover:bg-[#FFF9EB]">
                  <td className="px-3 sm:px-5 py-3 font-bold whitespace-nowrap">{row.size}</td>
                  <td className="px-3 sm:px-5 py-3 whitespace-nowrap">{row.age}</td>
                  <td className="px-3 sm:px-5 py-3 whitespace-nowrap">{row.chest}</td>
                  <td className="px-3 sm:px-5 py-3 whitespace-nowrap">{row.length}</td>
                  <td className="px-3 sm:px-5 py-3 whitespace-nowrap">{row.shoulder}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-xs sm:text-sm text-left">
            <thead className="bg-[#09226C] text-white">
              <tr>
                <th className="px-3 sm:px-5 py-3">Size</th>
                <th className="px-3 sm:px-5 py-3">Age</th>
                <th className="px-3 sm:px-5 py-3">Waist</th>
                <th className="px-3 sm:px-5 py-3">Hip</th>
                <th className="px-3 sm:px-5 py-3">Inseam</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#09226C]/10">
              {BOTTOMS_CHART.map((row) => (
                <tr key={row.size} className="hover:bg-[#FFF9EB]">
                  <td className="px-3 sm:px-5 py-3 font-bold whitespace-nowrap">{row.size}</td>
                  <td className="px-3 sm:px-5 py-3 whitespace-nowrap">{row.age}</td>
                  <td className="px-3 sm:px-5 py-3 whitespace-nowrap">{row.waist}</td>
                  <td className="px-3 sm:px-5 py-3 whitespace-nowrap">{row.hip}</td>
                  <td className="px-3 sm:px-5 py-3 whitespace-nowrap">{row.inseam}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="bg-white rounded-3xl border border-[#09226C]/10 p-6 sm:p-8 grid sm:grid-cols-3 gap-6 text-sm">
        <div>
          <h3 className="font-display font-bold text-[#09226C] mb-1">1. Chest</h3>
          <p className="text-xs text-[#09226C]/75">Measure across the fullest part of the chest 1 inch below the armhole, doubled.</p>
        </div>
        <div>
          <h3 className="font-display font-bold text-[#09226C] mb-1">2. Length</h3>
          <p className="text-xs text-[#09226C]/75">Measure straight down from the highest point of the shoulder to the bottom hem.</p>
        </div>
        <div>
          <h3 className="font-display font-bold text-[#09226C] mb-1">3. Oversized Fit Tip</h3>
          <p className="text-xs text-[#09226C]/75">Our Mini Rebels oversized tees already include a relaxed Korean drop-shoulder drape—order your regular size.</p>
        </div>
      </div>
    </div>
  );
}
