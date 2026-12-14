<?php
declare(strict_types=1);
require_once __DIR__ . '/../bootstrap.php';
require_admin();

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    json_response(['success' => false, 'message' => 'Method not allowed.'], 405);
}

if (!cloudinary_is_configured()) {
    json_response([
        'success' => false,
        'message' => 'Cloudinary image storage is not configured on the server.',
    ], 503);
}

$movieId = (int)($_POST['movie_id'] ?? 0);
$suffix = bin2hex(random_bytes(4));
$publicIdPrefix = $movieId > 0 ? "movie_{$movieId}_{$suffix}" : "poster_" . time() . "_{$suffix}";

// Case 1: Multipart file upload
if (!empty($_FILES['poster'])) {
    $file = $_FILES['poster'];
    $err = (int)($file['error'] ?? UPLOAD_ERR_NO_FILE);
    if ($err === UPLOAD_ERR_INI_SIZE || $err === UPLOAD_ERR_FORM_SIZE) {
        json_response(['success' => false, 'message' => 'Poster image exceeds the 10 MB size limit.'], 422);
    }
    if ($err !== UPLOAD_ERR_OK) {
        json_response(['success' => false, 'message' => 'Please select a valid image file to upload.'], 422);
    }

    $size = (int)($file['size'] ?? 0);
    if ($size <= 0 || $size > 10 * 1024 * 1024) {
        json_response(['success' => false, 'message' => 'Poster image must be between 1 byte and 10 MB.'], 422);
    }

    $tmpPath = (string)($file['tmp_name'] ?? '');
    $finfo = finfo_open(FILEINFO_MIME_TYPE);
    $mime = $finfo ? (string)finfo_file($finfo, $tmpPath) : '';
    if ($finfo) finfo_close($finfo);

    $allowed = cloudinary_allowed_mimes();
    if (!isset($allowed[$mime])) {
        json_response([
            'success' => false,
            'message' => 'Unsupported image format. Please upload JPEG, PNG, WebP, GIF, or AVIF.',
        ], 422);
    }

    $originalName = basename((string)($file['name'] ?? ('poster.' . $allowed[$mime])));
    try {
        $uploaded = cloudinary_upload_file($tmpPath, $mime, $originalName, $publicIdPrefix, false);
        json_response([
            'success' => true,
            'message' => 'Poster uploaded to Cloudinary.',
            'poster_url' => $uploaded['secure_url'],
            'poster_public_id' => $uploaded['public_id'],
        ]);
    } catch (Throwable $e) {
        error_log('[CineMatch Cloudinary] Upload failed: ' . $e->getMessage());
        json_response(['success' => false, 'message' => 'Failed to upload poster: ' . $e->getMessage()], 502);
    }
}

// Case 2: Remote URL mirroring to Cloudinary
$d = input();
$movieId = $movieId > 0 ? $movieId : (int)($d['movie_id'] ?? 0);
if ($movieId > 0) {
    $publicIdPrefix = "movie_{$movieId}_{$suffix}";
}
$imageUrl = clean_string($d['image_url'] ?? '', 1000);
if ($imageUrl === '') {
    json_response(['success' => false, 'message' => 'Please provide a poster file or image URL.'], 422);
}

try {
    $uploaded = cloudinary_upload_url($imageUrl, $publicIdPrefix, false);
    json_response([
        'success' => true,
        'message' => 'Poster imported to Cloudinary.',
        'poster_url' => $uploaded['secure_url'],
        'poster_public_id' => $uploaded['public_id'],
    ]);
} catch (InvalidArgumentException $e) {
    json_response(['success' => false, 'message' => $e->getMessage()], 422);
} catch (Throwable $e) {
    error_log('[CineMatch Cloudinary] URL upload failed: ' . $e->getMessage());
    json_response(['success' => false, 'message' => 'Failed to store poster in Cloudinary: ' . $e->getMessage()], 502);
}
