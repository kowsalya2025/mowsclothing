const { cleanString, currentUser } = require('./auth');
const { hydrateProduct, getSettingsMap } = require('./productHelper');

function detectLanguage(msg, reqLang, prevLang = 'en') {
  const lower = String(msg || '').toLowerCase();

  if (/\b(switch to tamil|speak tamil|tamil please|in tamil)\b/i.test(msg) || msg.includes('தமிழ்')) {
    if (!lower.includes('english')) return 'ta';
  }
  if (/\b(switch to english|speak english|in english|english please)\b/i.test(msg)) {
    return 'en';
  }
  if (/[\u0B80-\u0BFF]/.test(msg)) return 'ta';
  if (/\b(venum|vayasu|vayasuku|pattu|payyan|payyanuku|kaattu|kaatu|sattai|kammi|vilai|evalo|nalla|edhu|seru|serunga|eduthudu|neekku|paru|paarunga|vanakkam|nanri)\b/i.test(lower)) {
    return 'ta';
  }
  if (reqLang === 'ta' || reqLang === 'en') return reqLang;
  return prevLang === 'ta' ? 'ta' : 'en';
}

function ageToSize(age) {
  if (age <= 5) return '4-5Y';
  if (age <= 7) return '6-7Y';
  if (age <= 9) return '8-9Y';
  if (age <= 11) return '10-11Y';
  if (age <= 13) return '12-13Y';
  return '14-15Y';
}

function parseIntentAndEntities(msg, lang, context, catalog, cart) {
  const lower = String(msg || '').toLowerCase();
  const entities = {
    size: null,
    age: null,
    max_price: null,
    min_price: null,
    category_keywords: [],
    color: null,
  };

  const ageMatch = lower.match(/\b(\d{1,2})\s*(?:[-–]?\s*(?:year|years|yr|yrs|y|vayasu|வயது)|-year-old)\b/);
  if (ageMatch) {
    const age = Number(ageMatch[1]);
    if (age >= 3 && age <= 16) {
      entities.age = age;
      entities.size = ageToSize(age);
    }
  }
  const sizeMatch = lower.match(/\b(4-5y|6-7y|8-9y|10-11y|12-13y|14-15y)\b/i);
  if (sizeMatch) {
    entities.size = sizeMatch[1].toUpperCase();
  }

  const maxMatch = lower.match(/(?:under|below|less than|within|upto|up to|max|budget|க்குள்|கீழ்)\s*(?:₹|rs\.?|inr)?\s*(\d{2,5})/i);
  if (maxMatch) entities.max_price = Number(maxMatch[1]);

  if (/\b(t-shirt|tshirt|tshirts|t-shirts|tee|tees|top|tops|சட்டை)\b/i.test(lower)) entities.category_keywords.push('t-shirt', 'tee');
  if (/\b(cargo|cargos|pant|pants|trouser)\b/i.test(lower)) entities.category_keywords.push('cargo');
  if (/\b(jogger|joggers|track|tracks)\b/i.test(lower)) entities.category_keywords.push('jogger');
  if (/\b(short|shorts)\b/i.test(lower)) entities.category_keywords.push('short');
  if (/\b(co-?ord|coord|set|sets|matching|outfit)\b/i.test(lower)) entities.category_keywords.push('co-ord', 'set');
  if (/\b(hoodie|hoodies|sweatshirt|sweatshirts|jacket)\b/i.test(lower)) entities.category_keywords.push('hoodie', 'sweatshirt');

  const colorTerms = ['navy', 'blue', 'yellow', 'cream', 'olive', 'black', 'white', 'grey', 'gray', 'red', 'green'];
  for (const clr of colorTerms) {
    if (new RegExp(`\\b${clr}\\b`, 'i').test(lower)) {
      entities.color = clr;
      break;
    }
  }

  let intent = 'search';
  if (/\b(order|track|status|mows-\d{4}|delivery status|ஆர்டர்)\b/i.test(lower)) {
    intent = 'track_order';
  } else if (/\b(checkout|place order|buy now|pay|confirm order)\b/i.test(lower)) {
    intent = 'checkout';
  } else if (/\b(remove|delete|drop)\b/i.test(lower) && /\b(cart|bag)\b/i.test(lower)) {
    intent = 'remove_from_cart';
  } else if (/\b(clear|empty)\b/i.test(lower) && /\b(cart|bag)\b/i.test(lower)) {
    intent = 'clear_cart';
  } else if (/\b(check cart|view cart|my cart|in cart|in my bag|cart total|bag total)\b/i.test(lower)) {
    intent = 'check_cart';
  } else if (/\b(wishlist|save|heart|விருப்ப)\b/i.test(lower) && /\b(add|save|this|it)\b/i.test(lower)) {
    intent = 'add_to_wishlist';
  } else if (/\b(add|put)\b/i.test(lower) && /\b(cart|bag|சேர்)\b/i.test(lower)) {
    intent = 'add_to_cart';
  } else if (/\b(return|exchange|refund|shipping|delivery|cod|size guide|sizing|policy|ரிட்டர்ன்)\b/i.test(lower)) {
    intent = 'policy';
  } else if (/\b(which one is best|recommend|best one|suggest best)\b/i.test(lower)) {
    intent = 'recommend';
  } else if (/\b(pair|match|complete the look|combo)\b/i.test(lower)) {
    intent = 'pair';
  } else if (/\b(compare|difference|vs)\b/i.test(lower)) {
    intent = 'compare';
  } else if (/^(hi|hello|hey|vanakkam|வணக்கம்)[!.\s]*$/i.test(lower)) {
    intent = 'greeting';
  }

  return { intent, entities, raw_lower: lower };
}

