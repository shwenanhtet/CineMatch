<?php
declare(strict_types=1);
require_once __DIR__ . '/database.php';
require_once __DIR__ . '/cloudinary.php';

// Cookie settings: support SameSite=None + Secure for cross-site HTTPS deployments
// (e.g. Cloudflare Workers frontend -> Railway PHP API) while keeping Lax on localhost HTTP.
$rawSameSite = ucfirst(strtolower(env_value('COOKIE_SAMESITE', 'Lax') ?: 'Lax'));
if (!in_array($rawSameSite, ['Lax', 'Strict', 'None'], true)) {
    $rawSameSite = 'Lax';
}
$isHttps = (
    (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ||
    strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https'
);
$cookieSecureEnv = env_value('COOKIE_SECURE');
$cookieSecure = $cookieSecureEnv !== null
    ? in_array(strtolower($cookieSecureEnv), ['1', 'true', 'yes'], true)
    : ($rawSameSite === 'None' || $isHttps);
if ($rawSameSite === 'None') {
    // Browsers reject SameSite=None cookies unless Secure is also true.
    $cookieSecure = true;
}

ini_set('session.cookie_httponly', '1');
ini_set('session.cookie_samesite', $rawSameSite);
ini_set('session.cookie_secure', $cookieSecure ? '1' : '0');
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'domain' => '',
    'secure' => $cookieSecure,
    'httponly' => true,
    'samesite' => $rawSameSite,
]);
session_start();

// CORS: support a single origin or comma-separated list in CORS_ORIGIN, stripping trailing slashes.
$rawCors = env_value('CORS_ORIGIN', 'http://localhost:5173') ?: 'http://localhost:5173';
$allowedOrigins = array_values(array_filter(array_map(
    static fn(string $o): string => rtrim(trim($o), '/'),
    explode(',', $rawCors)
)));
$requestOrigin = rtrim((string)($_SERVER['HTTP_ORIGIN'] ?? ''), '/');
$matchedOrigin = ($requestOrigin !== '' && in_array($requestOrigin, $allowedOrigins, true))
    ? $requestOrigin
    : ($allowedOrigins[0] ?? 'http://localhost:5173');

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: ' . $matchedOrigin);
header('Vary: Origin');
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function json_response(array $data, int $status = 200): never {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_SLASHES);
    exit;
}

function input(): array {
    $raw = file_get_contents('php://input');
    if ($raw === '' || $raw === false) return $_POST ?: [];
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function require_login(): array {
    if (empty($_SESSION['user'])) {
        json_response(['success' => false, 'message' => 'Please log in to continue.'], 401);
    }
    return $_SESSION['user'];
}

function require_admin(): array {
    $u = require_login();
    if (($u['role'] ?? 'user') !== 'admin') {
        json_response(['success' => false, 'message' => 'Administrator access required.'], 403);
    }
    return $u;
}

function to_bool(mixed $v): bool {
    if (is_bool($v)) return $v;
    if (is_int($v) || is_float($v)) return $v !== 0;
    if (is_string($v)) return in_array(strtolower(trim($v)), ['1', 't', 'true', 'y', 'yes', 'on'], true);
    return (bool)$v;
}

function clean_string(mixed $v, int $max = 1000): string {
    return mb_substr(trim((string)$v), 0, $max);
}

function movie_exists(int $id): bool {
    $s = db()->prepare('SELECT 1 FROM movies WHERE movie_id=?');
    $s->execute([$id]);
    return (bool)$s->fetchColumn();
}

function normalize_movie(array $m): array {
    foreach (['movie_id', 'release_year', 'runtime', 'total_ratings'] as $k) {
        if (isset($m[$k])) $m[$k] = (int)$m[$k];
    }
    $m['average_rating'] = (float)($m['average_rating'] ?? 0);
    $m['trending'] = to_bool($m['trending'] ?? false);
    if (array_key_exists('in_watchlist', $m)) $m['in_watchlist'] = to_bool($m['in_watchlist']);
    if (isset($m['my_rating']) && $m['my_rating'] !== null) $m['my_rating'] = (float)$m['my_rating'];
    if (isset($m['recommendation_score'])) $m['recommendation_score'] = (float)$m['recommendation_score'];
    return $m;
}
