import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Heart,
  MessageCircle,
  Package,
  RotateCcw,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest, formatINR } from '../lib/api';
import { buildWhatsAppUrl, WhatsAppIcon } from './WhatsAppIcon';
import { MowsAiBotIcon } from './MowsMotionElements';

const STORAGE_MESSAGES_KEY = 'mows_chat_messages_v1';
const STORAGE_CONTEXT_KEY = 'mows_chat_context_v1';
const STORAGE_LANG_KEY = 'mows_chat_lang_v1';

const WELCOME_BY_LANG = {
  en: {
    id: 'welcome-en',
    role: 'assistant',
    text: "Hi there! I'm your **MOWS AI Stylist** for boys aged 4–16. Ask me to search clothes by age, size, color or budget, compare pieces, build matching outfits, manage your bag & wishlist, or check your order status!",
    quickReplies: [
      'Show me T-shirts for 8-year-old boys',
      'Styles under ₹800',
      'Suggest a matching outfit',
      'Track my order',
    ],
  },
  ta: {
    id: 'welcome-ta',
    role: 'assistant',
    text: "வணக்கம்! நான் உங்கள் **MOWS AI ஷாப்பிங் உதவியாளர்** (4–16 வயது பையன்கள்). வயது, அளவு, நிறம் மற்றும் பட்ஜெட்டுக்கு ஏற்ப ஆடைகள் தேடவும், ஒப்பிடவும், கார்ட்டில் சேர்க்கவும் மற்றும் ஆர்டர் நிலையைப் பார்க்கவும் உதவுவேன்!",
    quickReplies: [
      '8 வயது பையனுக்கு டீ-ஷர்ட் காட்டு',
      '₹800 கீழ ஆடைகள் காட்டு',
      'மேட்சிங் ஆடை காட்டு',
      'என் ஆர்டர் நிலை',
    ],
  },
};

function renderFormattedText(text = '') {
  return String(text)
    .split('\n')
    .map((line, lineIdx) => {
      const parts = line.split(/(\*\*[^*]+\*\*)/g);
      return (
        <p key={lineIdx} className={lineIdx > 0 ? 'mt-1.5' : ''}>
          {parts.map((part, idx) =>
            part.startsWith('**') && part.endsWith('**') ? (
              <strong key={idx} className="font-bold">
                {part.slice(2, -2)}
              </strong>
            ) : (
              <span key={idx}>{part}</span>
            )
          )}
        </p>
      );
    });
}

