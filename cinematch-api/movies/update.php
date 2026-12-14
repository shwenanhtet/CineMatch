<?php
declare(strict_types=1);
require_once __DIR__ . '/../bootstrap.php';
require_admin();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    json_response(['success' => false, 'message' => 'Method not allowed.'], 405);
}

$d = input();
$id = (int)($d['movie_id'] ?? 0);
if ($id < 1) {
    json_response(['success' => false, 'message' => 'Movie not found.'], 404);
}

$stmtExisting = db()->prepare('SELECT movie_id, poster_url, poster_public_id FROM movies WHERE movie_id=?');
$stmtExisting->execute([$id]);
$existing = $stmtExisting->fetch();
if (!$existing) {
    json_response(['success' => false, 'message' => 'Movie not found.'], 404);
}

$oldPublicId = trim((string)($existing['poster_public_id'] ?? ''));
$newPublicId = $oldPublicId;
$posterChanged = false;

$fields = ['title', 'genre', 'release_year', 'runtime', 'director', 'cast_list', 'plot', 'poster_url', 'trailer_url', 'trending'];
$sets = [];
$vals = [];

foreach ($fields as $f) {
    if (!array_key_exists($f, $d)) {
        continue;
    }

    if ($f === 'poster_url') {
        $poster = clean_string($d['poster_url'] ?? '', 1000);
        $providedPublicId = array_key_exists('poster_public_id', $d)
            ? clean_string($d['poster_public_id'] ?? '', 300)
            : '';

        if ($poster === '') {
            $newPublicId = '';
            $posterChanged = true;
            $sets[] = 'poster_url=?';
            $vals[] = '';
            $sets[] = 'poster_public_id=?';
            $vals[] = null;
        } elseif ($poster !== (string)($existing['poster_url'] ?? '') && !cloudinary_is_cloudinary_url($poster) && cloudinary_is_configured()) {
            try {
                $uploaded = cloudinary_upload_url($poster, "movie_{$id}_" . bin2hex(random_bytes(4)), false);
                $poster = $uploaded['secure_url'];
                $newPublicId = $uploaded['public_id'];
                $posterChanged = true;
            } catch (Throwable $e) {
                json_response(['success' => false, 'message' => 'Unable to store poster image in Cloudinary: ' . $e->getMessage()], 422);
            }
            $sets[] = 'poster_url=?';
            $vals[] = $poster;
            $sets[] = 'poster_public_id=?';
            $vals[] = $newPublicId;
        } else {
            $posterChanged = ($poster !== (string)($existing['poster_url'] ?? ''));
            if ($providedPublicId !== '') {
                $newPublicId = $providedPublicId;
            } elseif ($posterChanged) {
                $newPublicId = cloudinary_extract_public_id($poster) ?? '';
            } else {
                $newPublicId = $oldPublicId;
            }
            $sets[] = 'poster_url=?';
            $vals[] = $poster;
            $sets[] = 'poster_public_id=?';
            $vals[] = $newPublicId !== '' ? $newPublicId : null;
        }
        continue;
    }

    $sets[] = "$f=?";
    $vals[] = in_array($f, ['release_year', 'runtime'], true)
        ? (int)$d[$f]
        : ($f === 'trending' ? (!empty($d[$f]) ? 'true' : 'false') : clean_string($d[$f], 5000));
}

if (!$sets) {
    json_response(['success' => false, 'message' => 'No changes supplied.'], 422);
}

$vals[] = $id;
$s = db()->prepare('UPDATE movies SET ' . implode(',', $sets) . ' WHERE movie_id=?');
$s->execute($vals);

if ($posterChanged && $oldPublicId !== '' && $oldPublicId !== $newPublicId && cloudinary_is_configured()) {
    cloudinary_delete($oldPublicId);
}

json_response(['success' => true, 'message' => 'Movie updated successfully.']);
