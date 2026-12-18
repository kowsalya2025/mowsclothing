<?php
/**
 * Admin Dashboard API: Products, Variants, Collections, Orders, Settings, Coupons, Engagement.
 */
class AdminController
{
    public static function dashboard(PDO $pdo, array $config): void
    {
        Auth::requireAdmin($config);

        $stats = [
            'active_products' => (int)$pdo->query('SELECT COUNT(*) FROM products WHERE status = "active"')->fetchColumn(),
            'draft_products' => (int)$pdo->query('SELECT COUNT(*) FROM products WHERE status = "draft"')->fetchColumn(),
            'total_orders' => (int)$pdo->query('SELECT COUNT(*) FROM orders')->fetchColumn(),
            'pending_orders' => (int)$pdo->query('SELECT COUNT(*) FROM orders WHERE order_status IN ("placed", "confirmed", "packed", "shipped")')->fetchColumn(),
            'delivered_orders' => (int)$pdo->query('SELECT COUNT(*) FROM orders WHERE order_status = "delivered"')->fetchColumn(),
            'cancelled_orders' => (int)$pdo->query('SELECT COUNT(*) FROM orders WHERE order_status = "cancelled"')->fetchColumn(),
            'total_revenue' => (float)$pdo->query('SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE order_status != "cancelled"')->fetchColumn(),
            'subscribers' => (int)$pdo->query('SELECT COUNT(*) FROM newsletter_subscribers')->fetchColumn(),
            'unread_messages' => (int)$pdo->query('SELECT COUNT(*) FROM contact_messages WHERE status = "new"')->fetchColumn(),
            'customers' => (int)$pdo->query('SELECT COUNT(*) FROM users WHERE role = "customer"')->fetchColumn(),
        ];

        $categoryBreakdown = $pdo->query(
            'SELECT category, COUNT(*) AS product_count FROM products WHERE status = "active" GROUP BY category ORDER BY product_count DESC'
        )->fetchAll();

        $lowStock = $pdo->query(
            'SELECT pv.id, pv.sku, pv.color_name, pv.size, pv.stock_qty, p.name AS product_name
             FROM product_variants pv
             INNER JOIN products p ON p.id = pv.product_id
             WHERE pv.stock_qty <= 5
             ORDER BY pv.stock_qty ASC
             LIMIT 10'
        )->fetchAll();

        $recentOrders = $pdo->query(
            'SELECT id, order_number, customer_name, total_amount, payment_status, order_status, created_at
             FROM orders ORDER BY id DESC LIMIT 8'
        )->fetchAll();

        Response::success([
            'stats' => $stats,
            'low_stock' => $lowStock,
            'recent_orders' => $recentOrders,
            'category_breakdown' => $categoryBreakdown,
        ]);
    }

    public static function listProducts(PDO $pdo, array $config): void
    {
        Auth::requireAdmin($config);

        $stmt = $pdo->query(
            'SELECT p.*, c.name AS collection_name
             FROM products p
             LEFT JOIN collections c ON c.id = p.collection_id
             ORDER BY p.id DESC'
        );
        $products = ProductController::hydrateProducts($pdo, $stmt->fetchAll());

        foreach ($products as &$p) {
            $vStmt = $pdo->prepare('SELECT * FROM product_variants WHERE product_id = ? ORDER BY id ASC');
            $vStmt->execute([$p['id']]);
            $p['variants'] = $vStmt->fetchAll();
        }

        Response::success($products);
    }

