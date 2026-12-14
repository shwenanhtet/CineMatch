<?php
declare(strict_types=1);
require_once __DIR__ . '/../bootstrap.php';
require_admin();

$d = input();
$id = (int)($d['movie_id'] ?? 0);
if ($id < 1) {
    json_response(['success' => false, 'message' => 'Movie not found.'], 404);
}

$stmt = db()->prepare('SELECT poster_public_id FROM movies WHERE movie_id=?');
$stmt->execute([$id]);
$row = $stmt->fetch();
if (!$row) {
    json_response(['success' => false, 'message' => 'Movie not found.'], 404);
}

$s = db()->prepare('DELETE FROM movies WHERE movie_id=?');
$s->execute([$id]);

$publicId = trim((string)($row['poster_public_id'] ?? ''));
if ($publicId !== '' && cloudinary_is_configured()) {
    cloudinary_delete($publicId);
}

json_response(['success' => true, 'message' => 'Movie deleted successfully.']);
