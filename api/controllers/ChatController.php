<?php
/**
 * AI Shopping Assistant Controller for MOWS Kids Clothing (Boys Ages 4-16).
 *
 * - Grounds every product, price, stock, comparison, outfit pairing, and order
 *   lookup strictly in live MySQL database records (no fabricated data).
 * - Uses secure backend environment variables (GEMINI_API_KEY / OPENAI_API_KEY /
 *   GROQ_API_KEY via Env::get) when configured, with full bilingual English +
 *   Tamil deterministic NLU fallback when no external key is set.
 */
class ChatController
{
    public static function handleMessage(PDO $pdo, array $config): void
    {
        $data = Validator::jsonInput();
        $rawMessage = trim((string)($data['message'] ?? ''));
        $reqLang = strtolower((string)($data['language'] ?? 'auto'));
        $history = is_array($data['history'] ?? null) ? array_slice($data['history'], -10) : [];
        $context = is_array($data['context'] ?? null) ? $data['context'] : [];
        $clientCart = is_array($data['cart'] ?? null) ? $data['cart'] : [];
        $clientWishlist = is_array($data['wishlist'] ?? null) ? $data['wishlist'] : [];

        if ($rawMessage === '') {
            Response::error('Please enter a message for the MOWS shopping assistant.', 422);
        }

        $settings = StorefrontController::getSettingsMap($pdo);
        $authUser = Auth::currentUser($config);
        $lang = self::detectLanguage($rawMessage, $reqLang, $context['language'] ?? 'en');
        $catalog = self::loadFullActiveCatalog($pdo);
        $validatedCart = self::validateClientCart($pdo, $clientCart, $settings);

        // Parse entities & intent from customer message + conversation context
        $parsed = self::parseIntentAndEntities($rawMessage, $lang, $context, $catalog, $validatedCart);

        // Build verified response payload strictly from MySQL & validated state
        $result = self::executeShoppingIntent(
            $pdo,
            $config,
            $settings,
            $authUser,
            $catalog,
            $validatedCart,
            $clientWishlist,
            $parsed,
            $context,
            $lang,
            $rawMessage
        );

        // Optionally enhance the conversational reply via LLM API if configured in env
        $llmUsed = false;
        $llmResult = self::enhanceWithLlmIfConfigured(
            $rawMessage,
            $lang,
            $history,
            $result,
            $validatedCart,
            $settings
        );
        if ($llmResult !== null) {
            if (!empty($llmResult['reply'])) {
                $result['reply'] = $llmResult['reply'];
            }
            if (!empty($llmResult['quick_replies']) && is_array($llmResult['quick_replies'])) {
                $result['quick_replies'] = array_slice($llmResult['quick_replies'], 0, 4);
            }
            $llmUsed = true;
        }

        $result['language'] = $lang;
        $result['ai_mode'] = $llmUsed ? 'llm' : 'smart_assistant';
        $result['cart_summary'] = [
            'item_count' => $validatedCart['item_count'],
            'subtotal' => $validatedCart['subtotal'],
            'free_shipping_threshold' => $validatedCart['free_shipping_threshold'],
            'remaining_for_free_shipping' => $validatedCart['remaining_for_free_shipping'],
            'shipping_estimate' => $validatedCart['shipping_estimate'],
        ];

        Response::success($result);
    }

    private static function detectLanguage(string $msg, string $reqLang, string $prevLang = 'en'): string
    {
        $lower = mb_strtolower($msg, 'UTF-8');

        // Explicit language switches
        if (preg_match('/\b(switch to tamil|speak tamil|tamil please|in tamil)\b/i', $msg) || str_contains($msg, 'தமிழ்')) {
            if (!str_contains($lower, 'english')) {
                return 'ta';
            }
        }
        if (preg_match('/\b(switch to english|speak english|in english|english please)\b/i', $msg)) {
            return 'en';
        }

        // Native Tamil Unicode script
        if (preg_match('/\p{Tamil}/u', $msg)) {
            return 'ta';
        }

        // Common Tanglish / Romanized Tamil shopping phrases
        if (preg_match('/\b(venum|vayasu|vayasuku|pattu|payyan|payyanuku|kaattu|kaatu|sattai|kammi|vilai|evalo|nalla|edhu|seru|serunga|eduthudu|neekku|paru|paarunga|vanakkam|nanri)\b/i', $lower)) {
            return 'ta';
        }

        if ($reqLang === 'ta' || $reqLang === 'en') {
            return $reqLang;
        }

        return $prevLang === 'ta' ? 'ta' : 'en';
    }

    private static function loadFullActiveCatalog(PDO $pdo): array
    {
        $rows = $pdo->query(
            'SELECT p.*, c.name AS collection_name, c.slug AS collection_slug
             FROM products p
             LEFT JOIN collections c ON c.id = p.collection_id
             WHERE p.status = "active"
             ORDER BY p.is_best_seller DESC, p.is_featured DESC, p.is_new_arrival DESC, p.id ASC'
        )->fetchAll();

        $hydrated = ProductController::hydrateProducts($pdo, $rows);
        if (empty($hydrated)) {
            return [];
        }

        $ids = array_column($hydrated, 'id');
        $placeholders = implode(',', array_fill(0, count($ids), '?'));
        $varStmt = $pdo->prepare(
            "SELECT id, product_id, sku, color_name, color_hex, size, stock_qty, price_override
             FROM product_variants
             WHERE product_id IN ($placeholders)
             ORDER BY FIELD(size, '4-5Y','6-7Y','8-9Y','10-11Y','12-13Y','14-15Y'), id ASC"
        );
        $varStmt->execute($ids);

        $byProd = [];
        foreach ($varStmt->fetchAll() as $v) {
            $v['id'] = (int)$v['id'];
            $v['product_id'] = (int)$v['product_id'];
            $v['stock_qty'] = (int)$v['stock_qty'];
            $v['price_override'] = $v['price_override'] !== null ? (float)$v['price_override'] : null;
            $byProd[$v['product_id']][] = $v;
        }

        foreach ($hydrated as &$p) {
            $p['variants'] = $byProd[$p['id']] ?? [];
        }

        return $hydrated;
    }

    private static function validateClientCart(PDO $pdo, array $clientCart, array $settings): array
    {
        $threshold = (float)($settings['free_shipping_threshold'] ?? 999);
        $flatRate = (float)($settings['shipping_flat_rate'] ?? 79);

        if (empty($clientCart)) {
            return [
                'items' => [],
                'item_count' => 0,
                'subtotal' => 0.0,
                'free_shipping_threshold' => $threshold,
                'remaining_for_free_shipping' => $threshold,
                'shipping_estimate' => 0.0,
            ];
        }

        $stmt = $pdo->prepare(
            'SELECT pv.id AS variant_id, pv.sku, pv.color_name, pv.size, pv.stock_qty, pv.price_override,
                    p.id AS product_id, p.name, p.slug, p.price, p.status
             FROM product_variants pv
             INNER JOIN products p ON p.id = pv.product_id
             WHERE pv.id = ?
             LIMIT 1'
        );

        $validatedItems = [];
        $subtotal = 0.0;
        $count = 0;

        foreach ($clientCart as $line) {
            $vid = (int)($line['variant_id'] ?? 0);
            $qty = max(1, (int)($line['quantity'] ?? 1));
            if ($vid <= 0) {
                continue;
            }
            $stmt->execute([$vid]);
            $row = $stmt->fetch();
            if ($row && $row['status'] === 'active') {
                $unit = $row['price_override'] !== null ? (float)$row['price_override'] : (float)$row['price'];
                $availQty = min($qty, max(1, (int)$row['stock_qty']));
                $lineTotal = round($unit * $availQty, 2);
                $subtotal += $lineTotal;
                $count += $availQty;
                $validatedItems[] = [
                    'variant_id' => (int)$row['variant_id'],
                    'product_id' => (int)$row['product_id'],
                    'name' => $row['name'],
                    'slug' => $row['slug'],
                    'sku' => $row['sku'],
                    'color_name' => $row['color_name'],
                    'size' => $row['size'],
                    'price' => $unit,
                    'quantity' => $availQty,
                    'max_stock' => (int)$row['stock_qty'],
                    'line_total' => $lineTotal,
                    'in_stock' => (int)$row['stock_qty'] > 0,
                    'image' => $line['image'] ?? '',
                ];
            }
        }

        $remaining = max(0.0, round($threshold - $subtotal, 2));
        $shipping = ($subtotal > 0 && $subtotal < $threshold) ? $flatRate : 0.0;

        return [
            'items' => $validatedItems,
            'item_count' => $count,
            'subtotal' => round($subtotal, 2),
            'free_shipping_threshold' => $threshold,
            'remaining_for_free_shipping' => $remaining,
            'shipping_estimate' => $shipping,
        ];
    }

    private static function containsAny(string $haystack, array $needles): bool
    {
        foreach ($needles as $needle) {
            if ($needle !== '' && mb_stripos($haystack, $needle, 0, 'UTF-8') !== false) {
                return true;
            }
        }
        return false;
    }

    private static function ageToSize(int $age): string
    {
        if ($age <= 5) return '4-5Y';
        if ($age <= 7) return '6-7Y';
        if ($age <= 9) return '8-9Y';
        if ($age <= 11) return '10-11Y';
        if ($age <= 13) return '12-13Y';
        return '14-15Y';
    }

