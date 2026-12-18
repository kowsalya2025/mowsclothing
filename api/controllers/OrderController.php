<?php
/**
 * Coupons, Checkout Order Creation, Razorpay Verification, and Order Tracking.
 */
class OrderController
{
    private static function evaluateCoupon(PDO $pdo, string $code, float $subtotal): ?array
    {
        $clean = strtoupper(Validator::cleanString($code, 50));
        if ($clean === '') {
            return null;
        }

        $stmt = $pdo->prepare(
            'SELECT * FROM coupons
             WHERE code = ? AND is_active = 1 AND (expires_at IS NULL OR expires_at > NOW())
             LIMIT 1'
        );
        $stmt->execute([$clean]);
        $coupon = $stmt->fetch();
        if (!$coupon) {
            Response::error('Coupon code is invalid or expired.', 422);
        }

        if ($subtotal < (float)$coupon['min_order_amount']) {
            Response::error(
                'Minimum order of ₹' . number_format((float)$coupon['min_order_amount'], 0) . ' required for this coupon.',
                422
            );
        }

        $discount = $coupon['discount_type'] === 'percent'
            ? round($subtotal * ((float)$coupon['discount_value'] / 100), 2)
            : min($subtotal, (float)$coupon['discount_value']);

        return [
            'code' => $coupon['code'],
            'discount_type' => $coupon['discount_type'],
            'discount_value' => (float)$coupon['discount_value'],
            'discount_amount' => $discount,
        ];
    }

    public static function validateCoupon(PDO $pdo): void
    {
        $data = Validator::jsonInput();
        Validator::requireFields($data, ['code', 'subtotal']);
        $subtotal = max(0, (float)$data['subtotal']);
        $result = self::evaluateCoupon($pdo, $data['code'], $subtotal);
        Response::success($result);
    }

