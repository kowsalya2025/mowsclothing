import { useState } from 'react';
import { Mail, MapPin, Phone, Send } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { buildWhatsAppUrl, WhatsAppIcon } from '../components/WhatsAppIcon';

export default function ContactPage() {
  const { settings } = useStore();
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [status, setStatus] = useState({ type: '', text: '' });
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ type: '', text: '' });
    setSending(true);
    try {
      const res = await apiRequest('/contact', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setStatus({ type: 'success', text: res.message || 'Message sent successfully!' });
      setForm({ name: '', email: '', phone: '', subject: '', message: '' });
    } catch (err) {
      setStatus({ type: 'error', text: err.message });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 grid lg:grid-cols-12 gap-8">
      <div className="lg:col-span-5 space-y-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#FEB50D]">Customer Care</span>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#09226C] mt-1">
            GET IN TOUCH
          </h1>
          <p className="text-sm text-[#09226C]/75 mt-2">
            Have a question about sizing, order status, or upcoming MOWS drops? Send us a message and our team will help.
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-[#09226C]/10 p-6 space-y-4 text-sm">
          <div className="flex items-start gap-3">
            <Mail className="w-5 h-5 text-[#FEB50D] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#09226C]">Support Email</p>
              <p className="text-[#09226C]/75">{settings.support_email}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="w-5 h-5 text-[#FEB50D] shrink-0 mt-0.5" />
            <div className="space-y-2">
              <div>
                <p className="font-bold text-[#09226C]">Phone / WhatsApp</p>
                <p className="text-[#09226C]/75">{settings.support_phone}</p>
              </div>
              <a
                href={buildWhatsAppUrl(settings, 'Hi MOWS Kids Clothing! I have an enquiry from your Contact page.')}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#25D366] text-white text-xs font-bold hover:brightness-95 transition shadow-xs"
              >
                <WhatsAppIcon className="w-4 h-4" />
                <span>Chat on WhatsApp for Enquiries →</span>
              </a>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-[#FEB50D] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#09226C]">Business Location</p>
              <p className="text-[#09226C]/75">{settings.business_address}</p>
            </div>
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="lg:col-span-7 bg-white rounded-3xl border border-[#09226C]/10 p-6 sm:p-8 space-y-4 shadow-xs"
      >
        <h2 className="font-display text-xl font-bold text-[#09226C]">Send Us a Message</h2>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold mb-1">Full Name *</label>
            <input
              required
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-xl border border-[#09226C]/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#09226C]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Email Address *</label>
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-xl border border-[#09226C]/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#09226C]"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold mb-1">Phone Number</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full rounded-xl border border-[#09226C]/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#09226C]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Subject</label>
            <input
              type="text"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="Order inquiry / Size help"
              className="w-full rounded-xl border border-[#09226C]/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#09226C]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">Message *</label>
          <textarea
            required
            rows={4}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            className="w-full rounded-xl border border-[#09226C]/20 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#09226C]"
          />
        </div>

        {status.text && (
          <p className={`text-sm font-medium ${status.type === 'error' ? 'text-red-600' : 'text-emerald-700'}`}>
            {status.text}
          </p>
        )}

        <button
          type="submit"
          disabled={sending}
          className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-[#FEB50D] text-[#09226C] font-bold text-sm hover:brightness-95 cursor-pointer disabled:opacity-60"
        >
          <Send className="w-4 h-4" /> {sending ? 'Sending...' : 'Send Message'}
        </button>
      </form>
    </div>
  );
}
