<?php
declare(strict_types=1);
require_once __DIR__ . '/../bootstrap.php';
require_admin();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    json_response(['success' => false, 'message' => 'Method not allowed.'], 405);
}

$d = input();
$title = clean_string($d['title'] ?? '', 200);
$genre = clean_string($d['genre'] ?? '', 200);
$year = (int)($d['release_year'] ?? 0);
$runtime = (int)($d['runtime'] ?? 0);
$director = clean_string($d['director'] ?? '', 200);
$cast = clean_string($d['cast_list'] ?? '', 1000);
$plot = clean_string($d['plot'] ?? '', 5000);
$poster = clean_string($d['poster_url'] ?? '', 1000);
$posterPublicId = clean_string($d['poster_public_id'] ?? '', 300);
$trailer = clean_string($d['trailer_url'] ?? '', 1000);
$trending = !empty($d['trending']) ? 'true' : 'false';

if ($title === '' || $genre === '' || $year < 1888 || $runtime < 1 || $director === '' || $plot === '') {
    json_response(['success' => false, 'message' => 'Please complete all required movie fields.'], 422);
}

if ($poster === '') {
    $posterPublicId = null;
} elseif (!cloudinary_is_cloudinary_url($poster) && cloudinary_is_configured()) {
    try {
        $uploaded = cloudinary_upload_url($poster, 'poster_' . time() . '_' . bin2hex(random_bytes(4)), false);
        $poster = $uploaded['secure_url'];
        $posterPublicId = $uploaded['public_id'];
    } catch (Throwable $e) {
        json_response(['success' => false, 'message' => 'Unable to store poster image in Cloudinary: ' . $e->getMessage()], 422);
    }
} else {
    $posterPublicId = $posterPublicId !== '' ? $posterPublicId : cloudinary_extract_public_id($poster);
}

$s = db()->prepare(
    'INSERT INTO movies(title,genre,release_year,runtime,director,cast_list,plot,poster_url,poster_public_id,trailer_url,trending) VALUES(?,?,?,?,?,?,?,?,?,?,?) RETURNING movie_id'
);
$s->execute([$title, $genre, $year, $runtime, $director, $cast, $plot, $poster, $posterPublicId, $trailer, $trending]);
json_response(['success' => true, 'message' => 'Movie created successfully.', 'movie_id' => (int)$s->fetchColumn()]);
