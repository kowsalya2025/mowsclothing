import { Link, useParams } from 'react-router-dom';
import { useStore } from '../context/StoreContext';

export default function PolicyPage() {
  const { slug } = useParams();
  const { settings } = useStore();

  const brand = settings.business_name || 'MOWS Kids Clothing';
  const email = settings.support_email || 'mows22723@gmail.com';
  const phone = settings.support_phone || '+91 9632526052';
  const address = settings.business_address || 'SNK, Paramathi Velur, Namakkal, Tamilnadu - 637213';
  const freeThreshold = settings.free_shipping_threshold || '999';
  const flatShipping = settings.shipping_flat_rate || '79';
  const rawCodFee = Object.prototype.hasOwnProperty.call(settings || {}, 'cod_fee')
    ? String(settings.cod_fee ?? '').trim()
    : '100';
  const codFeeNum = rawCodFee === '' ? 0 : Math.max(0, Number(rawCodFee) || 0);

  const policies = {
    shipping: {
      title: 'Shipping & Delivery Policy',
      sections: [
        {
          h: 'Dispatch & Delivery Timelines',
          p: `${brand} dispatches orders across India within 1–2 business days from confirmation. Delivery typically arrives within 3–7 business days depending on your PIN code.`,
        },
        {
          h: 'Shipping Charges & Cash on Delivery Fee',
          p: codFeeNum > 0
            ? `Prepaid orders above ₹${freeThreshold} qualify for FREE shipping (flat ₹${flatShipping} below ₹${freeThreshold}). Cash on Delivery (COD) orders carry an additional ₹${codFeeNum} COD handling fee.`
            : `Prepaid and Cash on Delivery (COD) orders above ₹${freeThreshold} qualify for FREE shipping (flat ₹${flatShipping} below ₹${freeThreshold}) with no extra COD charge.`,
        },
        {
          h: 'Order Tracking & Support',
          p: `Once dispatched, your tracking number and courier partner appear in My Account and on our Track Order page. For shipping assistance, contact ${email} or ${phone}.`,
        },
      ],
    },
    returns: {
      title: 'Return & Refund Policy',
      sections: [
        {
          h: '7-Day Return & Size Exchange Eligibility',
          p: 'Unworn, unwashed garments with original tags and packaging intact are eligible for a size exchange or return within 7 days of delivery.',
        },
        {
          h: 'How to Request Cancellation, Exchange or Refund',
          p: `Orders can be cancelled before dispatch by contacting ${email} or ${phone} with your Order Number (e.g., MOWS-2026-XXXXXX). Delivered return requests are verified within 48 hours of pickup.`,
        },
        {
          h: 'Refund Processing Timeline',
          p: 'Approved prepaid refunds (UPI, Cards, Netbanking, Wallets) are initiated immediately and credited back to the original payment source within 5–7 business days. COD fees are non-refundable once shipped.',
        },
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      sections: [
        {
          h: 'Information We Collect',
          p: `${brand} (${address}) collects only the customer name, email address, phone number, and shipping address required to process orders, provide parcel tracking, and handle customer support requests.`,
        },
        {
          h: 'Newsletter & Marketing Communication',
          p: 'Promotional Style Club emails are sent only when you opt in with consent, and you can unsubscribe at any time by emailing customer support.',
        },
        {
          h: 'Payment Security',
          p: 'Online payments (UPI, Cards, Netbanking, Wallets) are processed through PCI-DSS compliant Indian payment gateway partners. We never store raw card numbers, CVV, or UPI PINs on our servers.',
        },
      ],
    },
    terms: {
      title: 'Terms & Conditions',
      sections: [
        {
          h: 'Website Ownership & Usage',
          p: `This e-commerce store is operated by ${brand}, located at ${address}. All MOWS brand logos, product designs, artwork, and photographs belong to ${brand}.`,
        },
        {
          h: 'Pricing, Taxes & Stock Availability',
          p: 'All prices are listed in Indian Rupees (INR ₹) inclusive of applicable taxes unless stated otherwise. Order fulfilment is subject to live inventory availability.',
        },
        {
          h: 'Governing Law & Contact',
          p: `All transactions are governed by Indian law. For legal notices or grievances, please contact ${email} or call ${phone}.`,
        },
      ],
    },
    faqs: {
      title: 'Frequently Asked Questions',
      sections: [
        {
          h: 'What age group does MOWS cater to?',
          p: 'MOWS specializes in modern Korean-inspired fashion for boys aged 4–16 years (`4-5Y` to `14-15Y` relaxed fits).',
        },
        {
          h: 'How do I pick the right size?',
          p: 'Check our Size Guide page to compare garment chest, length, and waist measurements in inches alongside age groups.',
        },
        {
          h: 'Which payment methods are supported?',
          p: codFeeNum > 0
            ? `We support UPI, Debit/Credit Cards, Wallets, Netbanking, and Cash on Delivery (+₹${codFeeNum} COD convenience fee).`
            : 'We support UPI, Debit/Credit Cards, Wallets, Netbanking, and Cash on Delivery with no extra COD fee.',
        },
      ],
    },
  };

  const policy = policies[slug] || policies.privacy;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="bg-white rounded-3xl border border-[#09226C]/10 p-7 sm:p-10 space-y-6 shadow-xs">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#FEB50D]">MOWS Official Policies</span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#09226C] mt-1">{policy.title}</h1>
          <p className="text-xs text-[#09226C]/70 mt-1.5">
            {brand} · {address} · Support: {email} · {phone}
          </p>
        </div>

        <div className="space-y-5">
          {policy.sections.map((s) => (
            <div key={s.h} className="border-t border-[#09226C]/10 pt-4">
              <h2 className="font-display text-lg font-bold text-[#09226C]">{s.h}</h2>
              <p className="text-sm text-[#09226C]/80 mt-1.5 leading-relaxed">{s.p}</p>
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-[#09226C]/10 flex flex-wrap gap-3 text-xs font-bold">
          <Link to="/contact" className="px-4 py-2 rounded-full bg-[#09226C] text-white">
            Contact Customer Support
          </Link>
          <Link to="/shop" className="px-4 py-2 rounded-full bg-[#FFF9EB] text-[#09226C] border border-[#09226C]/20">
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