    public static function saveProduct(PDO $pdo, array $config, ?int $productId = null): void
    {
        Auth::requireAdmin($config);
        $data = Validator::jsonInput();
        Validator::requireFields($data, ['name', 'sku', 'category', 'price']);

        $name = Validator::cleanString($data['name'], 200);
        $sku = strtoupper(Validator::cleanString($data['sku'], 64));
        $slug = Validator::slugify($data['slug'] ?? $name);
        $collectionId = !empty($data['collection_id']) ? (int)$data['collection_id'] : null;

        $pdo->beginTransaction();
        try {
            if ($productId === null) {
                $stmt = $pdo->prepare(
                    'INSERT INTO products (
                        sku, slug, name, collection_id, category, short_description, description,
                        price, compare_at_price, fabric_composition, gsm, fit_type, neck_style,
                        sleeve_type, print_technique, care_instructions, weight_grams, age_range,
                        is_new_arrival, is_featured, is_best_seller, status
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                );
                $stmt->execute([
                    $sku,
                    $slug,
                    $name,
                    $collectionId,
                    Validator::cleanString($data['category'], 80),
                    Validator::cleanString($data['short_description'] ?? '', 300),
                    trim((string)($data['description'] ?? $name)),
                    (float)$data['price'],
                    isset($data['compare_at_price']) && $data['compare_at_price'] !== '' ? (float)$data['compare_at_price'] : null,
                    Validator::cleanString($data['fabric_composition'] ?? 'To be confirmed', 180),
                    Validator::cleanString($data['gsm'] ?? '', 60) ?: null,
                    Validator::cleanString($data['fit_type'] ?? '', 80) ?: null,
                    Validator::cleanString($data['neck_style'] ?? '', 80) ?: null,
                    Validator::cleanString($data['sleeve_type'] ?? '', 80) ?: null,
                    Validator::cleanString($data['print_technique'] ?? '', 100) ?: null,
                    trim((string)($data['care_instructions'] ?? '')) ?: null,
                    max(50, (int)($data['weight_grams'] ?? 250)),
                    Validator::cleanString($data['age_range'] ?? '4–15 years', 60),
                    !empty($data['is_new_arrival']) ? 1 : 0,
                    !empty($data['is_featured']) ? 1 : 0,
                    !empty($data['is_best_seller']) ? 1 : 0,
                    in_array($data['status'] ?? 'active', ['active', 'draft'], true) ? $data['status'] : 'active',
                ]);
                $productId = (int)$pdo->lastInsertId();
            } else {
                $stmt = $pdo->prepare(
                    'UPDATE products SET
                        sku = ?, slug = ?, name = ?, collection_id = ?, category = ?,
                        short_description = ?, description = ?, price = ?, compare_at_price = ?,
                        fabric_composition = ?, gsm = ?, fit_type = ?, neck_style = ?,
                        sleeve_type = ?, print_technique = ?, care_instructions = ?, weight_grams = ?,
                        age_range = ?, is_new_arrival = ?, is_featured = ?, is_best_seller = ?, status = ?
                     WHERE id = ?'
                );
                $stmt->execute([
                    $sku,
                    $slug,
                    $name,
                    $collectionId,
                    Validator::cleanString($data['category'], 80),
                    Validator::cleanString($data['short_description'] ?? '', 300),
                    trim((string)($data['description'] ?? $name)),
                    (float)$data['price'],
                    isset($data['compare_at_price']) && $data['compare_at_price'] !== '' ? (float)$data['compare_at_price'] : null,
                    Validator::cleanString($data['fabric_composition'] ?? 'To be confirmed', 180),
                    Validator::cleanString($data['gsm'] ?? '', 60) ?: null,
                    Validator::cleanString($data['fit_type'] ?? '', 80) ?: null,
                    Validator::cleanString($data['neck_style'] ?? '', 80) ?: null,
                    Validator::cleanString($data['sleeve_type'] ?? '', 80) ?: null,
                    Validator::cleanString($data['print_technique'] ?? '', 100) ?: null,
                    trim((string)($data['care_instructions'] ?? '')) ?: null,
                    max(50, (int)($data['weight_grams'] ?? 250)),
                    Validator::cleanString($data['age_range'] ?? '4–15 years', 60),
                    !empty($data['is_new_arrival']) ? 1 : 0,
                    !empty($data['is_featured']) ? 1 : 0,
                    !empty($data['is_best_seller']) ? 1 : 0,
                    in_array($data['status'] ?? 'active', ['active', 'draft'], true) ? $data['status'] : 'active',
                    $productId,
                ]);
            }

            if (isset($data['images']) && is_array($data['images'])) {
                $pdo->prepare('DELETE FROM product_images WHERE product_id = ?')->execute([$productId]);
                $imgStmt = $pdo->prepare(
                    'INSERT INTO product_images (product_id, image_url, view_type, alt_text, sort_order) VALUES (?, ?, ?, ?, ?)'
                );
                foreach ($data['images'] as $idx => $img) {
                    $url = Validator::cleanString($img['image_url'] ?? '', 500);
                    if ($url === '') continue;
                    $imgStmt->execute([
                        $productId,
                        $url,
                        in_array($img['view_type'] ?? 'front', ['front', 'back', 'side', 'detail', 'model', 'lifestyle'], true) ? $img['view_type'] : 'front',
                        Validator::cleanString($img['alt_text'] ?? $name, 220),
                        $idx + 1,
                    ]);
                }
            }

            if (isset($data['variants']) && is_array($data['variants'])) {
                $pdo->prepare('DELETE FROM product_variants WHERE product_id = ?')->execute([$productId]);
                $varStmt = $pdo->prepare(
                    'INSERT INTO product_variants (product_id, sku, color_name, color_hex, size, stock_qty, price_override)
                     VALUES (?, ?, ?, ?, ?, ?, ?)'
                );
                foreach ($data['variants'] as $idx => $v) {
                    $varSku = strtoupper(Validator::cleanString($v['sku'] ?? ($sku . '-' . ($idx + 1)), 80));
                    $varStmt->execute([
                        $productId,
                        $varSku,
                        Validator::cleanString($v['color_name'] ?? 'Royal Navy', 60),
                        Validator::cleanString($v['color_hex'] ?? '#09226C', 20),
                        Validator::cleanString($v['size'] ?? '6-7Y', 30),
                        max(0, (int)($v['stock_qty'] ?? 0)),
                        isset($v['price_override']) && $v['price_override'] !== '' ? (float)$v['price_override'] : null,
                    ]);
                }
            }

            $pdo->commit();
            Response::success(['id' => $productId, 'message' => 'Product saved successfully.']);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            Response::error('Could not save product: ' . $e->getMessage(), 422);
        }
    }

