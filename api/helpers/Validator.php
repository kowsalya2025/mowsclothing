<?php
/**
 * Request body parsing and field validation helpers.
 */
class Validator
{
    public static function jsonInput(): array
    {
        $raw = file_get_contents('php://input');
        if ($raw === '' || $raw === false) {
            return [];
        }
        $data = json_decode($raw, true);
        if (!is_array($data)) {
            Response::error('Invalid JSON request payload.', 400);
        }
        return $data;
    }

    public static function requireFields(array $data, array $fields): array
    {
        $missing = [];
        foreach ($fields as $field) {
            if (!isset($data[$field]) || (is_string($data[$field]) && trim($data[$field]) === '')) {
                $missing[] = $field;
            }
        }
        if (!empty($missing)) {
            Response::error('Missing required fields: ' . implode(', ', $missing), 422, ['missing' => $missing]);
        }
        return $data;
    }

    public static function cleanString(?string $value, int $maxLength = 500): string
    {
        $trimmed = trim((string)$value);
        if ($maxLength > 0 && mb_strlen($trimmed) > $maxLength) {
            return mb_substr($trimmed, 0, $maxLength);
        }
        return $trimmed;
    }

    public static function slugify(string $text): string
    {
        $text = strtolower(trim($text));
        $text = preg_replace('/[^a-z0-9]+/', '-', $text);
        return trim((string)$text, '-') ?: 'item-' . time();
    }

    public static function isValidEmail(string $email): bool
    {
        return filter_var($email, FILTER_VALIDATE_EMAIL) !== false;
    }

    public static function isValidIndianPhone(string $phone): bool
    {
        $digits = preg_replace('/\D/', '', $phone);
        return strlen($digits) >= 10 && strlen($digits) <= 13;
    }
}