function findMatchingProducts(catalog, entities, context) {
  let list = [...catalog];
  if (entities.category_keywords.length > 0) {
    list = list.filter((p) => {
      const hay = `${p.name} ${p.category} ${p.fit_type || ''} ${p.short_description || ''}`.toLowerCase();
      return entities.category_keywords.some((kw) => hay.includes(kw));
    });
  } else if (entities.max_price && Array.isArray(context?.last_product_ids) && context.last_product_ids.length > 0) {
    const prevSet = new Set(context.last_product_ids.map(Number));
    const subset = list.filter((p) => prevSet.has(p.id));
    if (subset.length > 0) list = subset;
  }

  if (entities.size) {
    list = list.filter((p) => (p.sizes || []).includes(entities.size));
  }
  if (entities.color) {
    list = list.filter((p) =>
      (p.colors || []).some((c) => c.name.toLowerCase().includes(entities.color))
    );
  }
  if (entities.max_price) {
    list = list.filter((p) => p.price <= entities.max_price);
  }

  return list;
}

async function enhanceWithLlmIfConfigured(userMessage, lang, history, groundedResult, cartSummary, settings) {
  let provider = String(process.env.MOWS_AI_PROVIDER || 'auto').toLowerCase();
  const geminiKey = process.env.GEMINI_API_KEY || '';
  const openaiKey = process.env.OPENAI_API_KEY || '';
  const groqKey = process.env.GROQ_API_KEY || '';

  if (provider === 'auto') {
    if (geminiKey) provider = 'gemini';
    else if (openaiKey) provider = 'openai';
    else if (groqKey) provider = 'groq';
    else return null;
  }

  const apiKey = provider === 'gemini' ? geminiKey : provider === 'groq' ? groqKey : openaiKey;
  if (!apiKey) return null;

  const groundedFacts = {
    intent: groundedResult.intent,
    target_language: lang === 'ta' ? 'Tamil (தமிழ்)' : 'English',
    verified_products: (groundedResult.products || []).map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      price_inr: p.price,
      mrp_inr: p.compare_at_price,
      fabric: p.fabric_composition,
      fit: p.fit_type,
      sizes: p.sizes,
      in_stock: p.total_stock,
    })),
    cart: cartSummary,
    actions_performed: (groundedResult.actions || []).map((a) => a.type),
    verified_order: groundedResult.order || null,
    checkout_requires_confirmation: Boolean(groundedResult.checkout_confirmation),
    baseline_answer: groundedResult.reply,
  };

  const systemPrompt =
    'You are the friendly AI Shopping Assistant for MOWS Kids Clothing (Korean-inspired streetwear & everyday wear for boys aged 4 to 16 years).\n' +
    'CRITICAL RULES:\n' +
    `1. Respond strictly in ${lang === 'ta' ? 'natural, helpful Tamil (தமிழ்)' : 'clear, friendly English'}.\n` +
    '2. ONLY state product names, prices (₹), fabrics, sizes, stock, actions, and order details present in GROUNDED_FACTS JSON. NEVER invent products, prices, discounts, or order statuses.\n' +
    '3. If baseline_answer says no products matched under a budget, keep that exact honest constraint.\n' +
    '4. Return valid JSON ONLY: {"reply": string, "quick_replies": string[]} (up to 4 short quick replies).\n\n' +
    'GROUNDED_FACTS:\n' +
    JSON.stringify(groundedFacts);

  if (provider === 'gemini') {
    const primaryModel = process.env.MOWS_AI_MODEL || 'gemini-flash-lite-latest';
    const models = [...new Set([primaryModel, 'gemini-flash-lite-latest', 'gemini-flash-latest'])];
    const contents = [];
    for (const h of (history || []).slice(-6)) {
      if (h?.text && ['user', 'assistant'].includes(h.role)) {
        contents.push({ role: h.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(h.text) }] });
      }
    }
    contents.push({ role: 'user', parts: [{ text: userMessage }] });

    const payload = {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 900,
        responseMimeType: 'application/json',
      },
    };

    for (const m of models) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const r = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (!r.ok) continue;
        const json = await r.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text);
          if (parsed && typeof parsed === 'object') return parsed;
        }
      } catch {}
    }
    return null;
  }

  return null;
}