    private static function parseIntentAndEntities(
        string $msg,
        string $lang,
        array $context,
        array $catalog,
        array $validatedCart
    ): array {
        $lower = mb_strtolower($msg, 'UTF-8');

        // 1. Extract order number or email/phone for order tracking
        $orderNumber = null;
        if (preg_match('/\b(MOWS-\d{4}-[A-Z0-9]{4,10})\b/i', $msg, $m)) {
            $orderNumber = strtoupper($m[1]);
        }
        $email = null;
        if (preg_match('/[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}/i', $msg, $m)) {
            $email = strtolower($m[0]);
        }
        $phone = null;
        if (preg_match('/(?:\+91[\-\s]?)?([6-9]\d{9})\b/', preg_replace('/[\s\-]+/', '', $msg), $m)) {
            $phone = $m[1];
        }

        // 2. Extract age (4..16) -> size bucket
        $age = null;
        $size = null;
        if (preg_match('/\b(4-5y|6-7y|8-9y|10-11y|12-13y|14-15y)\b/i', $msg, $m)) {
            $size = strtoupper($m[1]);
        } elseif (
            preg_match('/(\d{1,2})\s*(?:-|\s)?(?:years?\s*old|year|years|yr|yrs|yo|வயது|vayasu|vayasuku)(?=$|\s|[^\p{L}])/iu', $msg, $m) ||
            preg_match('/(?:age|boy|boys|kid|kids|for|பையனுக்கு|பையன்)\s*(\d{1,2})(?=$|\s|[^\p{N}])/iu', $msg, $m)
        ) {
            $parsedAge = (int)$m[1];
            if ($parsedAge >= 3 && $parsedAge <= 16) {
                $age = max(4, $parsedAge);
                $size = self::ageToSize($age);
            }
        }

        // 3. Extract price constraints (under/below/less than/max or above/min or range)
        $minPrice = null;
        $maxPrice = null;
        if (preg_match('/(?:between|from)\s*(?:₹|rs\.?|inr)?\s*(\d{2,5})\s*(?:and|to|-)\s*(?:₹|rs\.?|inr)?\s*(\d{2,5})/i', $msg, $m)) {
            $minPrice = (float)$m[1];
            $maxPrice = (float)$m[2];
        } elseif (preg_match('/(?:under|below|less\s*than|within|max|upto|up\s*to|budget|cheap|கீழே|கீழ|குறைவாக|குறைவான|kammi)\s*(?:₹|rs\.?|inr)?\s*(\d{2,5})/iu', $msg, $m) ||
            preg_match('/(?:₹|rs\.?|inr)\s*(\d{2,5})\s*(?:or\s*less|below|under|கீழே|கீழ|குறைவா)/iu', $msg, $m)
        ) {
            $maxPrice = (float)$m[1];
        } elseif (preg_match('/(?:above|over|more\s*than|min)\s*(?:₹|rs\.?|inr)?\s*(\d{2,5})/i', $msg, $m)) {
            $minPrice = (float)$m[1];
        }

        // 4. Category keywords
        $categoryFilter = null;
        $catAliases = [
            't-shirt' => ['t-shirt', 'tshirt', 't-shirts', 'tshirts', 'tee', 'tees', 'டீ-ஷர்ட்', 'டீஷர்ட்', 'டீ ஷர்ட்', 'சட்டை'],
            'oversized' => ['oversized', 'over sized', 'baggy', 'drop shoulder', 'ஓவர்சைஸ்'],
            'graphic' => ['graphic', 'print', 'printed', 'smiley', 'கிராபிக்'],
            'cargo' => ['cargo', 'cargos', 'கார்கோ'],
            'jogger' => ['jogger', 'joggers', 'track', 'ஜாகர்'],
            'short' => ['short', 'shorts', 'நிக்கர்', 'ஷார்ட்ஸ்'],
            'bottom' => ['bottom', 'bottoms', 'pant', 'pants', 'trouser', 'trousers', 'பேண்ட்'],
            'coord' => ['co-ord', 'coord', 'coords', 'co-ords', 'set', 'sets', 'outfit set', 'செட்'],
            'hoodie' => ['hoodie', 'hoodies', 'sweatshirt', 'sweatshirts', 'winter', 'jacket', 'ஹூடி'],
        ];
        foreach ($catAliases as $norm => $words) {
            foreach ($words as $w) {
                if (mb_stripos($lower, $w, 0, 'UTF-8') !== false) {
                    $categoryFilter = $norm;
                    break 2;
                }
            }
        }

        // 5. Color keywords
        $colorFilter = null;
        $colorKeywords = [
            'navy' => ['navy', 'dark blue', 'நீலம்'],
            'blue' => ['blue', 'sky blue', 'royal blue'],
            'yellow' => ['yellow', 'gold', 'mustard', 'மஞ்சள்'],
            'black' => ['black', 'charcoal', 'கருப்பு'],
            'white' => ['white', 'ivory', 'வெள்ளை'],
            'cream' => ['cream', 'beige', 'sand', 'கிரீம்'],
            'olive' => ['olive', 'green', 'sage', 'பச்சை'],
            'grey' => ['grey', 'gray', 'ash', 'சாம்பல்'],
            'khaki' => ['khaki', 'tan', 'brown'],
            'red' => ['red', 'maroon', 'சிவப்பு'],
        ];
        foreach ($colorKeywords as $cName => $cWords) {
            foreach ($cWords as $cw) {
                if (mb_stripos($lower, $cw, 0, 'UTF-8') !== false) {
                    $colorFilter = $cName;
                    break 2;
                }
            }
        }

        // 6. Collection match
        $collectionFilter = null;
        $colAliases = [
            'mini-rebels' => ['mini rebels', 'rebel'],
            'play-buddies' => ['play buddies', 'playful'],
            'mini-icons' => ['mini icons', 'minimal', 'icon'],
            'vibe-tribe' => ['vibe tribe', 'vibe'],
            'little-explorers' => ['little explorers', 'explorer', 'adventure'],
        ];
        foreach ($colAliases as $cSlug => $cWords) {
            foreach ($cWords as $cw) {
                if (str_contains($lower, $cw)) {
                    $collectionFilter = $cSlug;
                    break 2;
                }
            }
        }

        // 7. Match specific product name(s) mentioned in message
        $matchedProducts = self::findProductsMentionedInText($msg, $catalog);

        // 8. Flags: new arrival, best seller, sale/discount, greeting, ordinal reference
        $onlyNew = (bool)preg_match('/\b(new\s*arrival|just\s*landed|latest)\b/i', $lower) || self::containsAny($lower, ['புதிய']);
        $onlyBest = (bool)preg_match('/\b(best\s*seller|popular|trending|top\s*rated|favourite)\b/i', $lower);
        $onlySale = (bool)preg_match('/\b(sale|offer|discount|deal|promo)\b/i', $lower) || self::containsAny($lower, ['சலுகை', 'தள்ளுபடி']);

        $ordinalIdx = null;
        if (preg_match('/\b(first|1st|one|this|that|it|recommended)\b/i', $lower) || self::containsAny($lower, ['முதல்', 'இதை', 'அதை'])) {
            $ordinalIdx = 0;
        } elseif (preg_match('/\b(second|2nd|two)\b/i', $lower) || self::containsAny($lower, ['இரண்டாவது'])) {
            $ordinalIdx = 1;
        } elseif (preg_match('/\b(third|3rd|three)\b/i', $lower) || self::containsAny($lower, ['மூன்றாவது'])) {
            $ordinalIdx = 2;
        }

        // Coupon code detection
        $couponCode = null;
        if (preg_match('/\b(?:coupon|code|promo)\s*(?:is|:)?\s*([A-Z0-9]{4,20})\b/i', $msg, $m)) {
            $couponCode = strtoupper($m[1]);
        }

        // 9. Intent classification (ordered from most specific action -> browsing)
        $intent = 'search';

        if ((preg_match('/\b(remove|delete|drop|take\s*out)\b/i', $lower) || self::containsAny($lower, ['நீக்கு', 'எடு'])) &&
            (preg_match('/\b(cart|bag|basket)\b/i', $lower) || self::containsAny($lower, ['கார்ட்'])) ||
            preg_match('/\b(clear\s*cart|empty\s*cart|clear\s*bag)\b/i', $lower)
        ) {
            $intent = 'remove_from_cart';
        } elseif (
            ((preg_match('/\b(add|put|buy|order\s*this|save)\b/i', $lower) || self::containsAny($lower, ['சேர்', 'சேர்க்க', 'வாங்க'])) &&
             (preg_match('/\b(wishlist|wish\s*list)\b/i', $lower) || self::containsAny($lower, ['விருப்ப']))) ||
            preg_match('/\b(wishlist|save\s*for\s*later)\b/i', $lower) ||
            self::containsAny($lower, ['விருப்பப் பட்டியல்', 'விருப்ப பட்டியல்'])
        ) {
            $intent = 'add_to_wishlist';
        } elseif (
            (preg_match('/\b(add|put)\b/i', $lower) || self::containsAny($lower, ['கார்ட்டில்', 'சேர்'])) &&
            (preg_match('/\b(cart|bag|basket|this|it|one|tee|pant|cargo|hoodie|short|set)\b/i', $lower) ||
             self::containsAny($lower, ['கார்ட்', 'இதை', 'சேர்']) ||
             !empty($matchedProducts) ||
             !empty($context['last_product_ids']))
        ) {
            $intent = 'add_to_cart';
        } elseif (preg_match('/\b(checkout|place\s*(?:my|the)?\s*order|proceed\s*to\s*pay|pay\s*now|buy\s*cart)\b/i', $lower) ||
            self::containsAny($lower, ['ஆர்டர் செய்', 'செக்அவுட்'])
        ) {
            $intent = 'checkout';
        } elseif (preg_match('/\b(view\s*cart|check\s*cart|my\s*cart|what.*in\s*(?:my\s*)?(?:cart|bag)|cart\s*total|show\s*bag)\b/i', $lower) ||
            self::containsAny($lower, ['கார்ட் காட்டு', 'கார்ட் பார்', 'என் கார்ட்']) ||
            trim($lower) === 'cart'
        ) {
            $intent = 'view_cart';
        } elseif ($orderNumber !== null ||
            preg_match('/\b(track|order\s*status|where\s*is\s*my\s*order|my\s*orders|delivery\s*status)\b/i', $lower) ||
            self::containsAny($lower, ['ஆர்டர் நிலை', 'ஆர்டர் எங்கே'])
        ) {
            $intent = 'track_order';
        } elseif (preg_match('/\b(compare|difference|vs|versus|better\s*between)\b/i', $lower) ||
            self::containsAny($lower, ['ஒப்பிடு', 'வித்தியாசம்'])
        ) {
            $intent = 'compare';
        } elseif (preg_match('/\b(match|matching|pair|combine|combination|complete\s*the\s*look|go\s*with|goes\s*with|outfit)\b/i', $lower) ||
            self::containsAny($lower, ['மேட்சிங்', 'சேர்த்து அணிய', 'பொருந்தும்'])
        ) {
            $intent = 'outfit_pairing';
        } elseif (preg_match('/\b(which\s*(?:one\s*)?(?:is|would\s*be)?\s*(?:the\s*)?best|recommend|suggest\s*(?:the\s*)?best|pick\s*one)\b/i', $lower) ||
            self::containsAny($lower, ['எது பெஸ்ட்', 'எது நல்லது', 'சிறந்தது'])
        ) {
            $intent = 'recommend_best';
        } elseif ((preg_match('/\b(return|refund|exchange|replace|delivery\s*policy|shipping|cod|cash\s*on\s*delivery|payment|size\s*guide|size\s*chart|fabric|wash|care|contact|support|help|policy)\b/i', $lower) ||
            self::containsAny($lower, ['ரிட்டர்ன்', 'மாற்ற', 'டெலிவரி', 'அளவு'])) &&
            $categoryFilter === null && $maxPrice === null && $age === null && empty($matchedProducts)
        ) {
            $intent = 'policy';
        } elseif ((preg_match('/\b(explain|tell\s*me\s*about|details|price|stock|available|availability|sizes|colors|colours|describe)\b/i', $lower) ||
            self::containsAny($lower, ['விவரம்', 'விலை', 'ஸ்டாக்'])) &&
            (!empty($matchedProducts) || ($ordinalIdx !== null && !empty($context['last_product_ids'])))
        ) {
            $intent = 'product_details';
        } elseif (preg_match('/^(hi|hello|hey|vanakkam|namaste|good\s*(morning|afternoon|evening)|howdy|start)[\s!?.]*$/i', trim($msg)) ||
            self::containsAny(trim($lower), ['வணக்கம்'])
        ) {
            $intent = 'greeting';
        }

        // Preserve category/size/age across follow-up refinements ("Show me below 500", "In navy?")
        $isFollowUpRefinement = (
            $intent === 'search' &&
            $categoryFilter === null &&
            $collectionFilter === null &&
            !$onlyNew && !$onlyBest && !$onlySale &&
            ($maxPrice !== null || $minPrice !== null || $colorFilter !== null || $size !== null) &&
            !empty($context['last_category'])
        );
        if ($isFollowUpRefinement) {
            $categoryFilter = $context['last_category'];
        }
        if ($size === null && ($maxPrice !== null || $colorFilter !== null) && !empty($context['last_size']) && $intent === 'search') {
            $size = $context['last_size'];
        }
        if ($age === null && !empty($context['last_age']) && $size === $context['last_size'] ?? null) {
            $age = (int)$context['last_age'];
        }

        return [
            'intent' => $intent,
            'age' => $age,
            'size' => $size,
            'category' => $categoryFilter,
            'color' => $colorFilter,
            'collection' => $collectionFilter,
            'min_price' => $minPrice,
            'max_price' => $maxPrice,
            'only_new' => $onlyNew,
            'only_best' => $onlyBest,
            'only_sale' => $onlySale,
            'matched_products' => $matchedProducts,
            'ordinal_idx' => $ordinalIdx,
            'order_number' => $orderNumber,
            'email' => $email,
            'phone' => $phone,
            'coupon_code' => $couponCode,
            'raw_lower' => $lower,
        ];
    }

