<?php
/**
 * Safe image upload handler for product, collection, and banner assets.
 */
class Uploader
{
    private const ALLOWED_MIME = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/svg+xml' => 'svg',
    ];

    public static function handleImageUpload(array $file, array $config, string $subdir = 'products'): string
    {
        if (!isset($file['tmp_name']) || ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            Response::error('Image upload failed or no file provided.', 400);
        }

        if (($file['size'] ?? 0) > 15 * 1024 * 1024) {
            Response::error('Image exceeds 15 MB size limit.', 422);
        }

        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($file['tmp_name']);
        if (!isset(self::ALLOWED_MIME[$mime])) {
            Response::error('Unsupported image format. Allowed: JPG, PNG, WebP, SVG.', 422);
        }

        $safeSubdir = preg_replace('/[^a-z0-9_-]/i', '', $subdir) ?: 'products';
        $targetDir = rtrim($config['app']['upload_dir'], '/\\') . DIRECTORY_SEPARATOR . $safeSubdir;
        if (!is_dir($targetDir) && !mkdir($targetDir, 0755, true)) {
            Response::error('Could not create upload directory.', 500);
        }

        $ext = self::ALLOWED_MIME[$mime];
        $filename = date('Ymd_His') . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
        $targetPath = $targetDir . DIRECTORY_SEPARATOR . $filename;

        if (!move_uploaded_file($file['tmp_name'], $targetPath)) {
            Response::error('Failed to save uploaded image.', 500);
        }

        $prefix = rtrim($config['app']['upload_url_prefix'], '/');
        return "$prefix/$safeSubdir/$filename";
    }
}
