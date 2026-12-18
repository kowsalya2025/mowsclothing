<?php
/**
 * Customer registration with Email OTP verification, login (customer & admin),
 * and authenticated account profile/order history.
 */
class AuthController
{
    public static function sendRegisterOtp(PDO $pdo, array $config): void
    {
        $data = Validator::jsonInput();
        Validator::requireFields($data, ['name', 'email', 'password']);

        $name = Validator::cleanString($data['name'], 120);
        $email = strtolower(Validator::cleanString($data['email'], 180));
        $password = (string)$data['password'];

        if (!Validator::isValidEmail($email)) {
            Response::error('Please enter a valid email address.', 422);
        }
        if (strlen($password) < 6) {
            Response::error('Password must be at least 6 characters.', 422);
        }

        $exists = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
        $exists->execute([$email]);
        if ($exists->fetch()) {
            Response::error('An account with this email already exists. Please Sign In instead.', 409);
        }

        $otp = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $otpHash = password_hash($otp, PASSWORD_BCRYPT);

        // Replace prior unused OTPs for this email
        $pdo->prepare('DELETE FROM email_otps WHERE email = ? AND purpose = "register"')->execute([$email]);
        $ins = $pdo->prepare(
            'INSERT INTO email_otps (email, otp_hash, purpose, attempts, expires_at)
             VALUES (?, ?, "register", 0, DATE_ADD(NOW(), INTERVAL 10 MINUTE))'
        );
        $ins->execute([$email, $otpHash]);

        $mailResult = Mailer::sendOtpEmail($email, $name, $otp);
        $isLocal = ($config['app']['env'] ?? 'production') === 'local';

        if (!$mailResult['sent'] && !$isLocal) {
            Response::error('Email OTP service is not configured on the server yet. Please configure SMTP settings.', 500);
        }

        $resp = [
            'sent' => true,
            'email' => $email,
            'expires_in_minutes' => 10,
            'channel' => $mailResult['channel'],
            'message' => $mailResult['sent']
                ? "6-digit verification OTP sent to {$email}."
                : "OTP generated in local staging mode (configure SMTP_* in .env for real email delivery).",
        ];

        // Expose dev_otp strictly in local staging when SMTP is unconfigured
        if ($isLocal && !$mailResult['sent']) {
            $resp['dev_otp'] = $otp;
        }

        Response::success($resp);
    }

    public static function verifyRegisterOtp(PDO $pdo, array $config): void
    {
        $data = Validator::jsonInput();
        Validator::requireFields($data, ['name', 'email', 'password', 'otp']);

        $name = Validator::cleanString($data['name'], 120);
        $email = strtolower(Validator::cleanString($data['email'], 180));
        $phone = Validator::cleanString($data['phone'] ?? '', 20);
        $password = (string)$data['password'];
        $otp = preg_replace('/\D/', '', (string)$data['otp']);

        if (!Validator::isValidEmail($email)) {
            Response::error('Please enter a valid email address.', 422);
        }
        if (strlen($password) < 6) {
            Response::error('Password must be at least 6 characters.', 422);
        }
        if (strlen($otp) !== 6) {
            Response::error('Please enter the 6-digit OTP sent to your email.', 422);
        }

        $exists = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
        $exists->execute([$email]);
        if ($exists->fetch()) {
            Response::error('An account with this email already exists. Please Sign In.', 409);
        }

        $otpStmt = $pdo->prepare(
            'SELECT id, otp_hash, attempts, expires_at
             FROM email_otps
             WHERE email = ? AND purpose = "register"
             ORDER BY id DESC
             LIMIT 1'
        );
        $otpStmt->execute([$email]);
        $otpRow = $otpStmt->fetch();

        if (!$otpRow) {
            Response::error('No OTP request found for this email. Please click Send OTP again.', 422);
        }
        if (strtotime((string)$otpRow['expires_at']) < time()) {
            Response::error('OTP has expired. Please request a new OTP.', 422);
        }
        if ((int)$otpRow['attempts'] >= 5) {
            Response::error('Too many invalid OTP attempts. Please request a new OTP.', 429);
        }

        if (!password_verify($otp, (string)$otpRow['otp_hash'])) {
            $pdo->prepare('UPDATE email_otps SET attempts = attempts + 1 WHERE id = ?')->execute([$otpRow['id']]);
            Response::error('Invalid OTP code. Please check your email and try again.', 422);
        }

        $hash = password_hash($password, PASSWORD_BCRYPT);
        $pdo->beginTransaction();
        try {
            $pdo->prepare('DELETE FROM email_otps WHERE email = ? AND purpose = "register"')->execute([$email]);
            $stmt = $pdo->prepare(
                'INSERT INTO users (name, email, phone, password_hash, role, email_verified)
                 VALUES (?, ?, ?, ?, "customer", 1)'
            );
            $stmt->execute([$name, $email, $phone ?: null, $hash]);
            $newId = (int)$pdo->lastInsertId();
            $pdo->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            Response::error('Registration failed: ' . $e->getMessage(), 500);
        }

        $user = [
            'id' => $newId,
            'name' => $name,
            'email' => $email,
            'phone' => $phone ?: null,
            'role' => 'customer',
            'email_verified' => 1,
        ];
        $token = Auth::createToken($user, $config);

        Response::success(['token' => $token, 'user' => $user, 'verified' => true], 201);
    }

