<?php
/**
 * Public product catalog, filtering, sorting, and product detail endpoints.
 */
class ProductController
{
    public static function hydrateProducts(PDO $pdo, array $products): array
    {
        if (empty($products)) {
            return [];
        }

        $ids = array_column($products, 'id');
        $placeholders = implode(',', array_fill(0, count($ids), '?'));

        $imgStmt = $pdo->prepare(
            "SELECT product_id, image_url, view_type, alt_text
             FROM product_images
             WHERE product_id IN ($placeholders)
             ORDER BY sort_order ASC, id ASC"
        );
        $imgStmt->execute($ids);
        $imagesByProduct = [];
        foreach ($imgStmt->fetchAll() as $img) {
            $imagesByProduct[(int)$img['product_id']][] = $img;
        }

        $varStmt = $pdo->prepare(
            "SELECT id, product_id, sku, color_name, color_hex, size, stock_qty, price_override
             FROM product_variants
             WHERE product_id IN ($placeholders)
             ORDER BY id ASC"
        );
        $varStmt->execute($ids);
        $variantsByProduct = [];
        foreach ($varStmt->fetchAll() as $var) {
            $variantsByProduct[(int)$var['product_id']][] = $var;
        }

        foreach ($products as &$product) {
            $pid = (int)$product['id'];
            $imgs = $imagesByProduct[$pid] ?? [];
            $vars = $variantsByProduct[$pid] ?? [];

            $product['id'] = $pid;
            $product['price'] = (float)$product['price'];
            $product['compare_at_price'] = $product['compare_at_price'] !== null ? (float)$product['compare_at_price'] : null;
            $product['primary_image'] = $imgs[0]['image_url'] ?? '/assets/products/placeholder.png';
            $product['images'] = $imgs;

            $colors = [];
            $sizes = [];
            $totalStock = 0;
            $defaultVariant = null;
            foreach ($vars as $v) {
                $colors[$v['color_name']] = [
                    'name' => $v['color_name'],
                    'hex' => $v['color_hex'],
                ];
                if (!in_array($v['size'], $sizes, true)) {
                    $sizes[] = $v['size'];
                }
                $qty = max(0, (int)$v['stock_qty']);
                $totalStock += $qty;
                if ($defaultVariant === null || ($defaultVariant['stock_qty'] <= 0 && $qty > 0)) {
                    $defaultVariant = [
                        'id' => (int)$v['id'],
                        'sku' => $v['sku'],
                        'color_name' => $v['color_name'],
                        'color_hex' => $v['color_hex'],
                        'size' => $v['size'],
                        'stock_qty' => $qty,
                        'price' => $v['price_override'] !== null ? (float)$v['price_override'] : $product['price'],
                    ];
                }
            }
            $product['colors'] = array_values($colors);
            $product['sizes'] = $sizes;
            $product['total_stock'] = $totalStock;
            $product['default_variant'] = $defaultVariant;
        }

        return $products;
    }

    public static function fetchProductSummaries(
        PDO $pdo,
        string $whereSql,
        array $params,
        string $orderSql,
        int $limit = 20,
        int $offset = 0
    ): array {
        $sql = "SELECT p.*, c.name AS collection_name, c.slug AS collection_slug
                FROM products p
                LEFT JOIN collections c ON c.id = p.collection_id
                WHERE $whereSql
                ORDER BY $orderSql
                LIMIT $limit OFFSET $offset";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        return self::hydrateProducts($pdo, $stmt->fetchAll());
    }