async function processChatMessage(db, req) {
  const rawMessage = String(req.body?.message || '').trim();
  const reqLang = String(req.body?.language || 'auto').toLowerCase();
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-10) : [];
  const context = req.body?.context && typeof req.body.context === 'object' ? req.body.context : {};
  const clientCart = Array.isArray(req.body?.cart) ? req.body.cart : [];

  const settings = await getSettingsMap(db);
  const lang = detectLanguage(rawMessage, reqLang, context.language || 'en');
  const isTa = lang === 'ta';

  const [productsRaw, colsRaw] = await Promise.all([
    db.collection('products').find({ status: 'active' }).sort({ is_best_seller: -1, is_featured: -1, id: 1 }).toArray(),
    db.collection('collections').find({}).toArray(),
  ]);
  const colMap = new Map(colsRaw.map((c) => [Number(c.id), c]));
  const catalog = productsRaw.map((p) => hydrateProduct(p, colMap));

  const threshold = Number(settings.free_shipping_threshold ?? 999);
  const flatRate = Number(settings.shipping_flat_rate ?? 79);

  let itemCount = 0;
  let subtotal = 0;
  for (const line of clientCart) {
    const qty = Math.max(1, Number(line.quantity || 1));
    itemCount += qty;
    subtotal += Number(line.price || 0) * qty;
  }
  const remaining = Math.max(0, threshold - subtotal);
  const cartSummary = {
    item_count: itemCount,
    subtotal,
    free_shipping_threshold: threshold,
    remaining_for_free_shipping: remaining,
    shipping_estimate: subtotal === 0 ? 0 : remaining === 0 ? 0 : flatRate,
  };

  const parsed = parseIntentAndEntities(rawMessage, lang, context, catalog, clientCart);
  const actions = [];
  let productsOut = [];
  let orderOut = null;
  let reply = '';
  let quickReplies = isTa
    ? ['8 வயது பையனுக்கு T-shirt காட்டு', '₹900 கீழ் உள்ள ஆடைகள்', 'என் Cart காட்டு', 'Return கொள்கை என்ன?']
    : ['Show me T-shirts for 8-year-old boys', 'Show below ₹900', 'Check my cart', 'What is the return policy?'];

  const pickTargetProduct = () => {
    const byName = catalog.find((p) => parsed.raw_lower.includes(p.name.toLowerCase()));
    if (byName) return byName;
    if (Array.isArray(context.last_product_ids) && context.last_product_ids.length > 0) {
      return catalog.find((p) => p.id === Number(context.last_product_ids[0])) || null;
    }
    return catalog[0] || null;
  };

  if (parsed.intent === 'greeting') {
    reply = isTa
      ? 'வணக்கம்! நான் உங்கள் **MOWS AI Stylist**. 4–16 வயது சிறுவர்களுக்கான கொரியன் ஸ்டைல் ஆடைகள், அளவு, பட்ஜெட், Cart அல்லது Order நிலையைப் பற்றி கேளுங்கள்!'
      : "Hi! I'm your **MOWS AI Stylist**. Tell me your boy's age, preferred clothing type, color, or budget, and I'll recommend real products from our store!";
  } else if (parsed.intent === 'check_cart') {
    reply =
      itemCount === 0
        ? isTa
          ? 'உங்கள் ஷாப்பிங் பேக் தற்போது காலியாக உள்ளது.'
          : 'Your shopping cart is currently empty. Ask me to find T-shirts, cargos, joggers, or co-ord sets!'
        : isTa
        ? `உங்கள் பேக்கில் **${itemCount} பொருட்கள்** உள்ளன (மொத்தம் **₹${subtotal}**).`
        : `You currently have **${itemCount} item(s)** in your cart totaling **₹${subtotal}**. ${remaining === 0 ? 'You qualify for FREE shipping!' : `Add ₹${remaining} more for FREE shipping.`}`;
  } else if (parsed.intent === 'clear_cart') {
    actions.push({ type: 'CLEAR_CART' });
    reply = isTa ? 'உங்கள் ஷாப்பிங் பேக் சுத்தம் செய்யப்பட்டது.' : 'Your shopping cart has been cleared.';
  } else if (parsed.intent === 'add_to_cart') {
    const target = pickTargetProduct();
    if (target && target.default_variant) {
      const v = target.default_variant;
      actions.push({
        type: 'ADD_TO_CART',
        item: {
          product_id: target.id,
          variant_id: v.id,
          slug: target.slug,
          name: target.name,
          sku: v.sku,
          color_name: v.color_name,
          size: parsed.entities.size && target.sizes.includes(parsed.entities.size) ? parsed.entities.size : v.size,
          price: v.price,
          compare_at_price: target.compare_at_price,
          image: target.primary_image,
          max_stock: v.stock_qty,
          quantity: 1,
        },
      });
      productsOut = [target];
      reply = isTa
        ? `**${target.name}** உங்கள் ஷாப்பிங் பேக்கில் சேர்க்கப்பட்டது!`
        : `Successfully added **${target.name}** (${v.color_name}) to your shopping cart!`;
    } else {
      reply = isTa ? 'எந்த ஆடையை Cart-ல் சேர்க்க வேண்டும் எனக் குறிப்பிடவும்.' : 'Please tell me which product you would like to add to your cart.';
    }
  } else if (parsed.intent === 'add_to_wishlist') {
    const target = pickTargetProduct();
    if (target) {
      actions.push({ type: 'ADD_TO_WISHLIST', product: target });
      productsOut = [target];
      reply = isTa
        ? `**${target.name}** உங்கள் Wishlist-ல் சேர்க்கப்பட்டது!`
        : `Saved **${target.name}** to your wishlist!`;
    }
  } else if (parsed.intent === 'remove_from_cart') {
    const target = pickTargetProduct();
    actions.push({ type: 'REMOVE_FROM_CART', product_name: target?.name || '', variant_id: clientCart[0]?.variant_id || null });
    reply = isTa ? 'பொருள் உங்கள் பேக்கிலிருந்து நீக்கப்பட்டது.' : 'Removed item from your shopping cart.';
  } else if (parsed.intent === 'checkout') {
    reply = isTa
      ? 'நீங்கள் Checkout செல்லத் தயாரா? உறுதிப்படுத்தினால் Checkout பக்கத்திற்கு அழைத்துச் செல்கிறேன்.'
      : 'Would you like to proceed to secure checkout now? Please confirm to review your address & payment options.';
  } else if (parsed.intent === 'track_order') {
    const ordMatch = rawMessage.match(/MOWS-\d{4}-[A-Z0-9]+/i);
    if (ordMatch) {
      const ord = await db.collection('orders').findOne({ order_number: ordMatch[0].toUpperCase() });
      if (ord) {
        orderOut = { order_number: ord.order_number, order_status: ord.order_status, payment_status: ord.payment_status, total_amount: ord.total_amount };
        reply = `Order **${ord.order_number}** is currently **${ord.order_status}** (Payment: ${ord.payment_status}, Total: ₹${ord.total_amount}).`;
      } else {
        reply = `I couldn't find order **${ordMatch[0].toUpperCase()}**. Please double-check the order number on the Track Order page.`;
      }
    } else {
      reply = 'Please share your MOWS Order Number (e.g. `MOWS-2026-XXXXXX`) to check its status, or visit our Track Order page.';
    }
  } else if (parsed.intent === 'policy') {
    const supEmail = settings.support_email || 'mows22723@gmail.com';
    const supPhone = settings.support_phone || '+91 9632526052';
    const codFee = Object.prototype.hasOwnProperty.call(settings, 'cod_fee')
      ? String(settings.cod_fee ?? '').trim() === ''
        ? 0
        : Number(settings.cod_fee)
      : 100;
    if (parsed.raw_lower.includes('size') || parsed.raw_lower.includes('அளவு')) {
      reply = isTa
        ? 'MOWS அளவுகள் 4–16 வயது (`4-5Y` முதல் `14-15Y` வரை). துல்லியமான அளவுகளுக்கு Size Guide பக்கத்தைப் பார்க்கவும்.'
        : 'MOWS sizes cover ages 4–16 (`4-5Y`, `6-7Y`, `8-9Y`, `10-11Y`, `12-13Y`, `14-15Y` relaxed fits). Check chest & length inches on our **Size Guide** page!';
    } else if (parsed.raw_lower.includes('return') || parsed.raw_lower.includes('exchange') || parsed.raw_lower.includes('refund')) {
      reply = isTa
        ? `பயன்படுத்தாத, துவைக்காத ஆடைகளை 7 நாட்களுக்குள் மாற்றவோ ரிட்டர்ன் செய்யவோ முடியும். உதவிக்கு ${supEmail} / ${supPhone}.`
        : `Unworn, unwashed garments with tags intact can be exchanged or returned within 7 days of delivery. Contact **${supEmail}** or **${supPhone}** for quick support.`;
    } else {
      reply = isTa
        ? `₹${threshold}-க்கு மேல் இலவச டெலிவரி (கீழ் ₹${flatRate}). ${codFee > 0 ? `COD கட்டணம் +₹${codFee}.` : 'COD இலவசம்.'}`
        : `Prepaid orders above ₹${threshold} ship FREE (₹${flatRate} below ₹${threshold}). ${codFee > 0 ? `Cash on Delivery carries +₹${codFee} handling fee.` : 'Cash on Delivery has no extra fee.'}`;
    }
  } else {
    // Search / Recommend / Pair / Compare
    const matches = findMatchingProducts(catalog, parsed.entities, context);
    productsOut = matches.slice(0, 5);
    if (productsOut.length === 0) {
      reply = isTa
        ? 'மன்னிக்கவும், இந்த தேடலுக்கு பொருந்தும் ஆடைகள் தற்போது இல்லை. வேறு விலை அல்லது வகையை முயற்சிக்கவும்.'
        : `Sorry, no active products currently match those exact filters${parsed.entities.max_price ? ` under ₹${parsed.entities.max_price}` : ''}. Would you like to see our closest picks under ₹900?`;
    } else {
      reply = isTa
        ? `உங்கள் தேடலுக்குப் பொருந்தும் **${matches.length}** MOWS ஆடைகள் கிடைத்துள்ளன. கீழே உள்ளவற்றைப் பாருங்கள்!`
        : `Sure! I found **${matches.length}** matching MOWS style(s)${parsed.entities.size ? ` in size **${parsed.entities.size}**` : ''}${parsed.entities.max_price ? ` under **₹${parsed.entities.max_price}**` : ''}. Here are the top picks:`;
    }
  }

  const groundedResult = {
    intent: parsed.intent,
    reply,
    products: productsOut,
    actions,
    order: orderOut,
    checkout_confirmation: parsed.intent === 'checkout',
    quick_replies: quickReplies,
    context: {
      language: lang,
      last_product_ids: productsOut.map((p) => p.id),
      last_size: parsed.entities.size || context.last_size || null,
    },
  };

  const llmResult = await enhanceWithLlmIfConfigured(rawMessage, lang, history, groundedResult, cartSummary, settings);
  if (llmResult?.reply) groundedResult.reply = llmResult.reply;
  if (Array.isArray(llmResult?.quick_replies) && llmResult.quick_replies.length > 0) {
    groundedResult.quick_replies = llmResult.quick_replies.slice(0, 4);
  }

  groundedResult.language = lang;
  groundedResult.ai_mode = llmResult ? 'llm' : 'smart_assistant';
  groundedResult.cart_summary = cartSummary;
  return groundedResult;
}

module.exports = {
  processChatMessage,
};
