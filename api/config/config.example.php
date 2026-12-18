<?php
/**
 * MOWS Kids Clothing - API Configuration Template
 * Copy this file to config.php and fill in your GoDaddy / local MySQL & payment credentials.
 */
return [
    'db' => [
        'host' => '127.0.0.1',
        'port' => '3306',
        'name' => 'mows_clothing',
        'user' => 'root',
        'pass' => '',
        'charset' => 'utf8mb4',
    ],
    'app' => [
        'env' => 'production', // 'local' or 'production'
        'jwt_secret' => 'CHANGE_THIS_TO_A_LONG_RANDOM_SECRET_KEY_64_CHARS',
        'jwt_ttl_seconds' => 60 * 60 * 24 * 7, // 7 days
        'cors_allowed_origins' => ['*'], // Restrict to ['https://yourdomain.com', 'https://www.yourdomain.com'] in live prod
        'upload_dir' => __DIR__ . '/../../uploads',
        'upload_url_prefix' => '/uploads',
    ],
    'razorpay' => [
        'enabled' => false,
        'key_id' => '',
        'key_secret' => '',
    ],
];
