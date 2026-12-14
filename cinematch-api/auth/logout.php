<?php
declare(strict_types=1);
require_once __DIR__ . '/../bootstrap.php';

$_SESSION = [];
if (ini_get('session.use_cookies')) {
    $p = session_get_cookie_params();
    setcookie(session_name(), '', [
        'expires' => time() - 42000,
        'path' => $p['path'] ?: '/',
        'domain' => $p['domain'] ?: '',
        'secure' => (bool)$p['secure'],
        'httponly' => (bool)$p['httponly'],
        'samesite' => $p['samesite'] ?: 'Lax',
    ]);
}
session_destroy();
json_response(['success' => true, 'message' => 'Logged out successfully.']);
