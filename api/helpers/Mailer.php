<?php
/**
 * Server-side Email / SMTP OTP mailer.
 * Supports SMTP (STARTTLS / SSL via env vars SMTP_HOST, SMTP_PORT, SMTP_USER,
 * SMTP_PASS, SMTP_FROM_EMAIL, SMTP_FROM_NAME) or PHP mail() fallback.
 */
class Mailer
{
    public static function isSmtpConfigured(): bool
    {
        return (string)Env::get('SMTP_HOST', '') !== ''
            && (string)Env::get('SMTP_USER', '') !== ''
            && (string)Env::get('SMTP_PASS', '') !== '';
    }

    public static function sendOtpEmail(string $toEmail, string $name, string $otp): array
    {
        $fromEmail = Env::get('SMTP_FROM_EMAIL') ?: (Env::get('SMTP_USER') ?: 'no-reply@mowskids.com');
        $fromName = Env::get('SMTP_FROM_NAME', 'MOWS Kids Clothing');
        $subject = "Your MOWS Verification Code: {$otp}";
        $safeName = htmlspecialchars($name !== '' ? $name : 'Parent', ENT_QUOTES, 'UTF-8');

        $htmlBody = "<div style=\"font-family:Arial,sans-serif;background:#FFF9EB;padding:24px;color:#09226C;\">"
            . "<div style=\"max-width:480px;margin:0 auto;background:#FFFFFF;border-radius:16px;padding:24px;border:1px solid #e5e7eb;\">"
            . "<h2 style=\"margin:0 0 8px;color:#09226C;\">MOWS Kids Clothing</h2>"
            . "<p style=\"font-size:14px;line-height:1.5;\">Hi {$safeName},</p>"
            . "<p style=\"font-size:14px;line-height:1.5;\">Use this 6-digit OTP to verify your email and complete your MOWS account registration:</p>"
            . "<div style=\"margin:18px 0;padding:14px;background:#FFF4D6;border-radius:12px;text-align:center;font-size:28px;font-weight:bold;letter-spacing:6px;color:#09226C;\">{$otp}</div>"
            . "<p style=\"font-size:12px;color:#475569;\">This code expires in 10 minutes. If you did not request this, you can safely ignore this email.</p>"
            . "</div></div>";

        if (self::isSmtpConfigured()) {
            $ok = self::sendViaSmtp(
                $toEmail,
                $fromEmail,
                $fromName,
                $subject,
                $htmlBody
            );
            return ['sent' => $ok, 'channel' => 'smtp'];
        }

        // Optional native PHP mail() when configured on live GoDaddy cPanel hosting
        if (function_exists('mail') && (string)Env::get('APP_ENABLE_PHP_MAIL', '') === '1') {
            $headers = "MIME-Version: 1.0\r\n"
                . "Content-type:text/html;charset=UTF-8\r\n"
                . "From: {$fromName} <{$fromEmail}>\r\n";
            $ok = @mail($toEmail, $subject, $htmlBody, $headers);
            if ($ok) {
                return ['sent' => true, 'channel' => 'php_mail'];
            }
        }

        return ['sent' => false, 'channel' => 'unconfigured'];
    }

    private static function sendViaSmtp(
        string $to,
        string $fromEmail,
        string $fromName,
        string $subject,
        string $htmlBody
    ): bool {
        $host = (string)Env::get('SMTP_HOST', '');
        $port = (int)Env::get('SMTP_PORT', '587');
        $user = (string)Env::get('SMTP_USER', '');
        $pass = (string)Env::get('SMTP_PASS', '');

        $prefix = $port === 465 ? 'ssl://' : '';
        $fp = @fsockopen($prefix . $host, $port, $errno, $errstr, 12);
        if (!$fp) {
            return false;
        }
        stream_set_timeout($fp, 12);

        $read = function () use ($fp): string {
            $out = '';
            while (($line = fgets($fp, 515)) !== false) {
                $out .= $line;
                if (isset($line[3]) && $line[3] === ' ') {
                    break;
                }
            }
            return $out;
        };
        $cmd = function (string $command, array $expectCodes) use ($fp, $read): bool {
            fwrite($fp, $command . "\r\n");
            $resp = $read();
            $code = (int)substr(trim($resp), 0, 3);
            return in_array($code, $expectCodes, true);
        };

        $greet = $read();
        if ((int)substr($greet, 0, 3) !== 220) {
            fclose($fp);
            return false;
        }

        $rawHost = explode(':', (string)($_SERVER['HTTP_HOST'] ?? 'localhost'))[0];
        $ehloHost = preg_replace('/[^a-zA-Z0-9.-]/', '', $rawHost) ?: 'localhost';
        if (!$cmd("EHLO {$ehloHost}", [250])) {
            fclose($fp);
            return false;
        }

        if ($port !== 465) {
            if ($cmd('STARTTLS', [220])) {
                if (!@stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                    fclose($fp);
                    return false;
                }
                if (!$cmd("EHLO {$ehloHost}", [250])) {
                    fclose($fp);
                    return false;
                }
            }
        }

        if (!$cmd('AUTH LOGIN', [334]) ||
            !$cmd(base64_encode($user), [334]) ||
            !$cmd(base64_encode($pass), [235])
        ) {
            fclose($fp);
            return false;
        }

        if (!$cmd("MAIL FROM:<{$fromEmail}>", [250]) ||
            !$cmd("RCPT TO:<{$to}>", [250, 251]) ||
            !$cmd('DATA', [354])
        ) {
            fclose($fp);
            return false;
        }

        $encodedSubject = '=?UTF-8?B?' . base64_encode($subject) . '?=';
        $headers = "Date: " . date('r') . "\r\n"
            . "To: <{$to}>\r\n"
            . "From: {$fromName} <{$fromEmail}>\r\n"
            . "Subject: {$encodedSubject}\r\n"
            . "MIME-Version: 1.0\r\n"
            . "Content-Type: text/html; charset=UTF-8\r\n\r\n";

        // Dot-stuffing per RFC 5321
        $safeBody = str_replace(["\r\n.", "\n."], ["\r\n..", "\n.."], $htmlBody);
        $sent = $cmd($headers . $safeBody . "\r\n.", [250]);
        $cmd('QUIT', [221, 250]);
        fclose($fp);
        return $sent;
    }
}
