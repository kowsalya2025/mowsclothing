<?php
/**
 * Standard JSON HTTP response and CORS helper.
 */
class Response
{
    public static function sendCorsHeaders(array $allowedOrigins): void
    {
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '*';
        if (in_array('*', $allowedOrigins, true)) {
            header('Access-Control-Allow-Origin: *');
        } elseif (in_array($origin, $allowedOrigins, true)) {
            header('Access-Control-Allow-Origin: ' . $origin);
            header('Vary: Origin');
        }

        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
        header('Access-Control-Max-Age: 86400');
    }

    public static function json(mixed $data, int $statusCode = 200): never
    {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function error(string $message, int $statusCode = 400, array $details = []): never
    {
        $payload = ['ok' => false, 'error' => $message];
        if (!empty($details)) {
            $payload['details'] = $details;
        }
        self::json($payload, $statusCode);
    }

    public static function success(mixed $data = null, int $statusCode = 200): never
    {
        self::json(['ok' => true, 'data' => $data], $statusCode);
    }
}
