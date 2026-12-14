<?php
declare(strict_types=1);
require_once __DIR__ . '/database.php';

ini_set('session.cookie_httponly','1');
ini_set('session.cookie_samesite','Lax');
session_start();
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: ' . (getenv('CORS_ORIGIN') ?: 'http://localhost:5173'));
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

function json_response(array $data, int $status=200): never {
    http_response_code($status); echo json_encode($data, JSON_UNESCAPED_SLASHES); exit;
}
function input(): array {
    $raw=file_get_contents('php://input');
    if ($raw==='') return $_POST ?: [];
    $data=json_decode($raw,true);
    return is_array($data)?$data:[];
}
function require_login(): array {
    if (empty($_SESSION['user'])) json_response(['success'=>false,'message'=>'Please log in to continue.'],401);
    return $_SESSION['user'];
}
function require_admin(): array {
    $u=require_login(); if (($u['role']??'user')!=='admin') json_response(['success'=>false,'message'=>'Administrator access required.'],403); return $u;
}
function to_bool(mixed $v): bool {
    if (is_bool($v)) return $v;
    if (is_int($v) || is_float($v)) return $v !== 0;
    if (is_string($v)) return in_array(strtolower(trim($v)), ['1', 't', 'true', 'y', 'yes', 'on'], true);
    return (bool)$v;
}
function clean_string(mixed $v, int $max=1000): string { return mb_substr(trim((string)$v),0,$max); }
function movie_exists(int $id): bool { $s=db()->prepare('SELECT 1 FROM movies WHERE movie_id=?'); $s->execute([$id]); return (bool)$s->fetchColumn(); }
function normalize_movie(array $m): array {
    foreach(['movie_id','release_year','runtime','total_ratings'] as $k) if(isset($m[$k])) $m[$k]=(int)$m[$k];
    $m['average_rating']=(float)($m['average_rating']??0); $m['trending']=to_bool($m['trending']??false);
    if (array_key_exists('in_watchlist', $m)) $m['in_watchlist']=to_bool($m['in_watchlist']);
    if (isset($m['my_rating']) && $m['my_rating']!==null) $m['my_rating']=(float)$m['my_rating'];
    if (isset($m['recommendation_score'])) $m['recommendation_score']=(float)$m['recommendation_score'];
    return $m;
}