    public static function createOrder(PDO $pdo, array $config): void
    {
        $data = Validator::jsonInput();
        Validator::requireFields($data, [
            'customer_name', 'customer_email', 'customer_phone',
            'shipping_address', 'city', 'state', 'pincode', 'items'
        ]);

        $email = strtolower(Validator::cleanString($data['customer_email'], 180));
        $phone = Validator::cleanString($data['customer_phone'], 20);
        if (!Validator::isValidEmail($email)) {
            Response::error('Please provide a valid customer email.', 422);
        }
        if (!Validator::isValidIndianPhone($phone)) {
            Response::error('Please provide a valid 10-digit Indian phone number.', 422);
        }

        $itemsInput = $data['items'];
        if (!is_array($itemsInput) || empty($itemsInput)) {
            Response::error('Your cart is empty.', 422);
        }

        $requestedMethod = $data['payment_method'] ?? 'cod';
        $isLocal = ($config['app']['env'] ?? 'production') === 'local';
        if ($requestedMethod === 'test' && !$isLocal) {
            Response::error('Test checkout is disabled in production.', 403);
        }
        $paymentMethod = in_array($requestedMethod, ['razorpay', 'cod', 'test'], true)
            ? $requestedMethod
            : 'cod';
        $paymentChannel = Validator::cleanString($data['payment_channel'] ?? '', 40);

        $settings = StorefrontController::getSettingsMap($pdo);
        $freeThreshold = (float)($settings['free_shipping_threshold'] ?? 999);
        $flatShipping = (float)($settings['shipping_flat_rate'] ?? 79);
        $configuredCodFee = array_key_exists('cod_fee', $settings)
            ? (trim((string)$settings['cod_fee']) === '' ? 0.0 : max(0.0, (float)$settings['cod_fee']))
            : 100.0;
        $configuredUpiDiscount = max(0.0, (float)($settings['upi_discount'] ?? 0));

        $authUser = Auth::requireUser($config);
        $userId = (int)$authUser['sub'];

        $pdo->beginTransaction();
        try {
            $subtotal = 0.0;
            $preparedItems = [];

            $variantStmt = $pdo->prepare(
                'SELECT pv.id AS variant_id, pv.sku AS variant_sku, pv.color_name, pv.size, pv.stock_qty, pv.price_override,
                        p.id AS product_id, p.name AS product_name, p.price AS product_price, p.status
                 FROM product_variants pv
                 INNER JOIN products p ON p.id = pv.product_id
                 WHERE pv.id = ?
                 FOR UPDATE'
            );
            $variantBySkuStmt = $pdo->prepare(
                'SELECT pv.id AS variant_id, pv.sku AS variant_sku, pv.color_name, pv.size, pv.stock_qty, pv.price_override,
                        p.id AS product_id, p.name AS product_name, p.price AS product_price, p.status
                 FROM product_variants pv
                 INNER JOIN products p ON p.id = pv.product_id
                 WHERE pv.sku = ?
                 FOR UPDATE'
            );

            foreach ($itemsInput as $line) {
                $variantId = (int)($line['variant_id'] ?? 0);
                $lineSku = strtoupper(Validator::cleanString($line['sku'] ?? '', 80));
                $qty = max(1, (int)($line['quantity'] ?? 1));

                $variantStmt->execute([$variantId]);
                $variant = $variantStmt->fetch();
                if (!$variant && $lineSku !== '') {
                    $variantBySkuStmt->execute([$lineSku]);
                    $variant = $variantBySkuStmt->fetch();
                }

                if (!$variant || $variant['status'] !== 'active') {
                    throw new RuntimeException('One of the selected items is no longer available.');
                }
                if ((int)$variant['stock_qty'] < $qty) {
                    throw new RuntimeException(
                        sprintf('Insufficient stock for %s (%s / %s). Available: %d',
                            $variant['product_name'], $variant['color_name'], $variant['size'], $variant['stock_qty']
                        )
                    );
                }

                $unitPrice = $variant['price_override'] !== null
                    ? (float)$variant['price_override']
                    : (float)$variant['product_price'];
                $lineTotal = round($unitPrice * $qty, 2);
                $subtotal += $lineTotal;

                $preparedItems[] = [
                    'product_id' => (int)$variant['product_id'],
                    'variant_id' => (int)$variant['variant_id'],
                    'product_name' => $variant['product_name'],
                    'sku' => $variant['variant_sku'],
                    'color_name' => $variant['color_name'],
                    'size' => $variant['size'],
                    'unit_price' => $unitPrice,
                    'quantity' => $qty,
                    'line_total' => $lineTotal,
                ];
            }

            $discountAmount = 0.0;
            $couponCode = null;
            if (!empty($data['coupon_code'])) {
                $couponResult = self::evaluateCoupon($pdo, $data['coupon_code'], $subtotal);
                if ($couponResult) {
                    $discountAmount = $couponResult['discount_amount'];
                    $couponCode = $couponResult['code'];
                }
            }

            $netSubtotal = max(0, $subtotal - $discountAmount);
            $shippingAmount = $netSubtotal >= $freeThreshold ? 0.0 : $flatShipping;
            $codFee = $paymentMethod === 'cod' ? $configuredCodFee : 0.0;
            $prepaidDiscount = ($paymentMethod === 'razorpay' && $configuredUpiDiscount > 0)
                ? min($netSubtotal, $configuredUpiDiscount)
                : 0.0;
            $discountAmount = round($discountAmount + $prepaidDiscount, 2);
            $totalAmount = round(max(0, $subtotal - $discountAmount) + $shippingAmount + $codFee, 2);

            $orderNumber = 'MOWS-' . date('Y') . '-' . strtoupper(bin2hex(random_bytes(3)));
            $paymentStatus = match ($paymentMethod) {
                'test' => 'paid',
                'cod' => 'cod_pending',
                default => 'pending',
            };
            $orderStatus = $paymentMethod === 'test' ? 'confirmed' : 'placed';

            $razorpayOrderId = null;
            if ($paymentMethod === 'razorpay') {
                if (empty($config['razorpay']['enabled']) || empty($config['razorpay']['key_id'])) {
                    throw new RuntimeException('Online payment gateway is not configured yet. Please select Cash on Delivery or Test Checkout.');
                }
                $razorpayOrderId = self::createRazorpayOrder($config, $totalAmount, $orderNumber);
            }

            $insertOrder = $pdo->prepare(
                'INSERT INTO orders (
                    order_number, user_id, customer_name, customer_email, customer_phone,
                    shipping_address, city, state, pincode,
                    subtotal, discount_amount, shipping_amount, total_amount, coupon_code,
                    payment_method, payment_status, razorpay_order_id, order_status, notes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $insertOrder->execute([
                $orderNumber,
                $userId,
                Validator::cleanString($data['customer_name'], 120),
                $email,
                $phone,
                Validator::cleanString($data['shipping_address'], 500),
                Validator::cleanString($data['city'], 100),
                Validator::cleanString($data['state'], 100),
                Validator::cleanString($data['pincode'], 15),
                $subtotal,
                $discountAmount,
                $shippingAmount,
                $totalAmount,
                $couponCode,
                $paymentMethod,
                $paymentStatus,
                $razorpayOrderId,
                $orderStatus,
                Validator::cleanString(trim(($data['notes'] ?? '') . ($codFee > 0 ? ' | COD Fee: ₹' . number_format($codFee, 0) : '') . ($paymentChannel ? ' | Channel: ' . $paymentChannel : '')), 400) ?: null,
            ]);
            $orderId = (int)$pdo->lastInsertId();

            $insertItem = $pdo->prepare(
                'INSERT INTO order_items (
                    order_id, product_id, variant_id, product_name, sku, color_name, size, unit_price, quantity, line_total
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
            );
            $deductStock = $pdo->prepare(
                'UPDATE product_variants SET stock_qty = stock_qty - ? WHERE id = ? AND stock_qty >= ?'
            );

            foreach ($preparedItems as $item) {
                $insertItem->execute([
                    $orderId,
                    $item['product_id'],
                    $item['variant_id'],
                    $item['product_name'],
                    $item['sku'],
                    $item['color_name'],
                    $item['size'],
                    $item['unit_price'],
                    $item['quantity'],
                    $item['line_total'],
                ]);
                $deductStock->execute([$item['quantity'], $item['variant_id'], $item['quantity']]);
            }

            $pdo->commit();

            Response::success([
                'order_id' => $orderId,
                'order_number' => $orderNumber,
                'subtotal' => $subtotal,
                'discount_amount' => $discountAmount,
                'shipping_amount' => $shippingAmount,
                'cod_fee' => $codFee,
                'total_amount' => $totalAmount,
                'payment_method' => $paymentMethod,
                'payment_status' => $paymentStatus,
                'order_status' => $orderStatus,
                'razorpay' => $razorpayOrderId ? [
                    'key_id' => $config['razorpay']['key_id'],
                    'order_id' => $razorpayOrderId,
                    'amount_paise' => (int)round($totalAmount * 100),
                ] : null,
            ], 201);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            Response::error($e->getMessage(), 422);
        }
    }

    private static function createRazorpayOrder(array $config, float $totalAmount, string $receipt): string
    {
        $ch = curl_init('https://api.razorpay.com/v1/orders');
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST => true,
            CURLOPT_USERPWD => $config['razorpay']['key_id'] . ':' . $config['razorpay']['key_secret'],
            CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
            CURLOPT_POSTFIELDS => json_encode([
                'amount' => (int)round($totalAmount * 100),
                'currency' => 'INR',
                'receipt' => $receipt,
            ]),
            CURLOPT_TIMEOUT => 15,
        ]);
        $resp = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        $decoded = json_decode((string)$resp, true);
        if ($httpCode < 200 || $httpCode >= 300 || empty($decoded['id'])) {
            throw new RuntimeException('Unable to initiate Razorpay payment.');
        }
        return $decoded['id'];
    }

    public static function verifyRazorpayPayment(PDO $pdo, array $config): void
    {
        Auth::requireUser($config);
        $data = Validator::jsonInput();
        Validator::requireFields($data, ['order_number', 'razorpay_order_id', 'razorpay_payment_id', 'razorpay_signature']);

        $expected = hash_hmac(
            'sha256',
            $data['razorpay_order_id'] . '|' . $data['razorpay_payment_id'],
            $config['razorpay']['key_secret'] ?? ''
        );

        if (!hash_equals($expected, $data['razorpay_signature'])) {
            Response::error('Payment signature verification failed.', 400);
        }

        $stmt = $pdo->prepare(
            'UPDATE orders
             SET payment_status = "paid", order_status = "confirmed", razorpay_payment_id = ?
             WHERE order_number = ? AND razorpay_order_id = ?'
        );
        $stmt->execute([$data['razorpay_payment_id'], $data['order_number'], $data['razorpay_order_id']]);

        Response::success(['verified' => true, 'order_number' => $data['order_number']]);
    }

    /**
     * Razorpay server-to-server webhook for payment.captured / order.paid
     * so prepaid orders finalize reliably even if browser closes early.
     */
    public static function handleRazorpayWebhook(PDO $pdo, array $config): void
    {
        $rawBody = file_get_contents('php://input') ?: '';
        $signature = $_SERVER['HTTP_X_RAZORPAY_SIGNATURE'] ?? '';
        $webhookSecret = Env::get('RAZORPAY_WEBHOOK_SECRET') ?: ($config['razorpay']['webhook_secret'] ?? ($config['razorpay']['key_secret'] ?? ''));

        if ($webhookSecret === '' || $signature === '') {
            Response::error('Webhook signature missing or secret unconfigured.', 400);
        }

        $expected = hash_hmac('sha256', $rawBody, $webhookSecret);
        if (!hash_equals($expected, $signature)) {
            Response::error('Invalid webhook signature.', 401);
        }

        $event = json_decode($rawBody, true);
        if (!is_array($event)) {
            Response::error('Invalid webhook payload.', 400);
        }

        $eventName = $event['event'] ?? '';
        if (in_array($eventName, ['payment.captured', 'order.paid'], true)) {
            $paymentEntity = $event['payload']['payment']['entity'] ?? [];
            $rzpOrderId = $paymentEntity['order_id'] ?? ($event['payload']['order']['entity']['id'] ?? '');
            $rzpPaymentId = $paymentEntity['id'] ?? '';
            if ($rzpOrderId !== '') {
                $stmt = $pdo->prepare(
                    'UPDATE orders
                     SET payment_status = "paid",
                         order_status = IF(order_status = "placed", "confirmed", order_status),
                         razorpay_payment_id = COALESCE(NULLIF(?, ""), razorpay_payment_id)
                     WHERE razorpay_order_id = ?'
                );
                $stmt->execute([$rzpPaymentId, $rzpOrderId]);
            }
        } elseif (in_array($eventName, ['refund.processed', 'order.refunded'], true)) {
            $refundEntity = $event['payload']['refund']['entity'] ?? [];
            $paymentId = $refundEntity['payment_id'] ?? ($event['payload']['payment']['entity']['id'] ?? '');
            if ($paymentId !== '') {
                $stmt = $pdo->prepare(
                    'UPDATE orders
                     SET payment_status = "refunded",
                         order_status = "cancelled"
                     WHERE razorpay_payment_id = ?'
                );
                $stmt->execute([$paymentId]);
            }
        }

        Response::success(['received' => true]);
    }

    public static function trackOrder(PDO $pdo): void
    {
        $orderNumber = strtoupper(Validator::cleanString($_GET['order_number'] ?? '', 40));
        $contact = strtolower(Validator::cleanString($_GET['contact'] ?? '', 180));

        if ($orderNumber === '' || $contact === '') {
            Response::error('Order number and email/phone are required to track an order.', 422);
        }

        $stmt = $pdo->prepare(
            'SELECT id, order_number, customer_name, city, state, pincode,
                    subtotal, discount_amount, shipping_amount, total_amount,
                    payment_method, payment_status, order_status, tracking_number, courier_name, created_at
             FROM orders
             WHERE order_number = ? AND (LOWER(customer_email) = ? OR customer_phone = ?)
             LIMIT 1'
        );
        $stmt->execute([$orderNumber, $contact, $contact]);
        $order = $stmt->fetch();

        if (!$order) {
            Response::error('No matching order found. Please check your order number and email/phone.', 404);
        }

        $itemsStmt = $pdo->prepare('SELECT * FROM order_items WHERE order_id = ?');
        $itemsStmt->execute([$order['id']]);
        $order['items'] = $itemsStmt->fetchAll();

        Response::success($order);
    }
}
