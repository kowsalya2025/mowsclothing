<?php
/**
 * MOWS Kids Clothing - Core PHP 8.3 REST API Front Controller
 */
declare(strict_types=1);

// Allow PHP built-in dev server to serve uploaded images directly
if (PHP_SAPI === 'cli-server') {
    $reqPath = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '';
    $file = realpath(__DIR__ . '/..' . $reqPath);
    $uploadsRoot = realpath(__DIR__ . '/../uploads');
    if ($file && $uploadsRoot && str_starts_with($file, $uploadsRoot) && is_file($file)) {
        return false;
    }
}

$configPath = __DIR__ . '/config/config.php';
if (!file_exists($configPath)) {
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode(['ok' => false, 'error' => 'Missing api/config/config.php. Copy config.example.php to config.php.']);
    exit;
}

$config = require $configPath;

require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/helpers/Env.php';
require_once __DIR__ . '/helpers/Mailer.php';
require_once __DIR__ . '/helpers/Response.php';
require_once __DIR__ . '/helpers/Auth.php';
require_once __DIR__ . '/helpers/Validator.php';
require_once __DIR__ . '/helpers/Uploader.php';
require_once __DIR__ . '/controllers/StorefrontController.php';
require_once __DIR__ . '/controllers/ProductController.php';
require_once __DIR__ . '/controllers/OrderController.php';
require_once __DIR__ . '/controllers/AuthController.php';
require_once __DIR__ . '/controllers/EngagementController.php';
require_once __DIR__ . '/controllers/AdminController.php';
require_once __DIR__ . '/controllers/ChatController.php';

Env::load(__DIR__ . '/../.env');

Response::sendCorsHeaders($config['app']['cors_allowed_origins'] ?? ['*']);

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];
$uriPath = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?: '/';

// Normalize route whether hosted at /api/... or directly at root of a subdomain
$scriptDir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'])), '/');
if ($scriptDir !== '' && $scriptDir !== '/' && str_starts_with($uriPath, $scriptDir)) {
    $route = substr($uriPath, strlen($scriptDir));
} else {
    $route = preg_replace('#^/api#', '', $uriPath);
}
$route = '/' . trim((string)$route, '/');

if ($route === '/health' && $method === 'GET') {
    Response::success(['status' => 'ok', 'php_version' => PHP_VERSION]);
}