    public static function list(PDO $pdo): void
    {
        $where = ['p.status = "active"'];
        $params = [];

        if (!empty($_GET['collection'])) {
            $where[] = 'c.slug = ?';
            $params[] = Validator::cleanString($_GET['collection'], 100);
        }
        if (!empty($_GET['category'])) {
            $cat = Validator::cleanString($_GET['category'], 100);
            $catLower = strtolower($cat);
            if ($catLower === 't-shirts' || $catLower === 'tshirts') {
                $where[] = '(p.category LIKE "%T-Shirt%" OR p.category = ?)';
                $params[] = $cat;
            } elseif ($catLower === 'bottoms') {
                $where[] = 'p.category IN ("Cargo Pants", "Joggers", "Shorts", ?)';
                $params[] = $cat;
            } elseif (str_contains($catLower, 'hoodie')) {
                $where[] = '(p.category LIKE "%Hoodie%" OR p.category LIKE "%Sweatshirt%" OR LOWER(p.category) = LOWER(?))';
                $params[] = $cat;
            } else {
                $where[] = 'LOWER(p.category) = LOWER(?)';
                $params[] = $cat;
            }
        }
        if (!empty($_GET['offer_ids'])) {
            $rawIds = array_values(array_filter(array_map('intval', explode(',', (string)$_GET['offer_ids'])), fn($v) => $v > 0));
            if (!empty($rawIds)) {
                $placeholders = implode(',', array_fill(0, count($rawIds), '?'));
                $where[] = "p.id IN ($placeholders)";
                array_push($params, ...$rawIds);
            } else {
                $where[] = '1 = 0';
            }
        }
        if (!empty($_GET['on_sale']) && $_GET['on_sale'] === '1') {
            $where[] = 'p.compare_at_price IS NOT NULL AND p.compare_at_price > p.price';
        }
        if (!empty($_GET['sub'])) {
            $sub = Validator::cleanString($_GET['sub'], 100);
            $subTerm = '%' . $sub . '%';
            $where[] = '(p.category LIKE ? OR p.fit_type LIKE ? OR p.name LIKE ? OR p.short_description LIKE ?)';
            array_push($params, $subTerm, $subTerm, $subTerm, $subTerm);
        }
        if (!empty($_GET['fit_type'])) {
            $where[] = 'p.fit_type = ?';
            $params[] = Validator::cleanString($_GET['fit_type'], 80);
        }
        if (!empty($_GET['sleeve_type'])) {
            $where[] = 'p.sleeve_type = ?';
            $params[] = Validator::cleanString($_GET['sleeve_type'], 80);
        }
        if (!empty($_GET['neck_style'])) {
            $where[] = 'p.neck_style = ?';
            $params[] = Validator::cleanString($_GET['neck_style'], 80);
        }
        if (!empty($_GET['new_arrivals']) && $_GET['new_arrivals'] === '1') {
            $where[] = 'p.is_new_arrival = 1';
        }
        if (!empty($_GET['best_sellers']) && $_GET['best_sellers'] === '1') {
            $where[] = '(p.is_best_seller = 1 OR p.is_featured = 1)';
        }
        if (!empty($_GET['min_price']) && is_numeric($_GET['min_price'])) {
            $where[] = 'p.price >= ?';
            $params[] = (float)$_GET['min_price'];
        }
        if (!empty($_GET['max_price']) && is_numeric($_GET['max_price'])) {
            $where[] = 'p.price <= ?';
            $params[] = (float)$_GET['max_price'];
        }
        if (!empty($_GET['search'])) {
            $term = '%' . Validator::cleanString($_GET['search'], 120) . '%';
            $where[] = '(p.name LIKE ? OR p.short_description LIKE ? OR p.category LIKE ? OR p.sku LIKE ?)';
            array_push($params, $term, $term, $term, $term);
        }
        if (!empty($_GET['size'])) {
            $where[] = 'EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND pv.size = ? AND pv.stock_qty > 0)';
            $params[] = Validator::cleanString($_GET['size'], 30);
        }
        if (!empty($_GET['color'])) {
            $where[] = 'EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND pv.color_name = ? AND pv.stock_qty > 0)';
            $params[] = Validator::cleanString($_GET['color'], 60);
        }

        $sortMap = [
            'newest' => 'p.is_new_arrival DESC, p.created_at DESC, p.id DESC',
            'price_asc' => 'p.price ASC, p.id DESC',
            'price_desc' => 'p.price DESC, p.id DESC',
            'popular' => 'p.is_best_seller DESC, p.is_featured DESC, p.id ASC',
        ];
        $sortKey = $_GET['sort'] ?? 'newest';
        $orderSql = $sortMap[$sortKey] ?? $sortMap['newest'];

        $page = max(1, (int)($_GET['page'] ?? 1));
        $limit = min(48, max(1, (int)($_GET['limit'] ?? 24)));
        $offset = ($page - 1) * $limit;

        $whereSql = implode(' AND ', $where);
        $countStmt = $pdo->prepare(
            "SELECT COUNT(*) FROM products p LEFT JOIN collections c ON c.id = p.collection_id WHERE $whereSql"
        );
        $countStmt->execute($params);
        $total = (int)$countStmt->fetchColumn();

        $items = self::fetchProductSummaries($pdo, $whereSql, $params, $orderSql, $limit, $offset);

        // Fetch available filter facets from active catalog
        $categories = $pdo->query(
            'SELECT DISTINCT category FROM products WHERE status = "active" ORDER BY category ASC'
        )->fetchAll(PDO::FETCH_COLUMN);
        $sizes = $pdo->query(
            'SELECT DISTINCT size FROM product_variants ORDER BY FIELD(size, "4-5Y","6-7Y","8-9Y","10-11Y","12-13Y","14-15Y"), size'
        )->fetchAll(PDO::FETCH_COLUMN);
        $colors = $pdo->query(
            'SELECT DISTINCT color_name AS name, color_hex AS hex FROM product_variants ORDER BY color_name ASC'
        )->fetchAll();
        $fitTypes = $pdo->query(
            'SELECT DISTINCT fit_type FROM products WHERE status = "active" AND fit_type IS NOT NULL AND fit_type != "" ORDER BY fit_type ASC'
        )->fetchAll(PDO::FETCH_COLUMN);
        $sleeveTypes = $pdo->query(
            'SELECT DISTINCT sleeve_type FROM products WHERE status = "active" AND sleeve_type IS NOT NULL AND sleeve_type != "" ORDER BY sleeve_type ASC'
        )->fetchAll(PDO::FETCH_COLUMN);
        $neckStyles = $pdo->query(
            'SELECT DISTINCT neck_style FROM products WHERE status = "active" AND neck_style IS NOT NULL AND neck_style != "" ORDER BY neck_style ASC'
        )->fetchAll(PDO::FETCH_COLUMN);

        Response::success([
            'items' => $items,
            'pagination' => [
                'page' => $page,
                'limit' => $limit,
                'total' => $total,
                'total_pages' => (int)ceil($total / $limit),
            ],
            'facets' => [
                'categories' => $categories,
                'sizes' => $sizes,
                'colors' => $colors,
                'fit_types' => $fitTypes,
                'sleeve_types' => $sleeveTypes,
                'neck_styles' => $neckStyles,
            ],
        ]);
    }

