<?php
/**
 * Newsletter subscription (MOWS Style Club) and Contact Us endpoints.
 */
class EngagementController
{
    public static function subscribeNewsletter(PDO $pdo): void
    {
        $data = Validator::jsonInput();
        Validator::requireFields($data, ['email']);

        $email = strtolower(Validator::cleanString($data['email'], 180));
        if (!Validator::isValidEmail($email)) {
            Response::error('Please enter a valid email address.', 422);
        }

        $consent = !isset($data['consent']) || (bool)$data['consent'];
        if (!$consent) {
            Response::error('Please confirm consent to join the MOWS Style Club.', 422);
        }

        $check = $pdo->prepare('SELECT id FROM newsletter_subscribers WHERE email = ? LIMIT 1');
        $check->execute([$email]);
        if ($check->fetch()) {
            Response::success(['message' => 'You are already subscribed to the MOWS Style Club!']);
        }

        $stmt = $pdo->prepare('INSERT INTO newsletter_subscribers (email, consent_given) VALUES (?, 1)');
        $stmt->execute([$email]);

        Response::success(['message' => 'Welcome to the MOWS Style Club! Watch your inbox for new drops.'], 201);
    }

    public static function submitContact(PDO $pdo): void
    {
        $data = Validator::jsonInput();
        Validator::requireFields($data, ['name', 'email', 'message']);

        $name = Validator::cleanString($data['name'], 120);
        $email = strtolower(Validator::cleanString($data['email'], 180));
        $phone = Validator::cleanString($data['phone'] ?? '', 20);
        $subject = Validator::cleanString($data['subject'] ?? 'General Enquiry', 180);
        $message = Validator::cleanString($data['message'], 2000);

        if (!Validator::isValidEmail($email)) {
            Response::error('Please provide a valid email address.', 422);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO contact_messages (name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?)'
        );
        $stmt->execute([$name, $email, $phone ?: null, $subject, $message]);

        Response::success([
            'message' => 'Thank you for reaching out! Our customer care team will reply shortly.',
        ], 201);
    }
}