    private static function findProductsMentionedInText(string $msg, array $catalog): array
    {
        $cleanMsg = mb_strtolower($msg, 'UTF-8');
        $scored = [];
        foreach ($catalog as $p) {
            $pName = mb_strtolower($p['name'], 'UTF-8');
            $pSku = mb_strtolower((string)($p['sku'] ?? ''), 'UTF-8');
            if ($pSku !== '' && str_contains($cleanMsg, $pSku)) {
                $scored[] = ['score' => 100, 'product' => $p];
                continue;
            }
            if (str_contains($cleanMsg, $pName)) {
                $scored[] = ['score' => 95, 'product' => $p];
                continue;
            }

            // Partial token overlap (ignoring common stopwords and generic garment words alone)
            $tokens = array_values(array_filter(
                preg_split('/[\s\-&,]+/', $pName),
                fn($t) => mb_strlen($t, 'UTF-8') >= 3 && !in_array($t, ['mows', 'kids', 'boys', 'the', 'and', 'for'], true)
            ));
            $hits = 0;
            foreach ($tokens as $tok) {
                if (str_contains($cleanMsg, $tok)) {
                    $hits++;
                }
            }
            if ($hits >= 2 || ($hits === 1 && count($tokens) === 1)) {
                $scored[] = ['score' => $hits * 15, 'product' => $p];
            }
        }

        usort($scored, fn($a, $b) => $b['score'] <=> $a['score']);
        return array_map(fn($s) => $s['product'], array_slice($scored, 0, 3));
    }

    private static function filterCatalog(array $catalog, array $filters): array
    {
        $out = [];
        foreach ($catalog as $p) {
            // Category filter
            if (!empty($filters['category'])) {
                $cat = strtolower($p['category'] ?? '');
                $short = strtolower(($p['short_description'] ?? '') . ' ' . ($p['name'] ?? '') . ' ' . ($p['fit_type'] ?? ''));
                $want = $filters['category'];
                $catMatch = match ($want) {
                    't-shirt' => str_contains($cat, 't-shirt') || (bool)preg_match('/\b(t-shirt|tshirt|tee|tees)\b/i', $p['name'] ?? ''),
                    'oversized' => str_contains($cat, 'oversized') || str_contains($short, 'oversized'),
                    'graphic' => str_contains($cat, 'graphic') || str_contains($short, 'graphic') || str_contains($short, 'smiley'),
                    'cargo' => str_contains($cat, 'cargo') || str_contains($short, 'cargo'),
                    'jogger' => str_contains($cat, 'jogger') || str_contains($short, 'jogger'),
                    'short' => str_contains($cat, 'short') || str_contains($short, 'short'),
                    'bottom' => str_contains($cat, 'cargo') || str_contains($cat, 'jogger') || str_contains($cat, 'short') || str_contains($cat, 'pant'),
                    'coord' => str_contains($cat, 'co-ord') || str_contains($cat, 'set') || str_contains($short, 'set'),
                    'hoodie' => str_contains($cat, 'hoodie') || str_contains($cat, 'sweatshirt') || str_contains($short, 'hoodie'),
                    default => str_contains($cat, $want),
                };
                if (!$catMatch) continue;
            }

            if (!empty($filters['collection']) && ($p['collection_slug'] ?? '') !== $filters['collection']) {
                continue;
            }

            if (!empty($filters['only_new']) && empty($p['is_new_arrival'])) {
                continue;
            }
            if (!empty($filters['only_best']) && empty($p['is_best_seller']) && empty($p['is_featured'])) {
                continue;
            }
            if (!empty($filters['only_sale']) && !(($p['compare_at_price'] ?? 0) > $p['price'])) {
                continue;
            }

            if (!empty($filters['min_price']) && $p['price'] < (float)$filters['min_price']) {
                continue;
            }
            if (!empty($filters['max_price']) && $p['price'] > (float)$filters['max_price']) {
                continue;
            }

            // Size & Color stock check against variants
            if (!empty($filters['size']) || !empty($filters['color'])) {
                $variantMatched = false;
                foreach ($p['variants'] as $v) {
                    if ($v['stock_qty'] <= 0) continue;
                    $sizeOk = empty($filters['size']) || strcasecmp($v['size'], $filters['size']) === 0;
                    $colorOk = empty($filters['color']) || str_contains(strtolower($v['color_name']), $filters['color']);
                    if ($sizeOk && $colorOk) {
                        $variantMatched = true;
                        break;
                    }
                }
                if (!$variantMatched) continue;
            } elseif ((int)($p['total_stock'] ?? 0) <= 0) {
                continue;
            }

            $out[] = $p;
        }

        // Also allow free-text keyword fallback when strict category wasn't matched
        if (empty($out) && empty($filters['category']) && empty($filters['max_price']) && empty($filters['size']) && !empty($filters['raw_lower'])) {
            $terms = array_filter(preg_split('/\s+/', $filters['raw_lower']), fn($t) => strlen($t) >= 3);
            foreach ($catalog as $p) {
                $haystack = strtolower($p['name'] . ' ' . $p['category'] . ' ' . ($p['short_description'] ?? '') . ' ' . ($p['description'] ?? '') . ' ' . ($p['collection_name'] ?? ''));
                foreach ($terms as $t) {
                    if (str_contains($haystack, $t)) {
                        $out[] = $p;
                        break;
                    }
                }
            }
        }

        return $out;
    }

    private static function indexCatalogById(array $catalog): array
    {
        $map = [];
        foreach ($catalog as $p) {
            $map[(int)$p['id']] = $p;
        }
        return $map;
    }

    private static function resolveTargetProduct(array $parsed, array $context, array $catalog): ?array
    {
        if (!empty($parsed['matched_products'])) {
            return $parsed['matched_products'][0];
        }
        $byId = self::indexCatalogById($catalog);

        // If user just asked "which one is best?" previously, prioritize focused_product_id on "add this to cart"
        if (($parsed['ordinal_idx'] === 0 || $parsed['ordinal_idx'] === null) && !empty($context['focused_product_id'])) {
            $fid = (int)$context['focused_product_id'];
            if (isset($byId[$fid])) {
                return $byId[$fid];
            }
        }

        $lastIds = is_array($context['last_product_ids'] ?? null) ? $context['last_product_ids'] : [];
        if (!empty($lastIds)) {
            $pickIdx = $parsed['ordinal_idx'] ?? 0;
            $targetId = (int)($lastIds[$pickIdx] ?? $lastIds[0]);
            if (isset($byId[$targetId])) {
                return $byId[$targetId];
            }
        }
        return null;
    }

    private static function pickBestVariant(array $product, ?string $preferredSize, ?string $preferredColor): ?array
    {
        $variants = array_values(array_filter($product['variants'] ?? [], fn($v) => (int)$v['stock_qty'] > 0));
        if (empty($variants)) {
            return null;
        }

        // Exact size + color
        if ($preferredSize && $preferredColor) {
            foreach ($variants as $v) {
                if (strcasecmp($v['size'], $preferredSize) === 0 && str_contains(strtolower($v['color_name']), $preferredColor)) {
                    return $v;
                }
            }
        }
        // Preferred size
        if ($preferredSize) {
            foreach ($variants as $v) {
                if (strcasecmp($v['size'], $preferredSize) === 0) {
                    return $v;
                }
            }
        }
        // Preferred color
        if ($preferredColor) {
            foreach ($variants as $v) {
                if (str_contains(strtolower($v['color_name']), $preferredColor)) {
                    return $v;
                }
            }
        }

        return $variants[0];
    }

    private static function cleanSpecText(?string $val, string $fallback = ''): string
    {
        $clean = trim((string)$val);
        if ($clean === '' || preg_match('/^to\s*be\s*confirmed/i', $clean)) {
            return $fallback;
        }
        $clean = trim((string)preg_replace('/\s*\([^)]*to\s*be\s*confirmed[^)]*\)/i', '', $clean));
        $clean = trim((string)preg_replace('/to\s*be\s*confirmed.*$/i', '', $clean));
        return $clean !== '' ? $clean : $fallback;
    }