    public static function detail(PDO $pdo, string $slug): void
    {
        $stmt = $pdo->prepare(
            'SELECT p.*, c.name AS collection_name, c.slug AS collection_slug
             FROM products p
             LEFT JOIN collections c ON c.id = p.collection_id
             WHERE p.slug = ? AND p.status = "active"
             LIMIT 1'
        );
        $stmt->execute([Validator::cleanString($slug, 160)]);
        $product = $stmt->fetch();

        if (!$product) {
            Response::error('Product not found.', 404);
        }

        $hydrated = self::hydrateProducts($pdo, [$product])[0];

        $varStmt = $pdo->prepare('SELECT * FROM product_variants WHERE product_id = ? ORDER BY id ASC');
        $varStmt->execute([$hydrated['id']]);
        $hydrated['variants'] = array_map(function ($v) {
            $v['id'] = (int)$v['id'];
            $v['product_id'] = (int)$v['product_id'];
            $v['stock_qty'] = (int)$v['stock_qty'];
            $v['price_override'] = $v['price_override'] !== null ? (float)$v['price_override'] : null;
            return $v;
        }, $varStmt->fetchAll());

        $related = self::fetchProductSummaries(
            $pdo,
            'p.status = "active" AND p.id != ? AND (p.collection_id = ? OR p.category = ?)',
            [$hydrated['id'], $product['collection_id'] ?? 0, $product['category']],
            'p.collection_id = ' . (int)($product['collection_id'] ?? 0) . ' DESC, p.id DESC',
            4
        );

        // Build complementary "Customers Who Purchased This Also Liked" suggestions
        // (preferring co-purchased products + different categories & avoiding duplicates with $related)
        $excludeForAlso = array_merge([$hydrated['id']], array_map(fn($r) => (int)$r['id'], $related));
        $excludeSql = implode(',', array_map('intval', $excludeForAlso));

        $alsoLiked = self::fetchProductSummaries(
            $pdo,
            "p.status = 'active' AND p.id NOT IN ($excludeSql)",
            [$product['category']],
            '(p.category != ?) DESC, p.is_best_seller DESC, p.is_featured DESC, p.id DESC',
            5
        );

        Response::success([
            'product' => $hydrated,
            'related' => $related,
            'also_liked' => $alsoLiked,
        ]);
    }
}