export default function ChatWidget() {
  const {
    settings,
    cart,
    cartCount,
    addToCart,
    removeFromCart,
    clearCart,
    setCartOpen,
    wishlist,
    toggleWishlist,
    isWishlisted,
  } = useStore();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const hasMobileShopBar =
    pathname === '/shop' ||
    pathname === '/new-arrivals' ||
    pathname === '/best-sellers' ||
    pathname.startsWith('/collections') ||
    pathname.startsWith('/product/');

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [selectedSizes, setSelectedSizes] = useState({});

  const [language, setLanguage] = useState(() => {
    try {
      return sessionStorage.getItem(STORAGE_LANG_KEY) || 'en';
    } catch {
      return 'en';
    }
  });

  const [context, setContext] = useState(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_CONTEXT_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const [messages, setMessages] = useState(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_MESSAGES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [WELCOME_BY_LANG.en];
  });

  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_MESSAGES_KEY, JSON.stringify(messages.slice(-40)));
    } catch {}
  }, [messages]);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_CONTEXT_KEY, JSON.stringify(context));
    } catch {}
  }, [context]);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_LANG_KEY, language);
    } catch {}
  }, [language]);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [open, messages.length, typing]);

  const handleLanguageSwitch = (nextLang) => {
    setLanguage(nextLang);
    setContext((prev) => ({ ...prev, language: nextLang }));
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id?.startsWith('welcome-')) {
        return [WELCOME_BY_LANG[nextLang]];
      }
      return prev;
    });
  };

  const handleClearChat = () => {
    setMessages([WELCOME_BY_LANG[language] || WELCOME_BY_LANG.en]);
    setContext({ language });
    setSelectedSizes({});
  };

  const handleCardQuickAdd = (product) => {
    const variants = (product.variants || []).filter((v) => v.stock_qty > 0);
    if (variants.length === 0) return;

    const chosenSize = selectedSizes[product.id] || context.last_size;
    const chosenVariant =
      variants.find((v) => chosenSize && v.size.toLowerCase() === chosenSize.toLowerCase()) || variants[0];

    const unitPrice = chosenVariant.price_override ?? product.price;
    addToCart(
      {
        product_id: product.id,
        variant_id: chosenVariant.id,
        slug: product.slug,
        name: product.name,
        sku: chosenVariant.sku,
        color_name: chosenVariant.color_name,
        size: chosenVariant.size,
        price: unitPrice,
        image: product.primary_image,
        max_stock: chosenVariant.stock_qty,
        quantity: 1,
      },
      false
    );

    const confirmText =
      language === 'ta'
        ? `**${product.name}** (${chosenVariant.color_name} · ${chosenVariant.size}) கார்ட்டில் சேர்க்கப்பட்டது!`
        : `Added **${product.name}** (${chosenVariant.color_name} · ${chosenVariant.size}) to your bag!`;

    setMessages((prev) => [
      ...prev,
      {
        id: 'quickadd-' + Date.now(),
        role: 'assistant',
        text: confirmText,
        appliedActions: [{ type: 'add_to_cart', label: `${product.name} (${chosenVariant.size})` }],
        quickReplies:
          language === 'ta'
            ? ['கார்ட் பார்', 'செக்அவுட் செய்', 'மேட்சிங் ஆடை காட்டு']
            : ['View my cart', 'Proceed to checkout', 'Suggest matching outfit'],
      },
    ]);
  };

  const sendMessage = async (textOverride = null) => {
    const cleanText = String(textOverride ?? input).trim();
    if (!cleanText || typing) return;

    const userMsg = {
      id: 'user-' + Date.now(),
      role: 'user',
      text: cleanText,
    };

    const nextHistory = [...messages.slice(-8), userMsg];
    setMessages((prev) => [...prev, userMsg]);
    if (textOverride === null) setInput('');
    setTyping(true);

    try {
      const data = await apiRequest('/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: cleanText,
          language,
          history: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          context,
          cart,
          wishlist: wishlist.map((w) => ({ id: w.id, name: w.name })),
        }),
      });

      const appliedActions = [];
      if (Array.isArray(data.actions)) {
        data.actions.forEach((act) => {
          if (act.type === 'add_to_cart' && act.item) {
            addToCart(act.item, false);
            appliedActions.push({
              type: 'add_to_cart',
              label: `${act.item.name} (${act.item.size})`,
            });
          } else if (act.type === 'remove_from_cart' && act.variant_id) {
            removeFromCart(act.variant_id);
            appliedActions.push({
              type: 'remove_from_cart',
              label: act.name || 'Removed item',
            });
          } else if (act.type === 'clear_cart') {
            clearCart();
            appliedActions.push({ type: 'clear_cart', label: 'Bag cleared' });
          } else if (act.type === 'toggle_wishlist' && act.product) {
            toggleWishlist(act.product);
            appliedActions.push({
              type: 'toggle_wishlist',
              label: act.product.name,
            });
          }
        });
      }

      if (data.language && data.language !== language) {
        setLanguage(data.language);
      }
      if (data.context) {
        setContext(data.context);
      }

      const aiMsg = {
        id: 'ai-' + Date.now(),
        role: 'assistant',
        text: data.reply || '',
        products: data.products || [],
        comparison: data.comparison || null,
        outfitPairing: data.outfit_pairing || null,
        order: data.order || null,
        checkoutConfirmation: data.checkout_confirmation || null,
        appliedActions,
        quickReplies: data.quick_replies || [],
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: 'err-' + Date.now(),
          role: 'assistant',
          text:
            language === 'ta'
              ? `மன்னிக்கவும், இணைப்பில் சிறு சிக்கல் உள்ளது (${err.message}). தயவுசெய்து மீண்டும் முயற்சிக்கவும்.`
              : `Sorry, I ran into a quick connection issue (${err.message}). Please try again.`,
          quickReplies: ['Show New Arrivals', 'Shipping policy'],
        },
      ]);
    } finally {
      setTyping(false);
    }
  };

  const activeQuickReplies = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant' && messages[i].quickReplies?.length) {
        return messages[i].quickReplies;
      }
    }
    return (WELCOME_BY_LANG[language] || WELCOME_BY_LANG.en).quickReplies;
  })();

  return pathname.startsWith('/admin') ? null : (
    <>
      {/* Floating Theme-Matched Icon Launchers (Customer Pages Only — reveal label pill on hover) */}
      {!open && (
        <div
          className={`fixed right-2.5 z-40 flex flex-col items-end gap-2 ${
            hasMobileShopBar ? 'bottom-[74px] lg:bottom-4' : 'bottom-4'
          }`}
        >
          <a
            href={buildWhatsAppUrl(settings)}
            target="_blank"
            rel="noreferrer"
            aria-label="WhatsApp Enquiry"
            data-testid="mows-whatsapp-launcher"
            className="group/wa relative w-11 h-11 rounded-full bg-[#FFF9EB] text-[#09226C] border-2 border-[#09226C] shadow-lg hover:bg-[#FEB50D] hover:scale-105 transition-all duration-200 flex items-center justify-center"
          >
            <span className="pointer-events-none opacity-0 translate-x-2 group-hover/wa:opacity-100 group-hover/wa:translate-x-0 transition-all duration-200 absolute right-full mr-2.5 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-2xl bg-[#09226C] text-white border border-[#FEB50D]/80 px-3.5 py-1.5 shadow-xl text-left">
              <span className="block text-xs font-extrabold tracking-wide text-[#FEB50D]">
                WhatsApp Enquiry
              </span>
              <span className="block text-[10px] text-white/85">Instant Store Support</span>
            </span>
            <WhatsAppIcon className="w-5 h-5 text-[#1FAF54] group-hover/wa:text-[#09226C] transition-colors" />
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#25D366] ring-2 ring-[#FFF9EB]" />
          </a>

          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="MOWS AI Stylist — Shop Help EN / தமிழ்"
            data-testid="mows-chat-launcher"
            className="group/ai relative w-12 h-12 rounded-full bg-[#09226C] text-white border-2 border-[#FEB50D] shadow-xl hover:scale-105 transition-all duration-200 flex items-center justify-center cursor-pointer"
          >
            <span className="pointer-events-none opacity-0 translate-x-2 group-hover/ai:opacity-100 group-hover/ai:translate-x-0 transition-all duration-200 absolute right-full mr-2.5 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-2xl bg-[#09226C] text-white border border-[#FEB50D] px-3.5 py-1.5 shadow-xl text-left">
              <span className="block text-xs font-extrabold tracking-wide text-[#FEB50D]">
                MOWS AI Stylist
              </span>
              <span className="block text-[10px] text-white/85">Shop Help · EN / தமிழ்</span>
            </span>
            <span className="relative flex items-center justify-center w-9 h-9 rounded-full bg-[#FFF9EB] border border-[#FEB50D] overflow-hidden">
              <MowsAiBotIcon className="w-8 h-8" />
            </span>
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#09226C]" />
          </button>
        </div>
      )}

      {/* Responsive Chat Drawer / Window */}
      {open && (
        <div
          data-testid="mows-chat-window"
          className="fixed inset-x-2 bottom-2 top-14 sm:inset-auto sm:bottom-5 sm:right-5 sm:w-[410px] sm:h-[610px] sm:max-h-[84vh] z-50 bg-[#FFF9EB] rounded-3xl shadow-2xl border-2 border-[#09226C]/20 flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="bg-[#09226C] text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#FFF9EB] border border-[#FEB50D] flex items-center justify-center shrink-0 shadow-xs overflow-hidden">
                <MowsAiBotIcon className="w-8 h-8" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-lg leading-none text-white truncate">MOWS AI Stylist</h2>
                <p className="text-[11px] text-[#FEB50D] font-medium mt-0.5 truncate">
                  {language === 'ta' ? '4–16 வயது · நேரடி ஷாப்பிங் உதவி' : 'Boys 4–16Y · Live Store Helper'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={buildWhatsAppUrl(settings)}
                target="_blank"
                rel="noreferrer"
                title={language === 'ta' ? 'WhatsApp உதவி' : 'Chat on WhatsApp'}
                aria-label="Enquire on WhatsApp"
                className="p-1.5 rounded-full bg-[#25D366] text-white hover:brightness-95 transition shrink-0"
              >
                <WhatsAppIcon className="w-3.5 h-3.5" />
              </a>
              {/* Language Switcher */}
              <div className="inline-flex rounded-full bg-white/15 p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => handleLanguageSwitch('en')}
                  className={`px-2 py-0.5 rounded-full cursor-pointer transition ${
                    language === 'en' ? 'bg-[#FEB50D] text-[#09226C]' : 'text-white/85 hover:text-white'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => handleLanguageSwitch('ta')}
                  className={`px-2 py-0.5 rounded-full cursor-pointer transition ${
                    language === 'ta' ? 'bg-[#FEB50D] text-[#09226C]' : 'text-white/85 hover:text-white'
                  }`}
                >
                  தமிழ்
                </button>
              </div>

              <button
                type="button"
                onClick={handleClearChat}
                title="Clear chat"
                aria-label="Clear chat"
                className="p-1.5 rounded-full hover:bg-white/15 text-white/85 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                title="Close chat"
                aria-label="Close chat"
                className="p-1.5 rounded-full hover:bg-white/15 text-white/85 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Live Cart Status Strip inside Chat */}
          {cartCount > 0 && (
            <div className="px-4 py-1.5 bg-[#FFF4D6] border-b border-[#09226C]/10 flex items-center justify-between text-[11px] text-[#09226C] shrink-0">
              <span className="font-semibold">
                {language === 'ta' ? `கார்ட்டில் ${cartCount} பொருட்கள்` : `${cartCount} item(s) in your bag`}
              </span>
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="font-bold underline hover:text-[#09226C]/70 cursor-pointer inline-flex items-center gap-1"
              >
                <ShoppingBag className="w-3 h-3" /> {language === 'ta' ? 'பையைத் திற' : 'Open Bag'}
              </button>
            </div>
          )}

          {/* Message Feed */}
          <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed shadow-2xs ${
                      isUser
                        ? 'bg-[#09226C] text-white rounded-br-sm'
                        : 'bg-white text-[#09226C] border border-[#09226C]/12 rounded-bl-sm'
                    }`}
                  >
                    {renderFormattedText(msg.text)}

                    {/* Action Feedback Pills */}
                    {msg.appliedActions?.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-[#09226C]/10 flex flex-wrap items-center gap-1.5">
                        {msg.appliedActions.map((act, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> {act.label}
                          </span>
                        ))}
                        <button
                          type="button"
                          onClick={() => setCartOpen(true)}
                          className="px-2.5 py-1 rounded-full bg-[#FEB50D] text-[#09226C] text-[11px] font-bold cursor-pointer"
                        >
                          {language === 'ta' ? 'கார்ட் பார்' : 'Open Bag →'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Verified Product Cards */}
                  {!isUser && msg.products?.length > 0 && (
                    <div className="w-full mt-2 space-y-2">
                      {msg.products.map((p) => {
                        const saved = isWishlisted(p.id);
                        const availSizes = (p.variants || [])
                          .filter((v) => v.stock_qty > 0)
                          .map((v) => v.size)
                          .filter((v, idx, arr) => arr.indexOf(v) === idx);
                        const chosenSize = selectedSizes[p.id] || context.last_size || availSizes[0] || '';

                        return (
                          <div
                            key={`${msg.id}-prod-${p.id}`}
                            className="bg-white rounded-2xl border border-[#09226C]/12 p-2.5 shadow-2xs flex gap-2.5 items-start"
                          >
                            <Link
                              to={`/product/${p.slug}`}
                              onClick={() => setOpen(false)}
                              className="w-16 h-16 rounded-xl bg-[#F4F7FC] overflow-hidden shrink-0 border border-[#09226C]/10"
                            >
                              <img
                                src={p.primary_image || '/assets/products/mini-rebels-tee.jpg'}
                                alt={p.name}
                                className="w-full h-full object-cover object-top"
                                onError={(e) => {
                                  e.currentTarget.src = '/assets/products/mini-rebels-tee.jpg';
                                }}
                              />
                            </Link>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-1">
                                <Link
                                  to={`/product/${p.slug}`}
                                  onClick={() => setOpen(false)}
                                  className="font-bold text-xs text-[#09226C] hover:text-[#FEB50D] line-clamp-1"
                                >
                                  {p.name}
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => toggleWishlist(p)}
                                  aria-label="Toggle wishlist"
                                  className="p-1 rounded-full hover:bg-[#FFF9EB] text-[#09226C] shrink-0 cursor-pointer"
                                >
                                  <Heart className={`w-3.5 h-3.5 ${saved ? 'fill-[#FEB50D] text-[#FEB50D]' : ''}`} />
                                </button>
                              </div>

                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="font-extrabold text-xs text-[#09226C]">{formatINR(p.price)}</span>
                                {p.compare_at_price > p.price && (
                                  <>
                                    <span className="text-[10px] text-[#09226C]/45 line-through">
                                      {formatINR(p.compare_at_price)}
                                    </span>
                                    <span className="px-1.5 py-0.2 rounded-full bg-[#09226C] text-white text-[9px] font-bold">
                                      -{p.discount_pct}%
                                    </span>
                                  </>
                                )}
                                <span className="text-[10px] text-[#09226C]/60 truncate">· {p.category}</span>
                              </div>

                              {availSizes.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1 mt-1.5">
                                  {availSizes.slice(0, 5).map((sz) => (
                                    <button
                                      key={sz}
                                      type="button"
                                      onClick={() => setSelectedSizes((prev) => ({ ...prev, [p.id]: sz }))}
                                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border cursor-pointer ${
                                        chosenSize === sz
                                          ? 'bg-[#09226C] text-white border-[#09226C]'
                                          : 'bg-[#FFF9EB] text-[#09226C] border-[#09226C]/15'
                                      }`}
                                    >
                                      {sz}
                                    </button>
                                  ))}
                                </div>
                              )}

                              <div className="flex items-center gap-2 mt-2">
                                <button
                                  type="button"
                                  disabled={p.total_stock <= 0}
                                  onClick={() => handleCardQuickAdd(p)}
                                  className="px-2.5 py-1 rounded-full bg-[#FEB50D] text-[#09226C] text-[10px] font-extrabold hover:brightness-95 disabled:opacity-40 cursor-pointer"
                                >
                                  {p.total_stock > 0
                                    ? language === 'ta'
                                      ? '+ கார்ட்டில் சேர்'
                                      : '+ Add to Cart'
                                    : 'Out of Stock'}
                                </button>
                                <Link
                                  to={`/product/${p.slug}`}
                                  onClick={() => setOpen(false)}
                                  className="text-[10px] font-bold text-[#09226C] underline"
                                >
                                  {language === 'ta' ? 'விவரம்' : 'View'}
                                </Link>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Product Comparison Card */}
                  {!isUser && msg.comparison?.length >= 2 && (
                    <div className="w-full mt-2 bg-white rounded-2xl border border-[#09226C]/15 p-2.5 overflow-x-auto shadow-2xs">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#09226C] mb-1.5">
                        {language === 'ta' ? 'ஆடை ஒப்பீடு' : 'Product Comparison'}
                      </p>
                      <table className="w-full text-[11px] text-left">
                        <thead>
                          <tr className="border-b border-[#09226C]/10 text-[#09226C]/70">
                            <th className="py-1 pr-2">Spec</th>
                            {msg.comparison.map((c) => (
                              <th key={c.id} className="py-1 pr-2 font-bold text-[#09226C]">
                                {c.name.slice(0, 18)}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#09226C]/10 text-[#09226C]/85">
                          <tr>
                            <td className="py-1 pr-2 font-semibold">Price</td>
                            {msg.comparison.map((c) => (
                              <td key={c.id} className="py-1 pr-2 font-bold">{formatINR(c.price)}</td>
                            ))}
                          </tr>
                          <tr>
                            <td className="py-1 pr-2 font-semibold">Fabric</td>
                            {msg.comparison.map((c) => (
                              <td key={c.id} className="py-1 pr-2">{c.fabric}</td>
                            ))}
                          </tr>
                          <tr>
                            <td className="py-1 pr-2 font-semibold">Fit</td>
                            {msg.comparison.map((c) => (
                              <td key={c.id} className="py-1 pr-2">{c.fit}</td>
                            ))}
                          </tr>
                          <tr>
                            <td className="py-1 pr-2 font-semibold">Sizes</td>
                            {msg.comparison.map((c) => (
                              <td key={c.id} className="py-1 pr-2">{c.sizes}</td>
                            ))}
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Order Status Card */}
                  {!isUser && msg.order && (
                    <div className="w-full mt-2 bg-white rounded-2xl border border-[#09226C]/15 p-3 space-y-1.5 shadow-2xs text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-extrabold text-[#09226C]">
                          <Package className="w-4 h-4 text-[#FEB50D]" /> {msg.order.order_number}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#09226C] text-white text-[10px] font-bold uppercase">
                          {msg.order.order_status}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#09226C]/75">
                        Total: <strong>{formatINR(msg.order.total_amount)}</strong> · Payment: {msg.order.payment_status}
                      </p>
                      {msg.order.tracking_number && (
                        <p className="text-[11px] text-[#09226C]/80">
                          Tracking: <strong>{msg.order.tracking_number}</strong> ({msg.order.courier_name})
                        </p>
                      )}
                      {msg.order.items?.length > 0 && (
                        <ul className="text-[11px] text-[#09226C]/70 list-disc pl-4">
                          {msg.order.items.map((it, idx) => (
                            <li key={idx}>
                              {it.product_name} ({it.color_name}, {it.size}) × {it.quantity}
                            </li>
                          ))}
                        </ul>
                      )}
                      <Link
                        to="/track-order"
                        onClick={() => setOpen(false)}
                        className="inline-block text-[11px] font-bold text-[#09226C] underline pt-1"
                      >
                        {language === 'ta' ? 'முழு விவரம் பார்க்க →' : 'Open Track Order Page →'}
                      </Link>
                    </div>
                  )}

                  {/* Checkout Confirmation Card (Requires Customer Confirmation Before Order / Payment) */}
                  {!isUser && msg.checkoutConfirmation && (
                    <div className="w-full mt-2 bg-white rounded-2xl border-2 border-[#FEB50D] p-3 space-y-2 shadow-xs text-xs">
                      <div className="flex items-center gap-1.5 font-extrabold text-[#09226C]">
                        <ShieldCheck className="w-4 h-4 text-[#FEB50D]" />
                        <span>
                          {language === 'ta' ? 'செக்அவுட் உறுதிப்படுத்தல்' : 'Checkout Confirmation Required'}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#09226C]/80 space-y-0.5">
                        <p>
                          Subtotal: <strong>{formatINR(msg.checkoutConfirmation.subtotal)}</strong> · Shipping:{' '}
                          <strong>
                            {msg.checkoutConfirmation.shipping > 0
                              ? formatINR(msg.checkoutConfirmation.shipping)
                              : 'FREE'}
                          </strong>
                        </p>
                        <p className="text-xs font-extrabold text-[#09226C]">
                          Total Payable: {formatINR(msg.checkoutConfirmation.total)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            navigate('/checkout');
                          }}
                          className="px-3.5 py-1.5 rounded-full bg-[#09226C] text-white text-[11px] font-bold hover:bg-[#FEB50D] hover:text-[#09226C] cursor-pointer transition"
                        >
                          {language === 'ta' ? 'உறுதிப்படுத்தி செக்அவுட் செல் →' : 'Confirm & Go to Checkout →'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setCartOpen(true)}
                          className="px-3 py-1.5 rounded-full border border-[#09226C]/25 text-[#09226C] text-[11px] font-bold cursor-pointer"
                        >
                          {language === 'ta' ? 'கார்ட் பார்' : 'Review Cart'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Typing Indicator */}
            {typing && (
              <div className="flex items-start">
                <div className="bg-white border border-[#09226C]/12 rounded-2xl rounded-bl-sm px-3.5 py-2.5 flex items-center gap-1.5 shadow-2xs">
                  <span className="w-2 h-2 rounded-full bg-[#09226C] animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-2 h-2 rounded-full bg-[#FEB50D] animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-2 h-2 rounded-full bg-[#09226C] animate-bounce" />
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Quick Suggestion Buttons */}
          {activeQuickReplies.length > 0 && (
            <div className="px-3.5 py-2 bg-white/80 border-t border-[#09226C]/10 flex gap-1.5 overflow-x-auto shrink-0">
              {activeQuickReplies.slice(0, 4).map((q) => (
                <button
                  key={q}
                  type="button"
                  disabled={typing}
                  onClick={() => sendMessage(q)}
                  className="px-2.5 py-1 rounded-full bg-[#FFF9EB] border border-[#09226C]/20 text-[11px] font-semibold text-[#09226C] hover:bg-[#FEB50D] hover:border-[#FEB50D] whitespace-nowrap cursor-pointer transition shrink-0"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 bg-white border-t border-[#09226C]/10 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                language === 'ta'
                  ? 'வயது, விலை, ஆடை கேளுங்கள்...'
                  : 'Ask about age, size, price, outfits or orders...'
              }
              className="flex-1 rounded-full border border-[#09226C]/20 bg-[#FFFDF8] px-4 py-2 text-xs sm:text-[13px] text-[#09226C] focus:outline-none focus:border-[#09226C]"
            />
            <button
              type="submit"
              disabled={typing || !input.trim()}
              aria-label="Send message"
              className="w-9 h-9 rounded-full bg-[#FEB50D] text-[#09226C] flex items-center justify-center hover:brightness-95 disabled:opacity-45 cursor-pointer shrink-0 shadow-xs"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