    private static function formatProductCard(array $p): array
    {
        $discountPct = ($p['compare_at_price'] && $p['compare_at_price'] > $p['price'])
            ? (int)round((($p['compare_at_price'] - $p['price']) / $p['compare_at_price']) * 100)
            : 0;

        return [
            'id' => $p['id'],
            'slug' => $p['slug'],
            'sku' => $p['sku'],
            'name' => $p['name'],
            'category' => $p['category'],
            'collection_name' => $p['collection_name'] ?? '',
            'price' => $p['price'],
            'compare_at_price' => $p['compare_at_price'],
            'discount_pct' => $discountPct,
            'primary_image' => $p['primary_image'],
            'fabric_composition' => self::cleanSpecText($p['fabric_composition'] ?? '', 'Soft Breathable Cotton'),
            'gsm' => self::cleanSpecText($p['gsm'] ?? '', ''),
            'fit_type' => self::cleanSpecText($p['fit_type'] ?? '', ''),
            'short_description' => self::cleanSpecText($p['short_description'] ?? '', ''),
            'colors' => $p['colors'] ?? [],
            'sizes' => $p['sizes'] ?? [],
            'total_stock' => (int)($p['total_stock'] ?? 0),
            'variants' => array_map(fn($v) => [
                'id' => (int)$v['id'],
                'sku' => $v['sku'],
                'color_name' => $v['color_name'],
                'color_hex' => $v['color_hex'],
                'size' => $v['size'],
                'stock_qty' => (int)$v['stock_qty'],
                'price_override' => $v['price_override'],
            ], $p['variants'] ?? []),
        ];
    }

    private static function buildCartItemPayload(array $product, array $variant, int $qty = 1): array
    {
        $unitPrice = $variant['price_override'] !== null ? (float)$variant['price_override'] : (float)$product['price'];
        $safeQty = max(1, min((int)$variant['stock_qty'], $qty));
        return [
            'product_id' => (int)$product['id'],
            'variant_id' => (int)$variant['id'],
            'slug' => $product['slug'],
            'name' => $product['name'],
            'sku' => $variant['sku'],
            'color_name' => $variant['color_name'],
            'size' => $variant['size'],
            'price' => $unitPrice,
            'image' => $product['primary_image'],
            'max_stock' => (int)$variant['stock_qty'],
            'quantity' => $safeQty,
        ];
    }