    public static function deleteProduct(PDO $pdo, array $config, int $productId): void
    {
        Auth::requireAdmin($config);
        $pdo->prepare('DELETE FROM products WHERE id = ?')->execute([$productId]);
        Response::success(['deleted' => true]);
    }

    public static function listCollections(PDO $pdo, array $config): void
    {
        Auth::requireAdmin($config);
        $rows = $pdo->query('SELECT * FROM collections ORDER BY sort_order ASC, id ASC')->fetchAll();
        Response::success($rows);
    }

    public static function saveCollection(PDO $pdo, array $config, ?int $id = null): void
    {
        Auth::requireAdmin($config);
        $data = Validator::jsonInput();
        Validator::requireFields($data, ['name', 'tagline']);

        $name = Validator::cleanString($data['name'], 120);
        $slugSource = !empty(trim((string)($data['slug'] ?? ''))) ? (string)$data['slug'] : $name;
        $slug = Validator::slugify($slugSource);
        $tagline = Validator::cleanString($data['tagline'], 180);
        $desc = trim((string)($data['description'] ?? ''));
        $bg = Validator::cleanString($data['bg_color'] ?? '#FFF9EB', 20);
        $accent = Validator::cleanString($data['accent_color'] ?? '#FEB50D', 20);
        $image = Validator::cleanString($data['image_url'] ?? '', 500) ?: null;
        $banner = Validator::cleanString($data['banner_image_url'] ?? '', 500) ?: null;
        $bannerList = isset($data['banner_images_json'])
            ? (is_string($data['banner_images_json']) ? $data['banner_images_json'] : json_encode(array_slice($data['banner_images_json'], 0, 5)))
            : null;
        $sort = (int)($data['sort_order'] ?? 0);
        $active = !isset($data['is_active']) || !empty($data['is_active']) ? 1 : 0;

        if ($id === null) {
            $stmt = $pdo->prepare(
                'INSERT INTO collections (slug, name, tagline, description, bg_color, accent_color, image_url, banner_image_url, banner_images_json, sort_order, is_active)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $stmt->execute([$slug, $name, $tagline, $desc, $bg, $accent, $image, $banner, $bannerList, $sort, $active]);
            $id = (int)$pdo->lastInsertId();
        } else {
            $stmt = $pdo->prepare(
                'UPDATE collections SET slug = ?, name = ?, tagline = ?, description = ?, bg_color = ?,
                 accent_color = ?, image_url = ?, banner_image_url = ?, banner_images_json = ?, sort_order = ?, is_active = ? WHERE id = ?'
            );
            $stmt->execute([$slug, $name, $tagline, $desc, $bg, $accent, $image, $banner, $bannerList, $sort, $active, $id]);
        }

        Response::success(['id' => $id, 'message' => 'Collection saved.']);
    }

    public static function deleteCollection(PDO $pdo, array $config, int $id): void
    {
        Auth::requireAdmin($config);
        $pdo->prepare('DELETE FROM collections WHERE id = ?')->execute([$id]);
        Response::success(['deleted' => true]);
    }

    public static function listCategories(PDO $pdo, array $config): void
    {
        Auth::requireAdmin($config);
        $rows = $pdo->query('SELECT * FROM categories ORDER BY sort_order ASC, id ASC')->fetchAll();
        Response::success($rows);
    }

    public static function saveCategory(PDO $pdo, array $config, ?int $id = null): void
    {
        Auth::requireAdmin($config);
        $data = Validator::jsonInput();
        Validator::requireFields($data, ['name']);

        $name = Validator::cleanString($data['name'], 120);
        $slugSource = !empty(trim((string)($data['slug'] ?? ''))) ? (string)$data['slug'] : $name;
        $slug = Validator::slugify($slugSource);
        $tagline = Validator::cleanString($data['tagline'] ?? '', 180) ?: null;
        $image = Validator::cleanString($data['image_url'] ?? '', 500) ?: null;
        $banner = Validator::cleanString($data['banner_image_url'] ?? '', 500) ?: null;
        $bannerList = isset($data['banner_images_json'])
            ? (is_string($data['banner_images_json']) ? $data['banner_images_json'] : json_encode(array_slice($data['banner_images_json'], 0, 5)))
            : null;
        if (!$banner && $bannerList) {
            $decodedBanners = json_decode($bannerList, true);
            if (is_array($decodedBanners)) {
                foreach ($decodedBanners as $item) {
                    $candidate = is_string($item) ? $item : (($item['enabled'] ?? true) ? ($item['url'] ?? '') : '');
                    if (!empty($candidate)) {
                        $banner = Validator::cleanString($candidate, 500);
                        break;
                    }
                }
            }
        }
        $bg = Validator::cleanString($data['bg_color'] ?? '#EAF1FB', 20);
        $link = Validator::cleanString($data['link_url'] ?? ('/shop?category=' . urlencode($name)), 255);
        $sort = (int)($data['sort_order'] ?? 0);
        $active = !isset($data['is_active']) || !empty($data['is_active']) ? 1 : 0;

        if ($id === null) {
            $stmt = $pdo->prepare(
                'INSERT INTO categories (slug, name, tagline, image_url, banner_image_url, banner_images_json, bg_color, link_url, sort_order, is_active)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $stmt->execute([$slug, $name, $tagline, $image, $banner, $bannerList, $bg, $link, $sort, $active]);
            $id = (int)$pdo->lastInsertId();
        } else {
            $stmt = $pdo->prepare(
                'UPDATE categories SET slug = ?, name = ?, tagline = ?, image_url = ?, banner_image_url = ?, banner_images_json = ?, bg_color = ?,
                 link_url = ?, sort_order = ?, is_active = ? WHERE id = ?'
            );
            $stmt->execute([$slug, $name, $tagline, $image, $banner, $bannerList, $bg, $link, $sort, $active, $id]);
        }

        Response::success(['id' => $id, 'message' => 'Category saved.']);
    }

    public static function deleteCategory(PDO $pdo, array $config, int $id): void
    {
        Auth::requireAdmin($config);
        $pdo->prepare('DELETE FROM categories WHERE id = ?')->execute([$id]);
        Response::success(['deleted' => true]);
    }

    public static function listCustomers(PDO $pdo, array $config): void
    {
        Auth::requireAdmin($config);
        $rows = $pdo->query(
            'SELECT u.id, u.name, u.email, u.phone, u.email_verified, u.created_at,
                    COUNT(o.id) AS order_count, COALESCE(SUM(o.total_amount), 0) AS total_spent
             FROM users u
             LEFT JOIN orders o ON o.user_id = u.id OR LOWER(o.customer_email) = LOWER(u.email)
             WHERE u.role = "customer"
             GROUP BY u.id
             ORDER BY u.id DESC'
        )->fetchAll();
        Response::success($rows);
    }

    public static function listOrders(PDO $pdo, array $config): void
    {
        Auth::requireAdmin($config);
        $orders = $pdo->query('SELECT * FROM orders ORDER BY id DESC LIMIT 100')->fetchAll();
        if (!empty($orders)) {
            $ids = array_column($orders, 'id');
            $placeholders = implode(',', array_fill(0, count($ids), '?'));
            $itemStmt = $pdo->prepare("SELECT * FROM order_items WHERE order_id IN ($placeholders)");
            $itemStmt->execute($ids);
            $byOrder = [];
            foreach ($itemStmt->fetchAll() as $item) {
                $byOrder[(int)$item['order_id']][] = $item;
            }
            foreach ($orders as &$o) {
                $o['items'] = $byOrder[(int)$o['id']] ?? [];
            }
        }
        Response::success($orders);
    }

    public static function updateOrder(PDO $pdo, array $config, int $orderId): void
    {
        Auth::requireAdmin($config);
        $data = Validator::jsonInput();

        $allowedStatuses = ['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'];
        $allowedPayment = ['pending', 'paid', 'failed', 'cod_pending', 'refunded'];

        $curStmt = $pdo->prepare('SELECT order_status, payment_status FROM orders WHERE id = ? LIMIT 1');
        $curStmt->execute([$orderId]);
        $existing = $curStmt->fetch();
        if (!$existing) {
            Response::error('Order not found.', 404);
        }

        $fields = [];
        $params = [];
        $nextOrderStatus = null;
        if (!empty($data['order_status']) && in_array($data['order_status'], $allowedStatuses, true)) {
            $fields[] = 'order_status = ?';
            $params[] = $data['order_status'];
            $nextOrderStatus = $data['order_status'];
        }
        if (!empty($data['payment_status']) && in_array($data['payment_status'], $allowedPayment, true)) {
            $fields[] = 'payment_status = ?';
            $params[] = $data['payment_status'];
        }
        if (array_key_exists('tracking_number', $data)) {
            $fields[] = 'tracking_number = ?';
            $params[] = Validator::cleanString($data['tracking_number'], 120) ?: null;
        }
        if (array_key_exists('courier_name', $data)) {
            $fields[] = 'courier_name = ?';
            $params[] = Validator::cleanString($data['courier_name'], 100) ?: null;
        }

        if (empty($fields)) {
            Response::error('No valid order fields provided to update.', 422);
        }

        $pdo->beginTransaction();
        try {
            $params[] = $orderId;
            $stmt = $pdo->prepare('UPDATE orders SET ' . implode(', ', $fields) . ' WHERE id = ?');
            $stmt->execute($params);

            $restored = false;
            if ($nextOrderStatus === 'cancelled' && $existing['order_status'] !== 'cancelled') {
                self::restoreOrderStock($pdo, $orderId);
                $restored = true;
            }
            $pdo->commit();
            Response::success(['updated' => true, 'stock_restored' => $restored]);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            Response::error($e->getMessage(), 500);
        }
    }

    private static function restoreOrderStock(PDO $pdo, int $orderId): void
    {
        $itemsStmt = $pdo->prepare('SELECT variant_id, quantity FROM order_items WHERE order_id = ?');
        $itemsStmt->execute([$orderId]);
        $restoreStmt = $pdo->prepare('UPDATE product_variants SET stock_qty = stock_qty + ? WHERE id = ?');
        foreach ($itemsStmt->fetchAll() as $it) {
            if (!empty($it['variant_id'])) {
                $restoreStmt->execute([(int)$it['quantity'], (int)$it['variant_id']]);
            }
        }
    }

    public static function refundOrder(PDO $pdo, array $config, int $orderId): void
    {
        Auth::requireAdmin($config);
        $data = Validator::jsonInput();
        $reason = Validator::cleanString($data['reason'] ?? 'Customer requested refund / cancellation', 200);

        $stmt = $pdo->prepare('SELECT * FROM orders WHERE id = ? LIMIT 1');
        $stmt->execute([$orderId]);
        $order = $stmt->fetch();
        if (!$order) {
            Response::error('Order not found.', 404);
        }
        if ($order['payment_status'] === 'refunded') {
            Response::error('This order is already marked refunded.', 422);
        }

        $gatewayRefundId = null;
        if (
            $order['payment_method'] === 'razorpay' &&
            $order['payment_status'] === 'paid' &&
            !empty($order['razorpay_payment_id']) &&
            !empty($config['razorpay']['enabled']) &&
            !empty($config['razorpay']['key_id'])
        ) {
            $ch = curl_init('https://api.razorpay.com/v1/payments/' . urlencode($order['razorpay_payment_id']) . '/refund');
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_POST => true,
                CURLOPT_USERPWD => $config['razorpay']['key_id'] . ':' . $config['razorpay']['key_secret'],
                CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
                CURLOPT_POSTFIELDS => json_encode([
                    'amount' => (int)round((float)$order['total_amount'] * 100),
                    'notes' => ['order_number' => $order['order_number'], 'reason' => $reason],
                ]),
                CURLOPT_TIMEOUT => 15,
            ]);
            $resp = curl_exec($ch);
            $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            $decoded = json_decode((string)$resp, true);
            if ($code < 200 || $code >= 300 || empty($decoded['id'])) {
                Response::error('Razorpay refund failed: ' . ($decoded['error']['description'] ?? 'Gateway error'), 502);
            }
            $gatewayRefundId = $decoded['id'];
        }

        $nextPaymentStatus = $order['payment_status'] === 'paid' ? 'refunded' : 'failed';
        $noteAppend = trim(($order['notes'] ?? '') . ' | Refund/Cancel: ' . $reason . ($gatewayRefundId ? " (RZP Refund: {$gatewayRefundId})" : ''));

        $pdo->beginTransaction();
        try {
            $upd = $pdo->prepare('UPDATE orders SET order_status = "cancelled", payment_status = ?, notes = ? WHERE id = ?');
            $upd->execute([$nextPaymentStatus, mb_substr($noteAppend, 0, 500), $orderId]);
            $restored = false;
            if ($order['order_status'] !== 'cancelled') {
                self::restoreOrderStock($pdo, $orderId);
                $restored = true;
            }
            $pdo->commit();
            Response::success([
                'refunded' => true,
                'order_status' => 'cancelled',
                'payment_status' => $nextPaymentStatus,
                'stock_restored' => $restored,
                'gateway_refund_id' => $gatewayRefundId,
            ]);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            Response::error($e->getMessage(), 500);
        }
    }

