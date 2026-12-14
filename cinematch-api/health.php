<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

try {
    db()->query('SELECT 1')->fetchColumn();
    json_response([
        'success' => true,
        'status' => 'ok',
        'database' => 'connected',
        'cloudinary' => cloudinary_is_configured() ? 'configured' : 'not_configured',
    ]);
} catch (Throwable $e) {
    error_log('[CineMatch Health] DB check failed: ' . $e->getMessage());
    json_response(['success' => false, 'status' => 'error', 'database' => 'disconnected'], 503);
}
