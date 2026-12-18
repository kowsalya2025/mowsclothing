<?php
/**
 * Public storefront homepage, collections, and editable settings endpoints.
 */
class StorefrontController
{
    private static function matchCategoryProduct(string $catName, string $catLink, string $prodCategory, ?int $prodCollectionId, array $collectionSlugToId): bool
    {
        $catL = strtolower(trim($catName));
        $prodCatL = strtolower(trim($prodCategory));

        if ($catLink !== '') {
            if (preg_match('/[?&]category=([^&]+)/i', $catLink, $m)) {
                $catL = strtolower(urldecode($m[1]));
            } elseif (preg_match('#/collections/([a-z0-9-]+)#i', $catLink, $m)) {
                $slug = strtolower($m[1]);
                if (isset($collectionSlugToId[$slug]) && (int)$prodCollectionId === (int)$collectionSlugToId[$slug]) {
                    return true;
                }
            }
        }

        if ($catL === '' || $prodCatL === '') {
            return false;
        }
        if ($catL === 't-shirts' || $catL === 'tshirts') {
            return str_contains($prodCatL, 't-shirt') || $prodCatL === $catL;
        }
        if ($catL === 'bottoms') {
            return in_array($prodCatL, ['cargo pants', 'joggers', 'shorts', 'relaxed pants'], true) || str_contains($prodCatL, 'bottom');
        }
        if (str_contains($catL, 'co-ord') || str_contains($catL, 'coord')) {
            return str_contains($prodCatL, 'co-ord') || str_contains($prodCatL, 'coord') || str_contains($prodCatL, 'set');
        }
        if (str_contains($catL, 'hoodie') || str_contains($catL, 'sweatshirt')) {
            return str_contains($prodCatL, 'hoodie') || str_contains($prodCatL, 'sweatshirt');
        }
        return $prodCatL === $catL || str_contains($prodCatL, $catL);
    }

    private static function attachProductPreviewImages(PDO $pdo, array &$collections, array &$categories): void
    {
        $stmt = $pdo->query(
            'SELECT p.id, p.collection_id, p.category,
                    (SELECT pi.image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.sort_order ASC, pi.id ASC LIMIT 1) AS primary_image,
                    COALESCE((SELECT SUM(pv.stock_qty) FROM product_variants pv WHERE pv.product_id = p.id), 0) AS total_stock
             FROM products p
             WHERE p.status = "active"
             ORDER BY p.is_new_arrival DESC, p.is_best_seller DESC, p.id DESC'
        );
        $availableProducts = array_values(array_filter(
            $stmt->fetchAll(),
            fn($row) => !empty($row['primary_image']) && (int)$row['total_stock'] > 0
        ));

        $collectionSlugToId = [];
        foreach ($collections as $c) {
            if (!empty($c['slug']) && !empty($c['id'])) {
                $collectionSlugToId[strtolower((string)$c['slug'])] = (int)$c['id'];
            }
        }

        foreach ($collections as &$col) {
            $colId = (int)($col['id'] ?? 0);
            $imgs = [];
            foreach ($availableProducts as $prod) {
                if ((int)$prod['collection_id'] === $colId && !in_array($prod['primary_image'], $imgs, true)) {
                    $imgs[] = $prod['primary_image'];
                }
            }
            $col['preview_images'] = array_slice($imgs, 0, 8);
        }
        unset($col);

        foreach ($categories as &$cat) {
            $imgs = [];
            foreach ($availableProducts as $prod) {
                if (
                    self::matchCategoryProduct(
                        (string)($cat['name'] ?? ''),
                        (string)($cat['link_url'] ?? ''),
                        (string)($prod['category'] ?? ''),
                        $prod['collection_id'] !== null ? (int)$prod['collection_id'] : null,
                        $collectionSlugToId
                    ) &&
                    !in_array($prod['primary_image'], $imgs, true)
                ) {
                    $imgs[] = $prod['primary_image'];
                }
            }
            $cat['preview_images'] = array_slice($imgs, 0, 8);
        }
        unset($cat);
    }

    public static function getSettingsMap(PDO $pdo): array
    {
        $stmt = $pdo->query('SELECT setting_key, setting_value FROM site_settings');
        $settings = [];
        foreach ($stmt->fetchAll() as $row) {
            $settings[$row['setting_key']] = $row['setting_value'];
        }
        return $settings;
    }