    public static function getSettings(PDO $pdo, array $config): void
    {
        Auth::requireAdmin($config);
        Response::success(StorefrontController::getSettingsMap($pdo));
    }

    public static function saveSettings(PDO $pdo, array $config): void
    {
        Auth::requireAdmin($config);
        $data = Validator::jsonInput();

        $stmt = $pdo->prepare(
            'INSERT INTO site_settings (setting_key, setting_value) VALUES (?, ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)'
        );
        foreach ($data as $key => $value) {
            $cleanKey = preg_replace('/[^a-z0-9_]/i', '', (string)$key);
            if ($cleanKey === '') continue;
            $stmt->execute([$cleanKey, (string)$value]);
        }

        Response::success(['updated' => true, 'settings' => StorefrontController::getSettingsMap($pdo)]);
    }

    public static function listCoupons(PDO $pdo, array $config): void
    {
        Auth::requireAdmin($config);
        Response::success($pdo->query('SELECT * FROM coupons ORDER BY id DESC')->fetchAll());
    }

    public static function saveCoupon(PDO $pdo, array $config): void
    {
        Auth::requireAdmin($config);
        $data = Validator::jsonInput();
        Validator::requireFields($data, ['code', 'discount_type', 'discount_value']);

        $code = strtoupper(Validator::cleanString($data['code'], 50));
        $type = $data['discount_type'] === 'fixed' ? 'fixed' : 'percent';
        $value = (float)$data['discount_value'];
        $minOrder = max(0, (float)($data['min_order_amount'] ?? 0));

        $stmt = $pdo->prepare(
            'INSERT INTO coupons (code, discount_type, discount_value, min_order_amount, is_active)
             VALUES (?, ?, ?, ?, 1)
             ON DUPLICATE KEY UPDATE discount_type = VALUES(discount_type),
             discount_value = VALUES(discount_value), min_order_amount = VALUES(min_order_amount), is_active = 1'
        );
        $stmt->execute([$code, $type, $value, $minOrder]);
        Response::success(['saved' => true]);
    }