try {
    $pdo = Database::getConnection($config);

    // Public Storefront & Catalog
    if ($route === '/storefront' && $method === 'GET') {
        StorefrontController::getHome($pdo, $config);
    } elseif ($route === '/collections' && $method === 'GET') {
        StorefrontController::getCollections($pdo);
    } elseif ($route === '/categories' && $method === 'GET') {
        StorefrontController::getCategories($pdo);
    } elseif ($route === '/products' && $method === 'GET') {
        ProductController::list($pdo);
    } elseif (preg_match('#^/products/([a-zA-Z0-9_-]+)$#', $route, $m) && $method === 'GET') {
        ProductController::detail($pdo, $m[1]);
    }
    // Cart, Coupons, Orders, Tracking
    elseif ($route === '/coupons/validate' && $method === 'POST') {
        OrderController::validateCoupon($pdo);
    } elseif ($route === '/orders' && $method === 'POST') {
        OrderController::createOrder($pdo, $config);
    } elseif ($route === '/orders/verify-payment' && $method === 'POST') {
        OrderController::verifyRazorpayPayment($pdo, $config);
    } elseif ($route === '/orders/webhook' && $method === 'POST') {
        OrderController::handleRazorpayWebhook($pdo, $config);
    } elseif ($route === '/orders/track' && $method === 'GET') {
        OrderController::trackOrder($pdo);
    }
    // Engagement & AI Shopping Assistant
    elseif ($route === '/chat' && $method === 'POST') {
        ChatController::handleMessage($pdo, $config);
    } elseif ($route === '/newsletter' && $method === 'POST') {
        EngagementController::subscribeNewsletter($pdo);
    } elseif ($route === '/contact' && $method === 'POST') {
        EngagementController::submitContact($pdo);
    }
    // Auth (Customer Email OTP Registration & Login)
    elseif ($route === '/auth/send-otp' && $method === 'POST') {
        AuthController::sendRegisterOtp($pdo, $config);
    } elseif ($route === '/auth/verify-otp' && $method === 'POST') {
        AuthController::verifyRegisterOtp($pdo, $config);
    } elseif ($route === '/auth/register' && $method === 'POST') {
        AuthController::register($pdo, $config);
    } elseif ($route === '/auth/login' && $method === 'POST') {
        AuthController::login($pdo, $config);
    } elseif ($route === '/auth/me' && $method === 'GET') {
        AuthController::me($pdo, $config);
    } elseif ($route === '/auth/change-password' && $method === 'POST') {
        AuthController::changePassword($pdo, $config);
    }
    // Admin
    elseif ($route === '/admin/dashboard' && $method === 'GET') {
        AdminController::dashboard($pdo, $config);
    } elseif ($route === '/admin/products' && $method === 'GET') {
        AdminController::listProducts($pdo, $config);
    } elseif ($route === '/admin/products' && $method === 'POST') {
        AdminController::saveProduct($pdo, $config, null);
    } elseif (preg_match('#^/admin/products/(\d+)$#', $route, $m) && $method === 'PUT') {
        AdminController::saveProduct($pdo, $config, (int)$m[1]);
    } elseif (preg_match('#^/admin/products/(\d+)$#', $route, $m) && $method === 'DELETE') {
        AdminController::deleteProduct($pdo, $config, (int)$m[1]);
    } elseif ($route === '/admin/collections' && $method === 'GET') {
        AdminController::listCollections($pdo, $config);
    } elseif ($route === '/admin/collections' && $method === 'POST') {
        AdminController::saveCollection($pdo, $config, null);
    } elseif (preg_match('#^/admin/collections/(\d+)$#', $route, $m) && $method === 'PUT') {
        AdminController::saveCollection($pdo, $config, (int)$m[1]);
    } elseif (preg_match('#^/admin/collections/(\d+)$#', $route, $m) && $method === 'DELETE') {
        AdminController::deleteCollection($pdo, $config, (int)$m[1]);
    } elseif ($route === '/admin/categories' && $method === 'GET') {
        AdminController::listCategories($pdo, $config);
    } elseif ($route === '/admin/categories' && $method === 'POST') {
        AdminController::saveCategory($pdo, $config, null);
    } elseif (preg_match('#^/admin/categories/(\d+)$#', $route, $m) && $method === 'PUT') {
        AdminController::saveCategory($pdo, $config, (int)$m[1]);
    } elseif (preg_match('#^/admin/categories/(\d+)$#', $route, $m) && $method === 'DELETE') {
        AdminController::deleteCategory($pdo, $config, (int)$m[1]);
    } elseif ($route === '/admin/customers' && $method === 'GET') {
        AdminController::listCustomers($pdo, $config);
    } elseif ($route === '/admin/orders' && $method === 'GET') {
        AdminController::listOrders($pdo, $config);
    } elseif (preg_match('#^/admin/orders/(\d+)$#', $route, $m) && $method === 'PATCH') {
        AdminController::updateOrder($pdo, $config, (int)$m[1]);
    } elseif (preg_match('#^/admin/orders/(\d+)/refund$#', $route, $m) && $method === 'POST') {
        AdminController::refundOrder($pdo, $config, (int)$m[1]);
    } elseif ($route === '/admin/settings' && $method === 'GET') {
        AdminController::getSettings($pdo, $config);
    } elseif ($route === '/admin/settings' && $method === 'PUT') {
        AdminController::saveSettings($pdo, $config);
    } elseif ($route === '/admin/coupons' && $method === 'GET') {
        AdminController::listCoupons($pdo, $config);
    } elseif ($route === '/admin/coupons' && $method === 'POST') {
        AdminController::saveCoupon($pdo, $config);
    } elseif (preg_match('#^/admin/coupons/(\d+)$#', $route, $m) && $method === 'DELETE') {
        AdminController::deleteCoupon($pdo, $config, (int)$m[1]);
    } elseif (preg_match('#^/admin/coupons/(\d+)$#', $route, $m) && $method === 'PATCH') {
        AdminController::toggleCoupon($pdo, $config, (int)$m[1]);
    } elseif ($route === '/admin/engagement' && $method === 'GET') {
        AdminController::listEngagement($pdo, $config);
    } elseif (preg_match('#^/admin/messages/(\d+)$#', $route, $m) && $method === 'PATCH') {
        AdminController::updateMessageStatus($pdo, $config, (int)$m[1]);
    } elseif ($route === '/admin/upload' && $method === 'POST') {
        AdminController::uploadImage($config);
    } else {
        Response::error('Endpoint not found: ' . $method . ' ' . $route, 404);
    }
} catch (PDOException $e) {
    $msg = ($config['app']['env'] ?? 'production') === 'local'
        ? 'Database error: ' . $e->getMessage()
        : 'A database error occurred.';
    Response::error($msg, 500);
} catch (Throwable $e) {
    $msg = ($config['app']['env'] ?? 'production') === 'local'
        ? 'Server error: ' . $e->getMessage()
        : 'An unexpected server error occurred.';
    Response::error($msg, 500);
}