    public static function getHome(PDO $pdo, array $config = []): void
    {
        $settings = self::getSettingsMap($pdo);

        $collectionsStmt = $pdo->query(
            'SELECT c.*, COUNT(p.id) AS product_count
             FROM collections c
             LEFT JOIN products p ON p.collection_id = c.id AND p.status = "active"
             WHERE c.is_active = 1
             GROUP BY c.id
             ORDER BY c.sort_order ASC, c.id ASC'
        );
        $collections = $collectionsStmt->fetchAll();

        $categoriesStmt = $pdo->query(
            'SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, id ASC'
        );
        $categories = $categoriesStmt->fetchAll();

        self::attachProductPreviewImages($pdo, $collections, $categories);

        $newArrivals = ProductController::fetchProductSummaries(
            $pdo,
            'p.status = "active" AND p.is_new_arrival = 1',
            [],
            'p.created_at DESC, p.id DESC',
            8
        );

        $featured = ProductController::fetchProductSummaries(
            $pdo,
            'p.status = "active" AND (p.is_featured = 1 OR p.is_best_seller = 1)',
            [],
            'p.is_best_seller DESC, p.id ASC',
            8
        );

        // Fetch distinct recently purchased products from recent non-cancelled orders,
        // filling any remaining slots cleanly with popular / best-seller items.
        $recentOrderStmt = $pdo->query(
            'SELECT oi.product_id, MAX(o.id) AS latest_order_id
             FROM order_items oi
             INNER JOIN orders o ON o.id = oi.order_id
             INNER JOIN products p ON p.id = oi.product_id AND p.status = "active"
             WHERE o.order_status != "cancelled" AND oi.product_id IS NOT NULL
             GROUP BY oi.product_id
             ORDER BY latest_order_id DESC
             LIMIT 5'
        );
        $recentIds = array_map('intval', $recentOrderStmt->fetchAll(PDO::FETCH_COLUMN));
        $hasRecentOrders = count($recentIds) > 0;

        $recentlyPurchased = [];
        if ($hasRecentOrders) {
            $ph = implode(',', array_fill(0, count($recentIds), '?'));
            $recentlyPurchased = ProductController::fetchProductSummaries(
                $pdo,
                "p.status = 'active' AND p.id IN ($ph)",
                $recentIds,
                'FIELD(p.id, ' . implode(',', $recentIds) . ')',
                5
            );
        }

        if (count($recentlyPurchased) < 5) {
            $excludeIds = array_map(fn($p) => (int)$p['id'], $recentlyPurchased);
            $excludeSql = $excludeIds ? (' AND p.id NOT IN (' . implode(',', $excludeIds) . ')') : '';
            $fill = ProductController::fetchProductSummaries(
                $pdo,
                "p.status = 'active' $excludeSql",
                [],
                'p.is_best_seller DESC, p.is_featured DESC, p.id ASC',
                5 - count($recentlyPurchased)
            );
            $recentlyPurchased = array_merge($recentlyPurchased, $fill);
        }

        $couponsStmt = $pdo->query(
            'SELECT code, discount_type, discount_value, min_order_amount
             FROM coupons
             WHERE is_active = 1 AND (expires_at IS NULL OR expires_at > NOW())
             ORDER BY min_order_amount ASC, id ASC
             LIMIT 10'
        );
        $activeCoupons = $couponsStmt->fetchAll();

        $rzpEnabled = !empty($config['razorpay']['enabled']) && !empty($config['razorpay']['key_id']);

        $codFee = array_key_exists('cod_fee', $settings)
            ? (trim((string)$settings['cod_fee']) === '' ? 0.0 : max(0.0, (float)$settings['cod_fee']))
            : 100.0;

        Response::success([
            'settings' => $settings,
            'collections' => $collections,
            'categories' => $categories,
            'new_arrivals' => $newArrivals,
            'featured_styles' => $featured,
            'recently_purchased' => $recentlyPurchased,
            'has_recent_orders' => $hasRecentOrders,
            'active_coupons' => $activeCoupons,
            'payment_config' => [
                'razorpay_enabled' => $rzpEnabled,
                'cod_fee' => $codFee,
                'cod_fee_message' => trim((string)($settings['cod_fee_message'] ?? '')),
                'upi_discount' => (float)($settings['upi_discount'] ?? 0),
                'is_local' => ($config['app']['env'] ?? 'production') === 'local',
            ],
        ]);
    }

    public static function getCategories(PDO $pdo): void
    {
        $stmt = $pdo->query('SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, id ASC');
        $categories = $stmt->fetchAll();
        $cols = $pdo->query('SELECT id, slug FROM collections WHERE is_active = 1')->fetchAll();
        self::attachProductPreviewImages($pdo, $cols, $categories);
        Response::success($categories);
    }

    public static function getCollections(PDO $pdo): void
    {
        $stmt = $pdo->query(
            'SELECT c.*, COUNT(p.id) AS product_count
             FROM collections c
             LEFT JOIN products p ON p.collection_id = c.id AND p.status = "active"
             WHERE c.is_active = 1
             GROUP BY c.id
             ORDER BY c.sort_order ASC, c.id ASC'
        );
        $collections = $stmt->fetchAll();
        $cats = [];
        self::attachProductPreviewImages($pdo, $collections, $cats);
        Response::success($collections);
    }
}