    public static function deleteCoupon(PDO $pdo, array $config, int $id): void
    {
        Auth::requireAdmin($config);
        $pdo->prepare('DELETE FROM coupons WHERE id = ?')->execute([$id]);
        Response::success(['deleted' => true]);
    }

    public static function toggleCoupon(PDO $pdo, array $config, int $id): void
    {
        Auth::requireAdmin($config);
        $pdo->prepare('UPDATE coupons SET is_active = IF(is_active = 1, 0, 1) WHERE id = ?')->execute([$id]);
        Response::success(['toggled' => true]);
    }

    public static function listEngagement(PDO $pdo, array $config): void
    {
        Auth::requireAdmin($config);
        $subscribers = $pdo->query('SELECT * FROM newsletter_subscribers ORDER BY id DESC LIMIT 200')->fetchAll();
        $messages = $pdo->query('SELECT * FROM contact_messages ORDER BY id DESC LIMIT 200')->fetchAll();
        Response::success(['subscribers' => $subscribers, 'messages' => $messages]);
    }

    public static function updateMessageStatus(PDO $pdo, array $config, int $id): void
    {
        Auth::requireAdmin($config);
        $data = Validator::jsonInput();
        $status = in_array($data['status'] ?? '', ['new', 'read', 'replied'], true) ? $data['status'] : 'read';
        $pdo->prepare('UPDATE contact_messages SET status = ? WHERE id = ?')->execute([$status, $id]);
        Response::success(['updated' => true]);
    }

    public static function uploadImage(array $config): void
    {
        Auth::requireAdmin($config);
        $subdir = $_POST['folder'] ?? 'products';
        $url = Uploader::handleImageUpload($_FILES['image'] ?? [], $config, $subdir);
        Response::success(['url' => $url], 201);
    }
}
