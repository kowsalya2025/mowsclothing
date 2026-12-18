<?php
/**
 * Stateless HMAC-SHA256 JWT authentication and role guards.
 */
class Auth
{
    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    private static function base64UrlDecode(string $data): string
    {
        $padding = strlen($data) % 4;
        if ($padding > 0) {
            $data .= str_repeat('=', 4 - $padding);
        }
        return base64_decode(strtr($data, '-_', '+/')) ?: '';
    }

    public static function createToken(array $user, array $config): string
    {
        $header = self::base64UrlEncode(json_encode(['typ' => 'JWT', 'alg' => 'HS256']));
        $now = time();
        $payload = self::base64UrlEncode(json_encode([
            'sub' => (int)$user['id'],
            'email' => $user['email'],
            'name' => $user['name'],
            'role' => $user['role'],
            'iat' => $now,
            'exp' => $now + (int)($config['app']['jwt_ttl_seconds'] ?? 604800),
        ]));
        $signature = self::base64UrlEncode(
            hash_hmac('sha256', "$header.$payload", $config['app']['jwt_secret'], true)
        );
        return "$header.$payload.$signature";
    }

    public static function verifyToken(string $token, array $config): ?array
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            return null;
        }

        [$header, $payload, $signature] = $parts;
        $expected = self::base64UrlEncode(
            hash_hmac('sha256', "$header.$payload", $config['app']['jwt_secret'], true)
        );

        if (!hash_equals($expected, $signature)) {
            return null;
        }

        $decoded = json_decode(self::base64UrlDecode($payload), true);
        if (!is_array($decoded) || !isset($decoded['exp']) || $decoded['exp'] < time()) {
            return null;
        }

        return $decoded;
    }

    public static function getBearerToken(): ?string
    {
        $header = $_SERVER['HTTP_AUTHORIZATION']
            ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
            ?? '';

        if (preg_match('/Bearer\s+(.+)$/i', $header, $matches)) {
            return trim($matches[1]);
        }
        return null;
    }

    public static function currentUser(array $config): ?array
    {
        $token = self::getBearerToken();
        if (!$token) {
            return null;
        }
        return self::verifyToken($token, $config);
    }

    public static function requireUser(array $config): array
    {
        $user = self::currentUser($config);
        if (!$user) {
            Response::error('Authentication required.', 401);
        }
        return $user;
    }

    public static function requireAdmin(array $config): array
    {
        $user = self::requireUser($config);
        if (($user['role'] ?? '') !== 'admin') {
            Response::error('Admin access required.', 403);
        }
        return $user;
    }
}