    public static function register(PDO $pdo, array $config): void
    {
        // Enforce Email OTP verification for all new customer registrations
        self::verifyRegisterOtp($pdo, $config);
    }

    public static function login(PDO $pdo, array $config): void
    {
        $data = Validator::jsonInput();
        Validator::requireFields($data, ['email', 'password']);

        $email = strtolower(Validator::cleanString($data['email'], 180));
        $password = (string)$data['password'];

        $stmt = $pdo->prepare(
            'SELECT id, name, email, phone, password_hash, role, email_verified
             FROM users WHERE email = ? LIMIT 1'
        );
        $stmt->execute([$email]);
        $row = $stmt->fetch();

        if (!$row || !password_verify($password, $row['password_hash'])) {
            Response::error('Invalid email or password.', 401);
        }

        $user = [
            'id' => (int)$row['id'],
            'name' => $row['name'],
            'email' => $row['email'],
            'phone' => $row['phone'],
            'role' => $row['role'],
            'email_verified' => (int)($row['email_verified'] ?? 1),
        ];
        $token = Auth::createToken($user, $config);

        Response::success(['token' => $token, 'user' => $user]);
    }

    public static function me(PDO $pdo, array $config): void
    {
        $authUser = Auth::requireUser($config);

        $userStmt = $pdo->prepare(
            'SELECT id, name, email, phone, role, email_verified, created_at
             FROM users WHERE id = ? LIMIT 1'
        );
        $userStmt->execute([$authUser['sub']]);
        $user = $userStmt->fetch();
        if (!$user) {
            Response::error('Account not found.', 404);
        }

        $ordersStmt = $pdo->prepare(
            'SELECT id, order_number, subtotal, discount_amount, shipping_amount, total_amount,
                    payment_method, payment_status, order_status, tracking_number, courier_name, created_at
             FROM orders
             WHERE user_id = ? OR LOWER(customer_email) = LOWER(?)
             ORDER BY id DESC
             LIMIT 30'
        );
        $ordersStmt->execute([$user['id'], $user['email']]);
        $orders = $ordersStmt->fetchAll();

        if (!empty($orders)) {
            $orderIds = array_column($orders, 'id');
            $placeholders = implode(',', array_fill(0, count($orderIds), '?'));
            $itemStmt = $pdo->prepare("SELECT * FROM order_items WHERE order_id IN ($placeholders)");
            $itemStmt->execute($orderIds);
            $itemsByOrder = [];
            foreach ($itemStmt->fetchAll() as $item) {
                $itemsByOrder[(int)$item['order_id']][] = $item;
            }
            foreach ($orders as &$order) {
                $order['items'] = $itemsByOrder[(int)$order['id']] ?? [];
            }
        }

        Response::success(['user' => $user, 'orders' => $orders]);
    }

    public static function changePassword(PDO $pdo, array $config): void
    {
        $authUser = Auth::requireUser($config);
        $data = Validator::jsonInput();
        Validator::requireFields($data, ['current_password', 'new_password']);

        $current = (string)$data['current_password'];
        $newPass = (string)$data['new_password'];
        $newEmail = isset($data['new_email']) ? strtolower(Validator::cleanString((string)$data['new_email'], 180)) : '';

        if (strlen($newPass) < 8) {
            Response::error('New password must be at least 8 characters long.', 422);
        }
        if ($newEmail !== '' && !Validator::isValidEmail($newEmail)) {
            Response::error('Please enter a valid email address.', 422);
        }

        $stmt = $pdo->prepare('SELECT id, name, email, phone, password_hash, role, email_verified FROM users WHERE id = ? LIMIT 1');
        $stmt->execute([$authUser['sub']]);
        $row = $stmt->fetch();
        if (!$row || !password_verify($current, (string)$row['password_hash'])) {
            Response::error('Current password is incorrect.', 401);
        }

        $finalEmail = $newEmail !== '' ? $newEmail : (string)$row['email'];
        if ($finalEmail !== (string)$row['email']) {
            $dup = $pdo->prepare('SELECT id FROM users WHERE email = ? AND id != ? LIMIT 1');
            $dup->execute([$finalEmail, $row['id']]);
            if ($dup->fetch()) {
                Response::error('Another account already uses that email address.', 409);
            }
        }

        $newHash = password_hash($newPass, PASSWORD_BCRYPT);
        $upd = $pdo->prepare('UPDATE users SET email = ?, password_hash = ? WHERE id = ?');
        $upd->execute([$finalEmail, $newHash, $row['id']]);

        $updatedUser = [
            'id' => (int)$row['id'],
            'name' => $row['name'],
            'email' => $finalEmail,
            'phone' => $row['phone'],
            'role' => $row['role'],
            'email_verified' => (int)($row['email_verified'] ?? 1),
        ];
        $token = Auth::createToken($updatedUser, $config);

        Response::success([
            'message' => 'Login credentials updated successfully.',
            'user' => $updatedUser,
            'token' => $token,
        ]);
    }
}
