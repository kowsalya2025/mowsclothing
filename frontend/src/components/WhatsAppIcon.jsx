/**
 * Official WhatsApp glyph SVG & URL builder for customer enquiries.
 */
export function WhatsAppIcon({ className = 'w-5 h-5' }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
      <path d="M16.01 3.2C9.04 3.2 3.39 8.85 3.39 15.82c0 2.48.72 4.89 2.08 6.95L3.2 28.8l6.23-2.21a12.56 12.56 0 0 0 6.58 1.85h.01c6.97 0 12.62-5.65 12.62-12.62S22.98 3.2 16.01 3.2zm7.36 17.85c-.31.88-1.8 1.68-2.51 1.79-.64.1-1.45.14-2.34-.15-.54-.17-1.23-.4-2.12-.78-3.73-1.61-6.17-5.38-6.36-5.63-.19-.25-1.52-2.02-1.52-3.86 0-1.84.96-2.74 1.3-3.11.34-.37.75-.46 1-.46.25 0 .5 0 .72.01.23.01.54-.09.84.64.31.75 1.06 2.58 1.15 2.77.09.19.15.41.03.66-.12.25-.18.41-.36.63-.19.22-.39.49-.56.66-.19.19-.38.39-.16.76.22.37.98 1.62 2.11 2.62 1.45 1.29 2.67 1.69 3.04 1.88.37.19.59.16.81-.09.22-.25.93-1.08 1.18-1.45.25-.37.5-.31.84-.19.34.12 2.17 1.02 2.54 1.21.37.19.62.28.71.44.09.16.09.92-.22 1.8z" />
    </svg>
  );
}

export function buildWhatsAppUrl(
  settings = {},
  message = 'Hi MOWS Kids Clothing! I have a question about your boys fashion collection.'
) {
  const raw = String(settings.whatsapp_number || settings.support_phone || '919632526052');
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 10) {
    digits = '91' + digits;
  }
  if (!digits) {
    digits = '919632526052';
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