    private static function executeShoppingIntent(
        PDO $pdo,
        array $config,
        array $settings,
        ?array $authUser,
        array $catalog,
        array $validatedCart,
        array $clientWishlist,
        array $parsed,
        array $context,
        string $lang,
        string $rawMessage
    ): array {
        $isTa = $lang === 'ta';
        $byId = self::indexCatalogById($catalog);
        $nextContext = [
            'language' => $lang,
            'last_category' => $parsed['category'] ?? ($context['last_category'] ?? null),
            'last_size' => $parsed['size'] ?? ($context['last_size'] ?? null),
            'last_age' => $parsed['age'] ?? ($context['last_age'] ?? null),
            'last_color' => $parsed['color'] ?? ($context['last_color'] ?? null),
            'last_product_ids' => $context['last_product_ids'] ?? [],
            'focused_product_id' => $context['focused_product_id'] ?? null,
        ];

        $reply = '';
        $productsOut = [];
        $actions = [];
        $comparison = null;
        $outfitPairing = null;
        $orderOut = null;
        $checkoutConfirmation = null;
        $quickReplies = [];

        switch ($parsed['intent']) {
            case 'greeting':
                $reply = $isTa
                    ? "வணக்கம்! நான் உங்கள் MOWS AI ஷாப்பிங் உதவியாளர். 4 முதல் 16 வயது பையன்களுக்கான டீ-ஷர்ட்ஸ், கார்கோ பேண்ட்ஸ், கோ-ஆர்ட் செட்கள் & ஹூடீஸ் தேடலாம், விலை/அளவு ஒப்பிடலாம், கார்ட்டில் சேர்க்கலாம் மற்றும் ஆர்டர் நிலையை அறியலாம். இன்று என்ன பார்க்க விரும்புகிறீர்கள்?"
                    : "Hi! Welcome to MOWS Kids Clothing! I can help you find Korean-inspired styles for boys aged 4–16 by age, size, color, or budget, compare pieces, suggest matching outfits, add items straight to your bag, or track your order. What are you shopping for today?";
                $quickReplies = $isTa
                    ? ['8 வயது பையனுக்கு டீ-ஷர்ட் காட்டு', '₹800 கீழ ஆடைகள் காட்டு', 'புதிய வரவுகள்', 'என் ஆர்டர் நிலை']
                    : ['Show me T-shirts for 8-year-old boys', 'Styles under ₹800', 'Suggest a matching outfit', 'Track my order'];
                break;

            case 'add_to_cart':
                $target = self::resolveTargetProduct($parsed, $context, $catalog);
                if (!$target) {
                    $reply = $isTa
                        ? "எந்த ஆடையை கார்ட்டில் சேர்க்க வேண்டும் என்பதைத் தெளிவாகக் கூறுங்கள் அல்லது மேலே உள்ள தயாரிப்பைத் தேர்ந்தெடுக்கவும்."
                        : "Please let me know which product you'd like to add to your bag (or pick from the catalog first, e.g., 'Add the first tee in 8-9Y').";
                    $productsOut = array_map([self::class, 'formatProductCard'], array_slice($catalog, 0, 3));
                    $nextContext['last_product_ids'] = array_column($productsOut, 'id');
                    break;
                }
                $prefSize = $parsed['size'] ?? ($context['last_size'] ?? null);
                $prefColor = $parsed['color'] ?? ($context['last_color'] ?? null);
                $variant = self::pickBestVariant($target, $prefSize, $prefColor);
                if (!$variant) {
                    $reply = $isTa
                        ? "மன்னிக்கவும், {$target['name']} தற்போது ஸ்டாக்கில் இல்லை. இதற்குப் பதிலாக வேறு ஆடைகளைக் காட்டட்டுமா?"
                        : "Sorry, {$target['name']} is currently out of stock across all sizes. Would you like me to suggest similar in-stock styles?";
                    break;
                }

                $cartItem = self::buildCartItemPayload($target, $variant, 1);
                $actions[] = ['type' => 'add_to_cart', 'item' => $cartItem];
                $productsOut = [self::formatProductCard($target)];
                $nextContext['last_product_ids'] = [$target['id']];
                $nextContext['focused_product_id'] = $target['id'];

                $sizeNote = ($parsed['size'] === null && $prefSize === null)
                    ? ($isTa ? " (அளவை {$variant['size']} எனத் தேர்ந்தெடுத்துள்ளேன் — தேவைப்பட்டால் கார்ட்டில் மாற்றலாம்)" : " (Selected {$variant['color_name']} / {$variant['size']} — you can also change size on the product page)")
                    : " ({$variant['color_name']} · {$variant['size']})";

                $reply = $isTa
                    ? "சரி! **{$target['name']}**{$sizeNote} ₹" . number_format($cartItem['price'], 0) . " விலையில் உங்கள் ஷாப்பிங் கார்ட்டில் வெற்றிகரமாகச் சேர்க்கப்பட்டது!"
                    : "Successfully added **{$target['name']}**{$sizeNote} (₹" . number_format($cartItem['price'], 0) . ") to your shopping cart!";
                $quickReplies = $isTa
                    ? ['கார்ட் பார்', 'இதற்கு மேட்சிங் பேண்ட் காட்டு', 'செக்அவுட் செய்']
                    : ['View my cart', 'Suggest matching bottoms', 'Proceed to checkout'];
                break;

            case 'remove_from_cart':
                if (empty($validatedCart['items'])) {
                    $reply = $isTa
                        ? "உங்கள் ஷாப்பிங் கார்ட் தற்போது காலியாக உள்ளது."
                        : "Your shopping bag is currently empty, so there is nothing to remove.";
                    break;
                }
                if (preg_match('/\b(all|clear|empty|அனைத்தும்|முழுவதும்)\b/iu', $parsed['raw_lower'])) {
                    $actions[] = ['type' => 'clear_cart'];
                    $reply = $isTa
                        ? "உங்கள் ஷாப்பிங் கார்ட்டில் உள்ள அனைத்து பொருட்களும் நீக்கப்பட்டன."
                        : "Cleared all items from your shopping bag.";
                    break;
                }
                $toRemove = null;
                foreach ($validatedCart['items'] as $ci) {
                    if (mb_stripos($parsed['raw_lower'], mb_strtolower($ci['name'], 'UTF-8'), 0, 'UTF-8') !== false ||
                        str_contains($parsed['raw_lower'], strtolower($ci['sku']))
                    ) {
                        $toRemove = $ci;
                        break;
                    }
                    $words = array_filter(explode(' ', strtolower($ci['name'])), fn($w) => strlen($w) >= 4);
                    foreach ($words as $w) {
                        if (str_contains($parsed['raw_lower'], $w)) {
                            $toRemove = $ci;
                            break 2;
                        }
                    }
                }
                if (!$toRemove) {
                    $idx = $parsed['ordinal_idx'] ?? (count($validatedCart['items']) - 1);
                    $toRemove = $validatedCart['items'][$idx] ?? $validatedCart['items'][0];
                }
                $actions[] = ['type' => 'remove_from_cart', 'variant_id' => $toRemove['variant_id'], 'name' => $toRemove['name']];
                $reply = $isTa
                    ? "**{$toRemove['name']}** ({$toRemove['color_name']} · {$toRemove['size']}) உங்கள் கார்ட்டிலிருந்து நீக்கப்பட்டது."
                    : "Removed **{$toRemove['name']}** ({$toRemove['color_name']} · {$toRemove['size']}) from your shopping bag.";
                $quickReplies = $isTa ? ['கார்ட் பார்', 'மேலும் ஷாப்பிங் செய்'] : ['Check cart total', 'Browse New Arrivals'];
                break;

            case 'view_cart':
                if (empty($validatedCart['items'])) {
                    $reply = $isTa
                        ? "உங்கள் ஷாப்பிங் கார்ட் தற்போது காலியாக உள்ளது. ₹" . number_format($validatedCart['free_shipping_threshold'], 0) . " க்கு மேல் ஆர்டர் செய்தால் இலவச டெலிவரி கிடைக்கும்!"
                        : "Your shopping cart is currently empty. Add items worth ₹" . number_format($validatedCart['free_shipping_threshold'], 0) . "+ to unlock FREE shipping!";
                    $quickReplies = $isTa ? ['8 வயது டீ-ஷர்ட்ஸ்', 'புதிய வரவுகள்'] : ['Show best sellers', 'T-shirts under ₹800'];
                } else {
                    $lines = [];
                    foreach ($validatedCart['items'] as $ci) {
                        $lines[] = "• {$ci['name']} ({$ci['color_name']}, {$ci['size']}) × {$ci['quantity']} = ₹" . number_format($ci['line_total'], 0);
                    }
                    $shipLine = $validatedCart['remaining_for_free_shipping'] <= 0
                        ? ($isTa ? "இலவச டெலிவரி தகுதி பெற்றுள்ளீர்கள்!" : "You unlocked FREE shipping!")
                        : ($isTa
                            ? "இலவச டெலிவரிக்கு இன்னும் ₹" . number_format($validatedCart['remaining_for_free_shipping'], 0) . " சேர்க்கவும்."
                            : "Add ₹" . number_format($validatedCart['remaining_for_free_shipping'], 0) . " more for FREE shipping.");
                    $reply = $isTa
                        ? "உங்கள் கார்ட்டில் **{$validatedCart['item_count']} பொருட்கள்** உள்ளன:\n" . implode("\n", $lines) . "\n\n**மொத்தத் தொகை (Subtotal): ₹" . number_format($validatedCart['subtotal'], 0) . "**\n{$shipLine}"
                        : "You have **{$validatedCart['item_count']} item(s)** in your cart:\n" . implode("\n", $lines) . "\n\n**Subtotal: ₹" . number_format($validatedCart['subtotal'], 0) . "** · {$shipLine}";
                    $quickReplies = $isTa ? ['செக்அவுட் செய்', 'மேட்சிங் ஆடைகள்'] : ['Proceed to checkout', 'Suggest matching outfit', 'Remove last item'];
                }
                break;

            case 'add_to_wishlist':
                $target = self::resolveTargetProduct($parsed, $context, $catalog);
                if (!$target) {
                    $reply = $isTa
                        ? "எந்த ஆடையை விருப்பப் பட்டியலில் (Wishlist) சேர்க்க வேண்டும்? முதலில் ஒரு தயாரிப்பைத் தேர்ந்தெடுக்கவும்."
                        : "Which product would you like to save to your Wishlist? Ask me to show styles or name the item first.";
                    break;
                }
                $actions[] = ['type' => 'toggle_wishlist', 'product' => self::formatProductCard($target)];
                $productsOut = [self::formatProductCard($target)];
                $alreadySaved = false;
                foreach ($clientWishlist as $w) {
                    if ((int)($w['id'] ?? $w) === (int)$target['id']) {
                        $alreadySaved = true;
                        break;
                    }
                }
                $reply = $isTa
                    ? ($alreadySaved
                        ? "**{$target['name']}** உங்கள் விருப்பப் பட்டியலிலிருந்து (Wishlist) நீக்கப்பட்டது."
                        : "**{$target['name']}** உங்கள் விருப்பப் பட்டியலில் (Wishlist) சேமிக்கப்பட்டது!")
                    : ($alreadySaved
                        ? "Removed **{$target['name']}** from your Wishlist."
                        : "Saved **{$target['name']}** to your Wishlist!");
                $quickReplies = $isTa ? ['கார்ட்டில் சேர்', 'விருப்பப் பட்டியல் பார்'] : ['Add this to cart', 'View Wishlist'];
                break;

            case 'checkout':
                if (empty($validatedCart['items'])) {
                    $reply = $isTa
                        ? "செக்அவுட் செய்ய உங்கள் கார்ட்டில் குறைந்தது ஒரு பொருளையாவது சேர்க்கவும்."
                        : "Your bag is empty! Add at least one item before heading to checkout.";
                    $quickReplies = $isTa ? ['புதிய வரவுகள்', 'சிறந்த விற்பனை'] : ['Show New Arrivals', 'Best Sellers'];
                    break;
                }
                $discount = 0.0;
                $couponMsg = '';
                if (!empty($parsed['coupon_code'])) {
                    $stmt = $pdo->prepare(
                        'SELECT * FROM coupons WHERE code = ? AND is_active = 1 AND (expires_at IS NULL OR expires_at > NOW()) LIMIT 1'
                    );
                    $stmt->execute([$parsed['coupon_code']]);
                    $c = $stmt->fetch();
                    if ($c && $validatedCart['subtotal'] >= (float)$c['min_order_amount']) {
                        $discount = $c['discount_type'] === 'percent'
                            ? round($validatedCart['subtotal'] * ((float)$c['discount_value'] / 100), 2)
                            : min($validatedCart['subtotal'], (float)$c['discount_value']);
                        $couponMsg = " (Coupon {$c['code']}: -₹" . number_format($discount, 0) . ")";
                    }
                }
                $codFee = array_key_exists('cod_fee', $settings)
                    ? (trim((string)$settings['cod_fee']) === '' ? 0.0 : max(0.0, (float)$settings['cod_fee']))
                    : 100.0;
                $codOptLabel = $codFee > 0 ? 'Cash on Delivery (+₹' . number_format($codFee, 0) . ')' : 'Cash on Delivery (COD)';
                $finalTotal = max(0, $validatedCart['subtotal'] - $discount) + $validatedCart['shipping_estimate'];
                $rzpEnabled = !empty($config['razorpay']['enabled']) && !empty($config['razorpay']['key_id']);
                $checkoutConfirmation = [
                    'items' => $validatedCart['items'],
                    'subtotal' => $validatedCart['subtotal'],
                    'discount' => $discount,
                    'shipping' => $validatedCart['shipping_estimate'],
                    'cod_fee' => $codFee,
                    'total' => $finalTotal,
                    'payment_options' => $rzpEnabled ? ['UPI / Cards / NetBanking (Razorpay)', $codOptLabel] : [$codOptLabel, 'Test Checkout'],
                    'requires_confirmation' => true,
                ];
                $customCodMsg = trim((string)($settings['cod_fee_message'] ?? ''));
                $codNoteEn = $codFee > 0
                    ? ($customCodMsg !== '' ? "\n• Note: {$customCodMsg}" : "\n• Note: COD carries ₹" . number_format($codFee, 0) . " extra fee (Pay online/UPI to save ₹" . number_format($codFee, 0) . ").")
                    : '';
                $codNoteTa = $codFee > 0 ? "\n• குறிப்பு: Cash on Delivery-க்கு ₹" . number_format($codFee, 0) . " கூடுதல் கட்டணம் உண்டு (UPI மூலம் செலுத்தி ₹" . number_format($codFee, 0) . " சேமிக்கலாம்)." : '';
                $authReminderEn = !$authUser ? "\n• Note: Please Sign In or verify Email OTP at Checkout to complete your order & payment." : '';
                $authReminderTa = !$authUser ? "\n• குறிப்பு: ஆர்டர் & கட்டணம் செலுத்த முதலில் Sign In / Email OTP மூலம் உள்நுழையவும்." : '';
                $reply = $isTa
                    ? "உங்கள் ஆர்டர் சுருக்கம் இதோ{$couponMsg}:\n• பொருட்கள்: {$validatedCart['item_count']}\n• பொருள் மதிப்பு: ₹" . number_format($validatedCart['subtotal'], 0) . "\n• டெலிவரி கட்டணம்: " . ($validatedCart['shipping_estimate'] > 0 ? '₹' . number_format($validatedCart['shipping_estimate'], 0) : 'இலவசம் (FREE)') . "\n• **ஆன்லைன் மொத்தத் தொகை: ₹" . number_format($finalTotal, 0) . "**{$codNoteTa}{$authReminderTa}\n\nஆர்டர் செய்யவோ அல்லது பணம் செலுத்தவோ முன், கீழே உள்ள **Proceed to Checkout** பொத்தானை அழுத்தி உறுதிப்படுத்தவும்."
                    : "Here is your verified order summary{$couponMsg}:\n• Items: {$validatedCart['item_count']} · Subtotal: ₹" . number_format($validatedCart['subtotal'], 0) . "\n• Shipping: " . ($validatedCart['shipping_estimate'] > 0 ? '₹' . number_format($validatedCart['shipping_estimate'], 0) : 'FREE') . "\n• **Online Payable Total: ₹" . number_format($finalTotal, 0) . "**{$codNoteEn}{$authReminderEn}\n\nBefore placing the order or making payment, please confirm by clicking **Confirm & Go to Checkout** below.";
                $quickReplies = $isTa ? ['கார்ட் பார்', 'ரிட்டர்ன் பாலிசி'] : ['View Cart', 'Shipping & COD policy'];
                break;

            case 'track_order':
                $orderNum = $parsed['order_number'];
                if ($orderNum !== null) {
                    if ($authUser) {
                        $stmt = $pdo->prepare(
                            'SELECT id, order_number, user_id, customer_name, customer_email, customer_phone, city, state, pincode,
                                    subtotal, discount_amount, shipping_amount, total_amount,
                                    payment_method, payment_status, order_status, tracking_number, courier_name, created_at
                             FROM orders
                             WHERE order_number = ?
                             LIMIT 1'
                        );
                        $stmt->execute([$orderNum]);
                        $row = $stmt->fetch();
                        $isOwner = $row && (
                            ((int)($row['user_id'] ?? 0) === (int)$authUser['sub']) ||
                            strcasecmp((string)$row['customer_email'], (string)$authUser['email']) === 0 ||
                            ($authUser['role'] ?? '') === 'admin' ||
                            ($parsed['email'] && strcasecmp($row['customer_email'], $parsed['email']) === 0) ||
                            ($parsed['phone'] && $row['customer_phone'] === $parsed['phone'])
                        );
                    } elseif ($parsed['email'] || $parsed['phone']) {
                        $contact = $parsed['email'] ?: $parsed['phone'];
                        $stmt = $pdo->prepare(
                            'SELECT id, order_number, user_id, customer_name, customer_email, customer_phone, city, state, pincode,
                                    subtotal, discount_amount, shipping_amount, total_amount,
                                    payment_method, payment_status, order_status, tracking_number, courier_name, created_at
                             FROM orders
                             WHERE order_number = ? AND (LOWER(customer_email) = ? OR customer_phone = ?)
                             LIMIT 1'
                        );
                        $stmt->execute([$orderNum, strtolower($contact), $contact]);
                        $row = $stmt->fetch();
                        $isOwner = (bool)$row;
                    } else {
                        $reply = $isTa
                            ? "ஆர்டர் **{$orderNum}** நிலையைப் பாதுகாப்பாகப் பார்க்க, அந்த ஆர்டரில் பயன்படுத்திய **மின்னஞ்சல் (Email) அல்லது 10 இலக்க மொபைல் எண்ணையும்** இங்கே அனுப்பவும்."
                            : "To protect your privacy, please share the **email address or 10-digit phone number** used on order **{$orderNum}** so I can verify and show the live status.";
                        $quickReplies = ['Open Track Order Page'];
                        break;
                    }

                    if (!empty($row) && !empty($isOwner)) {
                        $itemsStmt = $pdo->prepare('SELECT product_name, color_name, size, quantity, line_total FROM order_items WHERE order_id = ?');
                        $itemsStmt->execute([$row['id']]);
                        $row['items'] = $itemsStmt->fetchAll();
                        unset($row['customer_email'], $row['customer_phone'], $row['user_id']);
                        $orderOut = $row;
                        $statusLabel = strtoupper($row['order_status']);
                        $reply = $isTa
                            ? "உங்கள் ஆர்டர் **{$row['order_number']}** தற்போது **{$statusLabel}** நிலையில் உள்ளது (மொத்தம்: ₹" . number_format((float)$row['total_amount'], 0) . ", கட்டணம்: {$row['payment_status']})." . (!empty($row['tracking_number']) ? " டிராக்கிங் எண்: {$row['tracking_number']} ({$row['courier_name']})." : '')
                            : "Your order **{$row['order_number']}** is currently **{$statusLabel}** (Total: ₹" . number_format((float)$row['total_amount'], 0) . ", Payment: {$row['payment_status']})." . (!empty($row['tracking_number']) ? " Tracking: {$row['tracking_number']} via {$row['courier_name']}." : '');
                    } else {
                        $reply = $isTa
                            ? "**{$orderNum}** என்ற ஆர்டர் எண்ணுடன் அந்த மின்னஞ்சல்/மொபைல் எண் பொருந்தவில்லை. சரியான விவரங்களைச் சரிபார்க்கவும்."
                            : "I couldn't find a verified match for **{$orderNum}** with that contact detail. Please double-check your Order Number and email/phone, or visit our Track Order page.";
                    }
                } elseif ($authUser) {
                    $stmt = $pdo->prepare(
                        'SELECT id, order_number, city, state, total_amount, payment_status, order_status, tracking_number, courier_name, created_at
                         FROM orders WHERE user_id = ? OR LOWER(customer_email) = ? ORDER BY id DESC LIMIT 1'
                    );
                    $stmt->execute([(int)$authUser['sub'], strtolower((string)$authUser['email'])]);
                    $latest = $stmt->fetch();
                    if ($latest) {
                        $itemsStmt = $pdo->prepare('SELECT product_name, color_name, size, quantity, line_total FROM order_items WHERE order_id = ?');
                        $itemsStmt->execute([$latest['id']]);
                        $latest['items'] = $itemsStmt->fetchAll();
                        $orderOut = $latest;
                        $reply = $isTa
                            ? "உங்கள் சமீபத்திய ஆர்டர் **{$latest['order_number']}** தற்போது **" . strtoupper($latest['order_status']) . "** நிலையில் உள்ளது (₹" . number_format((float)$latest['total_amount'], 0) . ")."
                            : "Your latest order **{$latest['order_number']}** is currently **" . strtoupper($latest['order_status']) . "** (₹" . number_format((float)$latest['total_amount'], 0) . ").";
                    } else {
                        $reply = $isTa
                            ? "உங்கள் கணக்கில் இதுவரை எந்த ஆர்டரும் இல்லை. புதிய ஆடைகளைப் பார்க்க விரும்புகிறீர்களா?"
                            : "You haven't placed any orders under your account yet. Would you like to browse our New Arrivals?";
                    }
                } else {
                    $reply = $isTa
                        ? "உங்கள் ஆர்டரைத் தேட, **ஆர்டர் எண் (எ.கா. MOWS-2026-XXXXXX)** மற்றும் **மின்னஞ்சல் அல்லது மொபைல் எண்ணை** இங்கே பதிவிடவும்."
                        : "Please enter your **Order Number (e.g. MOWS-2026-XXXXXX)** along with your **email address or phone number**, and I'll check the live order status for you.";
                    $quickReplies = $isTa ? ['டெலிவரி கொள்கை', 'ரிட்டர்ன் பாலிசி'] : ['Shipping policy', 'Returns & exchanges'];
                }
                break;

            case 'compare':
                $compareList = $parsed['matched_products'];
                if (count($compareList) < 2 && !empty($context['last_product_ids'])) {
                    foreach ($context['last_product_ids'] as $cid) {
                        if (isset($byId[(int)$cid]) && !in_array($byId[(int)$cid], $compareList, true)) {
                            $compareList[] = $byId[(int)$cid];
                        }
                        if (count($compareList) >= 3) break;
                    }
                }
                if (count($compareList) < 2) {
                    $compareList = array_slice($catalog, 0, 2);
                }
                $compareList = array_slice($compareList, 0, 3);
                $comparison = array_map(fn($p) => [
                    'id' => $p['id'],
                    'slug' => $p['slug'],
                    'name' => $p['name'],
                    'price' => $p['price'],
                    'compare_at_price' => $p['compare_at_price'],
                    'fabric' => self::cleanSpecText($p['fabric_composition'] ?? '', 'Cotton Blend'),
                    'gsm' => self::cleanSpecText($p['gsm'] ?? '', 'Standard'),
                    'fit' => self::cleanSpecText($p['fit_type'] ?? '', 'Regular / Relaxed'),
                    'colors_count' => count($p['colors'] ?? []),
                    'sizes' => implode(', ', $p['sizes'] ?? []),
                    'in_stock' => (int)$p['total_stock'] > 0,
                ], $compareList);
                $productsOut = array_map([self::class, 'formatProductCard'], $compareList);
                $nextContext['last_product_ids'] = array_column($productsOut, 'id');

                $cheapest = $compareList[0];
                foreach ($compareList as $c) {
                    if ($c['price'] < $cheapest['price']) $cheapest = $c;
                }
                $reply = $isTa
                    ? "இதோ இந்த ஆடைகளின் ஒப்பீடு:\n• குறைந்த விலை: **{$cheapest['name']}** (₹" . number_format($cheapest['price'], 0) . ").\nகீழே உள்ள ஒப்பீட்டு அட்டவணையில் துணி (Fabric), GSM மற்றும் அளவுகளைப் பார்க்கலாம்."
                    : "Here is a side-by-side comparison using our actual catalog specs! **{$cheapest['name']}** is the most budget-friendly option at ₹" . number_format($cheapest['price'], 0) . ". Compare fabric, GSM, fit, and available sizes below:";
                $quickReplies = $isTa ? ['எது பெஸ்ட்?', 'முதல் ஆடையை கார்ட்டில் சேர்'] : ['Which one is best?', 'Add the first one to cart'];
                break;

            case 'recommend_best':
                $pool = [];
                if (!empty($parsed['matched_products'])) {
                    $pool = $parsed['matched_products'];
                } elseif (!empty($context['last_product_ids'])) {
                    foreach ($context['last_product_ids'] as $cid) {
                        if (isset($byId[(int)$cid])) $pool[] = $byId[(int)$cid];
                    }
                }
                if (empty($pool)) {
                    $pool = self::filterCatalog($catalog, [
                        'category' => $parsed['category'],
                        'size' => $parsed['size'],
                        'max_price' => $parsed['max_price'],
                    ]);
                }
                if (empty($pool)) $pool = $catalog;

                // Score objectively by cotton composition, GSM weight, best seller flag, stock & price value
                usort($pool, function ($a, $b) {
                    $scoreFn = function ($p) {
                        $s = 0;
                        if (!empty($p['is_best_seller'])) $s += 25;
                        if (!empty($p['is_featured'])) $s += 15;
                        if (stripos($p['fabric_composition'] ?? '', '100% cotton') !== false) $s += 20;
                        $gsm = (int)preg_replace('/\D/', '', (string)($p['gsm'] ?? '0'));
                        if ($gsm >= 180) $s += 15;
                        if (($p['compare_at_price'] ?? 0) > $p['price']) $s += 10;
                        if (($p['total_stock'] ?? 0) > 5) $s += 5;
                        return $s;
                    };
                    return $scoreFn($b) <=> $scoreFn($a);
                });

                $best = $pool[0];
                $productsOut = [self::formatProductCard($best)];
                $nextContext['focused_product_id'] = $best['id'];
                $nextContext['last_product_ids'] = [$best['id']];

                $fabric = self::cleanSpecText($best['fabric_composition'] ?? '', 'soft breathable cotton');
                $gsmClean = self::cleanSpecText($best['gsm'] ?? '', '');
                $gsmInfo = $gsmClean !== '' ? " ({$gsmClean} GSM)" : '';
                $fitClean = self::cleanSpecText($best['fit_type'] ?? '', '');
                $fitInfo = $fitClean !== '' ? ", {$fitClean}" : '';

                $reply = $isTa
                    ? "எங்கள் பரிந்துரை **{$best['name']}** (₹" . number_format($best['price'], 0) . ")! இது **{$fabric}{$gsmInfo}**{$fitInfo} என்பதால் தினசரி அணிவதற்கு மிகவும் வசதியாகவும் நீடித்து உழைப்பதாகவும் இருக்கும்."
                    : "I recommend **{$best['name']}** at **₹" . number_format($best['price'], 0) . "** because it is crafted from **{$fabric}{$gsmInfo}**{$fitInfo}, making it breathable, durable, and super comfortable for everyday play!";
                $quickReplies = $isTa ? ['இதை கார்ட்டில் சேர்', 'விருப்பப் பட்டியலில் சேர்', 'இதற்கு மேட்சிங் பேண்ட் காட்டு'] : ['Add this to cart', 'Add to wishlist', 'Suggest a matching bottom'];
                break;

            case 'outfit_pairing':
                $anchor = self::resolveTargetProduct($parsed, $context, $catalog);
                if (!$anchor && !empty($catalog)) {
                    $anchor = $catalog[0];
                }
                if (!$anchor) {
                    $reply = $isTa ? "மன்னிக்கவும், தற்போது பொருத்தமான ஆடைகள் எதுவும் இல்லை." : "No active items found to build an outfit right now.";
                    break;
                }
                $anchorCat = strtolower($anchor['category'] ?? '');
                $isBottom = str_contains($anchorCat, 'cargo') || str_contains($anchorCat, 'jogger') || str_contains($anchorCat, 'short') || str_contains($anchorCat, 'pant');
                $partners = [];
                foreach ($catalog as $p) {
                    if ($p['id'] === $anchor['id'] || (int)$p['total_stock'] <= 0) continue;
                    $pCat = strtolower($p['category'] ?? '');
                    $pIsBottom = str_contains($pCat, 'cargo') || str_contains($pCat, 'jogger') || str_contains($pCat, 'short');
                    $pIsTop = str_contains($pCat, 't-shirt') || str_contains($pCat, 'hoodie') || str_contains($pCat, 'sweatshirt');
                    if (($isBottom && $pIsTop) || (!$isBottom && $pIsBottom)) {
                        // Respect requested size if set
                        if (!empty($parsed['size']) || !empty($nextContext['last_size'])) {
                            $wantSize = $parsed['size'] ?? $nextContext['last_size'];
                            if (!self::pickBestVariant($p, $wantSize, null)) continue;
                        }
                        $partners[] = $p;
                    }
                }
                $pair = array_slice($partners, 0, 2);
                $outfitItems = array_merge([$anchor], $pair);
                $productsOut = array_map([self::class, 'formatProductCard'], $outfitItems);
                $nextContext['last_product_ids'] = array_column($productsOut, 'id');
                $nextContext['focused_product_id'] = $anchor['id'];

                if (!empty($pair)) {
                    $partnerNames = implode(' & ', array_map(fn($x) => $x['name'] . ' (₹' . number_format($x['price'], 0) . ')', $pair));
                    $outfitPairing = [
                        'anchor' => self::formatProductCard($anchor),
                        'matches' => array_map([self::class, 'formatProductCard'], $pair),
                    ];
                    $reply = $isTa
                        ? "**{$anchor['name']}** (₹" . number_format($anchor['price'], 0) . ") உடன் மிக அழகாகப் பொருந்தும் ஆடைகள்: **{$partnerNames}**. இந்தக் காம்போ கொரியன் ஸ்ட்ரீட்வேர் லுக்கைத் தரும்!"
                        : "Great styling choice! Pair **{$anchor['name']}** (₹" . number_format($anchor['price'], 0) . ") with **{$partnerNames}** for a complete Korean-inspired street look:";
                } else {
                    $reply = $isTa
                        ? "**{$anchor['name']}** இதோ:"
                        : "Here is **{$anchor['name']}** from our active collection:";
                }
                $quickReplies = $isTa ? ['முதல் ஆடையை கார்ட்டில் சேர்', 'இரண்டாவதை கார்ட்டில் சேர்'] : ['Add the first one to cart', 'Add the second one to cart'];
                break;

            case 'product_details':
                $target = self::resolveTargetProduct($parsed, $context, $catalog);
                if ($target) {
                    $card = self::formatProductCard($target);
                    $productsOut = [$card];
                    $nextContext['last_product_ids'] = [$target['id']];
                    $nextContext['focused_product_id'] = $target['id'];
                    $colorList = implode(', ', array_map(fn($c) => $c['name'], $card['colors']));
                    $sizeList = implode(', ', $card['sizes']);
                    $reply = $isTa
                        ? "**{$target['name']}** — ₹" . number_format($target['price'], 0) .
                          ($card['discount_pct'] > 0 ? " ({$card['discount_pct']}% தள்ளுபடி, MRP ₹" . number_format($target['compare_at_price'], 0) . ")" : '') .
                          "\n• துணி: {$card['fabric_composition']}" . (!empty($card['gsm']) ? " ({$card['gsm']} GSM)" : '') .
                          "\n• நிறங்கள்: {$colorList}\n• அளவுகள்: {$sizeList}\n• மொத்த ஸ்டாக்: {$card['total_stock']}\n" . ($target['description'] ?: $card['short_description'])
                        : "**{$target['name']}** is **₹" . number_format($target['price'], 0) . "**" .
                          ($card['discount_pct'] > 0 ? " ({$card['discount_pct']}% OFF MRP ₹" . number_format($target['compare_at_price'], 0) . ")" : '') .
                          "\n• Fabric: {$card['fabric_composition']}" . (!empty($card['gsm']) ? " · {$card['gsm']} GSM" : '') .
                          "\n• Available Colours: {$colorList}\n• Available Sizes: {$sizeList} ({$card['total_stock']} units in stock)\n• " . ($target['description'] ?: $card['short_description']);
                    $quickReplies = $isTa ? ['இதை கார்ட்டில் சேர்', 'மேட்சிங் ஆடை காட்டு'] : ['Add this to cart', 'Suggest matching outfit', 'Add to wishlist'];
                } else {
                    $reply = $isTa ? "தயாரிப்பு விவரங்களைப் பார்க்க பெயரைக் குறிப்பிடவும்." : "Please tell me which product name you'd like details about.";
                }
                break;

            case 'policy':
                $thresh = (int)($settings['free_shipping_threshold'] ?? 999);
                $flat = (int)($settings['shipping_flat_rate'] ?? 79);
                $supEmail = $settings['support_email'] ?? 'mows22723@gmail.com';
                $supPhone = $settings['support_phone'] ?? '';

                if (str_contains($parsed['raw_lower'], 'size') || str_contains($parsed['raw_lower'], 'அளவு')) {
                    $reply = $isTa
                        ? "MOWS அளவு வழிகாட்டி (4–16 வயது):\n• 4-5Y (4–5 வயது)\n• 6-7Y (6–7 வயது)\n• 8-9Y (8–9 வயது)\n• 10-11Y (10–11 வயது)\n• 12-13Y (12–13 வயது)\n• 14-15Y (14–16 வயது; தளர்வான கொரியன் ஃபிட்)\nசரியான அளவு அட்டவணைக்கு /size-guide பக்கத்தைப் பார்க்கவும்."
                        : "MOWS Sizing spans ages 4–16 years (`4-5Y`, `6-7Y`, `8-9Y`, `10-11Y`, `12-13Y`, and relaxed-fit `14-15Y` up to age 16). Check garment chest & length inches on our **Size Guide** page for the best fit!";
                } elseif (str_contains($parsed['raw_lower'], 'return') || str_contains($parsed['raw_lower'], 'exchange') || str_contains($parsed['raw_lower'], 'refund') || str_contains($parsed['raw_lower'], 'ரிட்டர்ன்')) {
                    $reply = $isTa
                        ? "**ரிட்டர்ன் & எக்ஸ்சேஞ்ச் கொள்கை:** பயன்படுத்தாத, துவைக்காத ஆடைகளை அசல் டேக்குகளுடன் அளவு மாற்றம் அல்லது ரிட்டர்ன் செய்யலாம். உதவிக்கு {$supEmail}" . ($supPhone ? " / {$supPhone}" : '') . " ஐத் தொடர்பு கொள்ளவும்."
                        : "**Returns & Exchanges:** Unworn, unwashed garments with original tags & packaging intact are eligible for size exchange or return. Approved refunds are processed back to the original payment method within 5–7 business days. Need help? Contact **{$supEmail}**" . ($supPhone ? " or **{$supPhone}**" : '') . '.';
                } else {
                    $codFee = array_key_exists('cod_fee', $settings)
                        ? (trim((string)$settings['cod_fee']) === '' ? 0 : (int)$settings['cod_fee'])
                        : 100;
                    $codFeeText = $codFee > 0 ? "Cash on Delivery (+₹{$codFee} COD fee)" : 'Cash on Delivery (no extra COD fee)';
                    $rzpEnabled = !empty($config['razorpay']['enabled']) && !empty($config['razorpay']['key_id']);
                    $payText = $rzpEnabled
                        ? "Online UPI / Cards / Wallets / NetBanking (Zero extra fee) & {$codFeeText}"
                        : "{$codFeeText} & Prepaid UPI / Cards (activates with live gateway keys)";
                    $reply = $isTa
                        ? "**டெலிவரி & கட்டண விவரம்:**\n• ₹{$thresh} க்கு மேல் ஆர்டர் செய்தால் **இலவச டெலிவரி** (அதற்கு கீழ் ₹{$flat}).\n• 1–2 வேலை நாட்களில் அனுப்பப்பட்டு 3–7 நாட்களில் டெலிவரி ஆகும்.\n• கட்டண முறை: {$payText}.\n• தொடர்பு: {$supEmail}"
                        : "**Delivery & Payment Policy:**\n• Orders above **₹{$thresh}** qualify for **FREE shipping** (flat **₹{$flat}** below ₹{$thresh}).\n• Dispatched in 1–2 business days; delivered across India in 3–7 business days.\n• Payment options: {$payText}.\n• Support: {$supEmail}";
                }
                $quickReplies = $isTa ? ['அளவு வழிகாட்டி', 'ஆர்டர் நிலை', 'ஆடைகள் காட்டு'] : ['Show me T-shirts', 'Size Guide info', 'Track my order'];
                break;

            case 'search':
            default:
                $matches = self::filterCatalog($catalog, $parsed);
                if (!empty($matches)) {
                    $shown = array_slice($matches, 0, 5);
                    $productsOut = array_map([self::class, 'formatProductCard'], $shown);
                    $nextContext['last_product_ids'] = array_column($productsOut, 'id');
                    $nextContext['focused_product_id'] = $productsOut[0]['id'];

                    $descBits = [];
                    if ($parsed['category']) $descBits[] = strtoupper($parsed['category']);
                    if ($parsed['age']) $descBits[] = ($isTa ? "{$parsed['age']} வயது ({$parsed['size']})" : "{$parsed['age']}-year-old boys ({$parsed['size']})");
                    elseif ($parsed['size']) $descBits[] = "Size {$parsed['size']}";
                    if ($parsed['color']) $descBits[] = ucfirst($parsed['color']);
                    if ($parsed['max_price']) $descBits[] = ($isTa ? "₹" . number_format($parsed['max_price'], 0) . " க்குக் கீழ்" : "under ₹" . number_format($parsed['max_price'], 0));

                    $criteria = implode(' · ', $descBits);
                    $count = count($matches);
                    $reply = $isTa
                        ? "நிச்சயமாக! " . ($criteria ? "({$criteria}) " : '') . "இதற்காக **{$count} பொருத்தமான ஆடைகள்** கிடைத்துள்ளன:"
                        : "Sure! I found **{$count} matching item(s)**" . ($criteria ? " for **{$criteria}**" : '') . " in our live catalog:";

                    if ($parsed['age'] && $parsed['age'] >= 15) {
                        $reply .= $isTa
                            ? " (15–16 வயதுக்கு எங்கள் தளர்வான 14-15Y அளவு சரியாகப் பொருந்தும் — அளவு அட்டவணையைச் சரிபார்க்கவும்.)"
                            : " *(Note: for 15–16Y, our relaxed/oversized **14-15Y** cut fits comfortably — check the Size Guide for exact chest & length measurements.)*";
                    }

                    $quickReplies = $isTa
                        ? ['எது பெஸ்ட்?', 'இவற்றை ஒப்பிடு', '₹800 கீழ காட்டு', 'முதல் ஆடையை கார்ட்டில் சேர்']
                        : ['Which one is best?', 'Compare these', 'Show under ₹800', 'Add the first one to cart'];
                } else {
                    // Honest no-match handling (never invent fake products or prices!)
                    $catOnly = self::filterCatalog($catalog, [
                        'category' => $parsed['category'],
                        'size' => $parsed['size'],
                    ]);
                    if (empty($catOnly) && $parsed['category']) {
                        $catOnly = self::filterCatalog($catalog, ['category' => $parsed['category']]);
                    }
                    $fallbackPool = !empty($catOnly) ? $catOnly : $catalog;
                    usort($fallbackPool, fn($a, $b) => $a['price'] <=> $b['price']);
                    $closest = array_slice($fallbackPool, 0, 3);
                    $productsOut = array_map([self::class, 'formatProductCard'], $closest);
                    $nextContext['last_product_ids'] = array_column($productsOut, 'id');

                    $lowestPrice = !empty($fallbackPool) ? (int)$fallbackPool[0]['price'] : 0;
                    if ($parsed['max_price']) {
                        $reply = $isTa
                            ? "மன்னிக்கவும், ₹" . number_format($parsed['max_price'], 0) . " க்குக் கீழ் தற்போது பொருத்தமான ஆடைகள் இல்லை. எங்கள் குறைந்த விலை ஆடை **₹" . number_format($lowestPrice, 0) . "** முதல் தொடங்குகிறது — இதோ மிகக் குறைந்த விலைத் தேர்வுகள்:"
                            : "We don't currently have active items under **₹" . number_format($parsed['max_price'], 0) . "** matching that filter — our lowest priced active match starts at **₹" . number_format($lowestPrice, 0) . "**. Here are our closest affordable options:";
                    } else {
                        $reply = $isTa
                            ? "அந்தத் தேடலுக்கு நேரடி பொருத்தம் எதுவும் கிடைக்கவில்லை. அதற்குப் பதிலாக எங்கள் பிரபலமான சில தேர்வுகள் இதோ:"
                            : "I couldn't find an exact match for that filter in current stock, so here are our closest available MOWS styles:";
                    }
                    $quickReplies = $isTa ? ['அனைத்து டீ-ஷர்ட்ஸ்', 'எது பெஸ்ட்?', 'ஆடைகள் காட்டு'] : ['Show all T-shirts', 'Under ₹900', 'Best Sellers'];
                }
                break;
        }

        return [
            'reply' => $reply,
            'intent' => $parsed['intent'],
            'products' => $productsOut,
            'actions' => $actions,
            'comparison' => $comparison,
            'outfit_pairing' => $outfitPairing,
            'order' => $orderOut,
            'checkout_confirmation' => $checkoutConfirmation,
            'quick_replies' => $quickReplies,
            'context' => $nextContext,
        ];
    }

