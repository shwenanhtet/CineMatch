<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('CLI only.');
}

/**
 * Load key=value pairs from .env if not already present in the process environment.
 */
function load_dotenv_file(string $path): void {
    if (!is_file($path) || !is_readable($path)) {
        return;
    }
    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if (!is_array($lines)) {
        return;
    }
    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#')) {
            continue;
        }
        $eq = strpos($line, '=');
        if ($eq === false) {
            continue;
        }
        $key = trim(substr($line, 0, $eq));
        $val = trim(substr($line, $eq + 1));
        if ($key !== '' && getenv($key) === false) {
            putenv($key . '=' . $val);
            $_ENV[$key] = $val;
        }
    }
}

load_dotenv_file(dirname(__DIR__, 2) . '/.env');

require_once __DIR__ . '/../database.php';
require_once __DIR__ . '/../cloudinary.php';

$force = in_array('--force', $argv, true);
$dryRun = in_array('--dry-run', $argv, true);
$limit = 0;
foreach ($argv as $arg) {
    if (str_starts_with($arg, '--limit=')) {
        $limit = max(0, (int)substr($arg, 8));
    }
}

if (!cloudinary_is_configured()) {
    fwrite(STDERR, "Error: Cloudinary credentials are not set. Configure CLOUDINARY_URL or CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET.\n");
    exit(1);
}

$cfg = cloudinary_config();
fwrite(STDOUT, sprintf(
    "Seeding movie posters to Cloudinary cloud '%s' (folder: '%s', force=%s, dry_run=%s)...\n",
    $cfg['cloud_name'],
    $cfg['folder'],
    $force ? 'true' : 'false',
    $dryRun ? 'true' : 'false'
));

$pdo = db();
$sql = 'SELECT movie_id, title, poster_url, poster_public_id FROM movies ORDER BY movie_id ASC';
if ($limit > 0) {
    $sql .= ' LIMIT ' . $limit;
}
$movies = $pdo->query($sql)->fetchAll();
$total = count($movies);

$uploaded = 0;
$skipped = 0;
$failed = 0;

$updateStmt = $pdo->prepare('UPDATE movies SET poster_url = ?, poster_public_id = ? WHERE movie_id = ?');

foreach ($movies as $idx => $m) {
    $n = $idx + 1;
    $id = (int)$m['movie_id'];
    $title = (string)$m['title'];
    $url = trim((string)($m['poster_url'] ?? ''));
    $existingPublicId = trim((string)($m['poster_public_id'] ?? ''));

    if ($url === '') {
        $skipped++;
        fwrite(STDOUT, "[{$n}/{$total}] SKIP  #{$id} {$title} (empty poster_url)\n");
        continue;
    }

    if (!$force && cloudinary_is_cloudinary_url($url) && $existingPublicId !== '') {
        $skipped++;
        fwrite(STDOUT, "[{$n}/{$total}] SKIP  #{$id} {$title} (already on Cloudinary)\n");
        continue;
    }

    if ($dryRun) {
        fwrite(STDOUT, "[{$n}/{$total}] DRY   #{$id} {$title} <- {$url}\n");
        continue;
    }

    try {
        $res = cloudinary_upload_url($url, "movie_{$id}", true);
        if ($res['secure_url'] === '' || $res['public_id'] === '') {
            throw new RuntimeException('Empty response from Cloudinary.');
        }
        $updateStmt->execute([$res['secure_url'], $res['public_id'], $id]);
        $uploaded++;
        fwrite(STDOUT, "[{$n}/{$total}] OK    #{$id} {$title} -> {$res['secure_url']}\n");
    } catch (Throwable $e) {
        $failed++;
        fwrite(STDERR, "[{$n}/{$total}] FAIL  #{$id} {$title}: {$e->getMessage()}\n");
    }
}

fwrite(STDOUT, "\nDone! total={$total}, uploaded={$uploaded}, skipped={$skipped}, failed={$failed}\n");
exit($failed > 0 ? 1 : 0);
