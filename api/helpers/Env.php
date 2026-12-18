<?php
/**
 * Lightweight backend .env loader so API keys stay strictly on the server
 * via environment variables ($_ENV / getenv) or an untracked project-root .env file.
 */
class Env
{
    private static array $loaded = [];
    private static bool $initialized = false;

    public static function load(?string $envFilePath = null): void
    {
        if (self::$initialized) {
            return;
        }
        self::$initialized = true;

        $path = $envFilePath ?: dirname(__DIR__, 2) . '/.env';
        if (!is_file($path) || !is_readable($path)) {
            return;
        }

        $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if (!is_array($lines)) {
            return;
        }

        foreach ($lines as $rawLine) {
            $line = trim($rawLine);
            if ($line === '' || str_starts_with($line, '#') || str_starts_with($line, ';')) {
                continue;
            }
            if (str_starts_with($line, 'export ')) {
                $line = trim(substr($line, 7));
            }
            $eqPos = strpos($line, '=');
            if ($eqPos === false) {
                continue;
            }

            $key = trim(substr($line, 0, $eqPos));
            $val = trim(substr($line, $eqPos + 1));
            if ($key === '') {
                continue;
            }

            if (
                (str_starts_with($val, '"') && str_ends_with($val, '"')) ||
                (str_starts_with($val, "'") && str_ends_with($val, "'"))
            ) {
                $val = substr($val, 1, -1);
            }

            self::$loaded[$key] = $val;
            if (getenv($key) === false && !isset($_ENV[$key])) {
                $_ENV[$key] = $val;
            }
        }
    }

    public static function get(string $key, ?string $default = null): ?string
    {
        if (!self::$initialized) {
            self::load();
        }
        $serverVal = getenv($key);
        if ($serverVal !== false && $serverVal !== '') {
            return (string)$serverVal;
        }
        if (isset($_ENV[$key]) && $_ENV[$key] !== '') {
            return (string)$_ENV[$key];
        }
        if (isset($_SERVER[$key]) && $_SERVER[$key] !== '') {
            return (string)$_SERVER[$key];
        }
        if (isset(self::$loaded[$key]) && self::$loaded[$key] !== '') {
            return self::$loaded[$key];
        }
        return $default;
    }
}