    private static function enhanceWithLlmIfConfigured(
        string $userMessage,
        string $lang,
        array $history,
        array $groundedResult,
        array $validatedCart,
        array $settings
    ): ?array {
        $provider = strtolower((string)Env::get('MOWS_AI_PROVIDER', 'auto'));
        $geminiKey = Env::get('GEMINI_API_KEY');
        $openaiKey = Env::get('OPENAI_API_KEY');
        $groqKey = Env::get('GROQ_API_KEY');
        $genericKey = Env::get('MOWS_AI_API_KEY');

        if ($provider === 'auto') {
            if ($geminiKey) $provider = 'gemini';
            elseif ($openaiKey || $genericKey) $provider = 'openai';
            elseif ($groqKey) $provider = 'groq';
            else return null;
        }

        $apiKey = match ($provider) {
            'gemini' => $geminiKey ?: $genericKey,
            'groq' => $groqKey ?: $genericKey,
            default => $openaiKey ?: $genericKey,
        };
        if (!$apiKey) {
            return null;
        }

        $groundedFacts = [
            'intent' => $groundedResult['intent'],
            'target_language' => $lang === 'ta' ? 'Tamil (தமிழ்)' : 'English',
            'verified_products' => array_map(fn($p) => [
                'id' => $p['id'],
                'name' => $p['name'],
                'category' => $p['category'],
                'price_inr' => $p['price'],
                'mrp_inr' => $p['compare_at_price'],
                'fabric' => $p['fabric_composition'],
                'gsm' => $p['gsm'],
                'fit' => $p['fit_type'],
                'sizes' => $p['sizes'],
                'in_stock' => $p['total_stock'],
            ], $groundedResult['products'] ?? []),
            'cart' => [
                'item_count' => $validatedCart['item_count'],
                'subtotal_inr' => $validatedCart['subtotal'],
                'free_shipping_threshold_inr' => $validatedCart['free_shipping_threshold'],
            ],
            'actions_performed' => array_map(fn($a) => $a['type'], $groundedResult['actions'] ?? []),
            'verified_order' => $groundedResult['order'] ?? null,
            'checkout_requires_confirmation' => !empty($groundedResult['checkout_confirmation']),
            'baseline_answer' => $groundedResult['reply'],
        ];

        $systemPrompt = "You are the friendly AI Shopping Assistant for MOWS Kids Clothing (Korean-inspired streetwear & everyday wear for boys aged 4 to 16 years).\n"
            . "CRITICAL RULES:\n"
            . "1. Respond strictly in " . ($lang === 'ta' ? 'natural, helpful Tamil (தமிழ்)' : 'clear, friendly English') . ".\n"
            . "2. ONLY state product names, prices (₹), fabrics, sizes, stock, actions, and order details present in GROUNDED_FACTS JSON. NEVER invent products, prices, discounts, or order statuses.\n"
            . "3. If baseline_answer says no products matched under a budget (e.g. under ₹500), keep that exact honest constraint and explain why.\n"
            . "4. Before checkout/payment, always ask confirmation clearly.\n"
            . "5. Return valid JSON ONLY: {\"reply\": string, \"quick_replies\": string[]} (up to 4 short quick replies in the same language).\n\n"
            . "GROUNDED_FACTS:\n" . json_encode($groundedFacts, JSON_UNESCAPED_UNICODE);

        $recentHistory = [];
        foreach (array_slice($history, -6) as $turn) {
            if (!empty($turn['text']) && in_array($turn['role'] ?? '', ['user', 'assistant'], true)) {
                $recentHistory[] = ['role' => $turn['role'], 'content' => (string)$turn['text']];
            }
        }

        if ($provider === 'gemini') {
            $model = Env::get('MOWS_AI_MODEL', 'gemini-flash-lite-latest') ?: 'gemini-flash-lite-latest';
            $contents = [];
            foreach ($recentHistory as $h) {
                $contents[] = [
                    'role' => $h['role'] === 'assistant' ? 'model' : 'user',
                    'parts' => [['text' => $h['content']]],
                ];
            }
            $contents[] = ['role' => 'user', 'parts' => [['text' => $userMessage]]];

            $payload = [
                'systemInstruction' => ['parts' => [['text' => $systemPrompt]]],
                'contents' => $contents,
                'generationConfig' => [
                    'temperature' => 0.4,
                    'maxOutputTokens' => 900,
                    'responseMimeType' => 'application/json',
                ],
            ];
            $modelsToTry = array_values(array_unique([$model, 'gemini-flash-lite-latest', 'gemini-flash-latest']));
            foreach ($modelsToTry as $tryModel) {
                $url = 'https://generativelanguage.googleapis.com/v1beta/models/' . urlencode($tryModel) . ':generateContent?key=' . urlencode($apiKey);
                $resp = self::postJsonCurl($url, $payload, ['Content-Type: application/json']);
                $text = $resp['candidates'][0]['content']['parts'][0]['text'] ?? null;
                if ($text) {
                    $decoded = json_decode($text, true);
                    if (is_array($decoded)) {
                        return $decoded;
                    }
                }
            }
            return null;
        }

        // OpenAI / Groq / Custom OpenAI-compatible
        $baseUrl = rtrim((string)Env::get(
            'MOWS_AI_BASE_URL',
            $provider === 'groq' ? 'https://api.groq.com/openai/v1' : 'https://api.openai.com/v1'
        ), '/');
        $model = Env::get(
            'MOWS_AI_MODEL',
            $provider === 'groq' ? 'llama-3.3-70b-versatile' : 'gpt-4o-mini'
        );

        $messages = [['role' => 'system', 'content' => $systemPrompt]];
        foreach ($recentHistory as $h) {
            $messages[] = $h;
        }
        $messages[] = ['role' => 'user', 'content' => $userMessage];

        $payload = [
            'model' => $model,
            'messages' => $messages,
            'temperature' => 0.4,
            'max_tokens' => 450,
            'response_format' => ['type' => 'json_object'],
        ];
        $resp = self::postJsonCurl(
            $baseUrl . '/chat/completions',
            $payload,
            ['Content-Type: application/json', 'Authorization: Bearer ' . $apiKey]
        );
        $text = $resp['choices'][0]['message']['content'] ?? null;
        return $text ? json_decode($text, true) : null;
    }

    private static function postJsonCurl(string $url, array $payload, array $headers): ?array
    {
        if (!function_exists('curl_init')) {
            return null;
        }
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST => true,
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_POSTFIELDS => json_encode($payload),
            CURLOPT_TIMEOUT => 12,
            CURLOPT_CONNECTTIMEOUT => 5,
        ]);
        $raw = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if (!$raw || $code < 200 || $code >= 300) {
            return null;
        }
        $decoded = json_decode((string)$raw, true);
        return is_array($decoded) ? $decoded : null;
    }
}
