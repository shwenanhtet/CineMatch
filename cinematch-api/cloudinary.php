<?php
declare(strict_types=1);

/**
 * Cloudinary REST API helper (signed uploads and asset deletion via cURL, no SDK dependency).
 *
 * Configure via CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>
 * or individual CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET env vars.
 */
function cloudinary_config(): ?array {
    $cloudName = '';
    $apiKey = '';
    $apiSecret = '';

    $url = env_value('CLOUDINARY_URL', '') ?? '';
    if ($url !== '') {
        $parts = parse_url($url);
        if (is_array($parts) && strtolower((string)($parts['scheme'] ?? '')) === 'cloudinary') {
            $cloudName = trim((string)($parts['host'] ?? ''));
            $apiKey = isset($parts['user']) ? rawurldecode($parts['user']) : '';
            $apiSecret = isset($parts['pass']) ? rawurldecode($parts['pass']) : '';
        }
    }

    if ($cloudName === '') $cloudName = env_value('CLOUDINARY_CLOUD_NAME', '') ?? '';
    if ($apiKey === '') $apiKey = env_value('CLOUDINARY_API_KEY', '') ?? '';
    if ($apiSecret === '') $apiSecret = env_value('CLOUDINARY_API_SECRET', '') ?? '';

    if ($cloudName === '' || $apiKey === '' || $apiSecret === '') {
        return null;
    }

    $folder = trim((string)(env_value('CLOUDINARY_FOLDER', 'cinematch/posters') ?: 'cinematch/posters'), '/');

    return [
        'cloud_name' => $cloudName,
        'api_key' => $apiKey,
        'api_secret' => $apiSecret,
        'folder' => $folder !== '' ? $folder : 'cinematch/posters',
    ];
}

function cloudinary_is_configured(): bool {
    return cloudinary_config() !== null;
}

function cloudinary_is_cloudinary_url(string $url): bool {
    $host = strtolower((string)(parse_url(trim($url), PHP_URL_HOST) ?? ''));
    return $host === 'res.cloudinary.com' || str_ends_with($host, '.res.cloudinary.com');
}

function cloudinary_extract_public_id(string $url): ?string {
    $parts = parse_url(trim($url));
    if (!is_array($parts)) return null;
    $host = strtolower((string)($parts['host'] ?? ''));
    if ($host !== 'res.cloudinary.com' && !str_ends_with($host, '.res.cloudinary.com')) {
        return null;
    }
    $path = (string)($parts['path'] ?? '');
    if (!preg_match('#/image/upload/(?:[^/]+/)*?v\d+/(.+?)(?:\.[A-Za-z0-9]+)?$#', $path, $m)) {
        return null;
    }
    return rawurldecode($m[1]);
}

function cloudinary_sign(array $params, string $apiSecret): string {
    $signable = [];
    foreach ($params as $k => $v) {
        if ($v === null || $v === '' || in_array($k, ['file', 'api_key', 'resource_type', 'signature'], true)) {
            continue;
        }
        $signable[$k] = (string)$v;
    }
    ksort($signable, SORT_STRING);
    $pairs = [];
    foreach ($signable as $k => $v) {
        $pairs[] = $k . '=' . $v;
    }
    return sha1(implode('&', $pairs) . $apiSecret);
}

function cloudinary_request(string $endpoint, array $postFields): array {
    $ch = curl_init($endpoint);
    if ($ch === false) {
        throw new RuntimeException('Failed to initialize HTTP client for Cloudinary.');
    }
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => $postFields,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 30,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_SSL_VERIFYPEER => true,
    ]);
    $raw = curl_exec($ch);
    $errno = curl_errno($ch);
    $err = curl_error($ch);
    $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($raw === false || $errno !== 0) {
        throw new RuntimeException('Cloudinary request failed: ' . ($err ?: 'network error'));
    }

    $data = json_decode($raw, true);
    if (!is_array($data)) {
        throw new RuntimeException("Invalid response from Cloudinary (HTTP {$status}).");
    }
    if ($status >= 400 || !empty($data['error'])) {
        $msg = (string)($data['error']['message'] ?? "Cloudinary returned HTTP {$status}.");
        throw new RuntimeException($msg);
    }
    return $data;
}

function cloudinary_validate_public_http_url(string $url): string {
    $url = trim($url);
    if ($url === '' || !filter_var($url, FILTER_VALIDATE_URL)) {
        throw new InvalidArgumentException('Invalid image URL.');
    }
    $parts = parse_url($url);
    $scheme = strtolower((string)($parts['scheme'] ?? ''));
    $host = strtolower((string)($parts['host'] ?? ''));
    if (!in_array($scheme, ['http', 'https'], true) || $host === '') {
        throw new InvalidArgumentException('Image URL must use HTTP or HTTPS.');
    }
    if ($host === 'localhost' || str_ends_with($host, '.local') || str_ends_with($host, '.internal')) {
        throw new InvalidArgumentException('Local or internal image URLs are not allowed.');
    }
    if (filter_var($host, FILTER_VALIDATE_IP)) {
        if (!filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
            throw new InvalidArgumentException('Private IP image URLs are not allowed.');
        }
    } else {
        $ips = @gethostbynamel($host);
        if (is_array($ips)) {
            foreach ($ips as $ip) {
                if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                    throw new InvalidArgumentException('Image URL resolves to a restricted network address.');
                }
            }
        }
    }
    return $url;
}

function cloudinary_allowed_mimes(): array {
    return [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
        'image/avif' => 'avif',
    ];
}

function cloudinary_upload_file(
    string $filePath,
    string $mimeType,
    string $originalName = 'poster.jpg',
    ?string $publicId = null,
    bool $overwrite = true
): array {
    $cfg = cloudinary_config();
    if ($cfg === null) {
        throw new RuntimeException('Cloudinary credentials are not configured.');
    }
    if (!is_file($filePath) || !is_readable($filePath)) {
        throw new RuntimeException('Uploaded image file is unreadable.');
    }

    $params = [
        'folder' => $cfg['folder'],
        'overwrite' => $overwrite ? 'true' : 'false',
        'timestamp' => (string)time(),
        'unique_filename' => $publicId !== null ? 'false' : 'true',
    ];
    if ($publicId !== null && $publicId !== '') {
        $params['public_id'] = $publicId;
    }

    $params['signature'] = cloudinary_sign($params, $cfg['api_secret']);
    $params['api_key'] = $cfg['api_key'];
    $params['file'] = new CURLFile($filePath, $mimeType, $originalName);

    $endpoint = sprintf('https://api.cloudinary.com/v1_1/%s/image/upload', rawurlencode($cfg['cloud_name']));
    $res = cloudinary_request($endpoint, $params);

    return [
        'secure_url' => (string)($res['secure_url'] ?? ''),
        'public_id' => (string)($res['public_id'] ?? ''),
    ];
}

function cloudinary_upload_url(string $imageUrl, ?string $publicId = null, bool $overwrite = true): array {
    $cfg = cloudinary_config();
    if ($cfg === null) {
        throw new RuntimeException('Cloudinary credentials are not configured.');
    }
    $validUrl = cloudinary_validate_public_http_url($imageUrl);

    $params = [
        'folder' => $cfg['folder'],
        'overwrite' => $overwrite ? 'true' : 'false',
        'timestamp' => (string)time(),
        'unique_filename' => $publicId !== null ? 'false' : 'true',
    ];
    if ($publicId !== null && $publicId !== '') {
        $params['public_id'] = $publicId;
    }

    $params['signature'] = cloudinary_sign($params, $cfg['api_secret']);
    $params['api_key'] = $cfg['api_key'];
    $params['file'] = $validUrl;

    $endpoint = sprintf('https://api.cloudinary.com/v1_1/%s/image/upload', rawurlencode($cfg['cloud_name']));

    try {
        $res = cloudinary_request($endpoint, $params);
        return [
            'secure_url' => (string)($res['secure_url'] ?? ''),
            'public_id' => (string)($res['public_id'] ?? ''),
        ];
    } catch (RuntimeException $remoteErr) {
        // Some image hosts block server-side fetch from Cloudinary; fall back to downloading locally first.
        return cloudinary_download_and_upload($validUrl, $publicId, $overwrite, $remoteErr->getMessage());
    }
}

function cloudinary_download_and_upload(
    string $url,
    ?string $publicId,
    bool $overwrite,
    string $priorError
): array {
    $tmp = tempnam(sys_get_temp_dir(), 'cm_poster_');
    if ($tmp === false) {
        throw new RuntimeException($priorError);
    }

    try {
        $fp = fopen($tmp, 'wb');
        if ($fp === false) {
            throw new RuntimeException($priorError);
        }
        $ch = curl_init($url);
        if ($ch === false) {
            fclose($fp);
            throw new RuntimeException($priorError);
        }
        curl_setopt_array($ch, [
            CURLOPT_FILE => $fp,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_PROTOCOLS => CURLPROTO_HTTP | CURLPROTO_HTTPS,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_USERAGENT => 'CineMatch/1.0',
            CURLOPT_SSL_VERIFYPEER => true,
        ]);
        $ok = curl_exec($ch);
        $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        fclose($fp);

        if (!$ok || $status < 200 || $status >= 300) {
            throw new RuntimeException($priorError);
        }
        $size = filesize($tmp);
        if ($size === false || $size === 0 || $size > 10 * 1024 * 1024) {
            throw new RuntimeException('Downloaded image is empty or exceeds 10 MB.');
        }

        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mime = $finfo ? (string)finfo_file($finfo, $tmp) : '';
        if ($finfo) finfo_close($finfo);

        $allowed = cloudinary_allowed_mimes();
        if (!isset($allowed[$mime])) {
            throw new RuntimeException('URL does not point to a supported image (JPEG, PNG, WebP, GIF, AVIF).');
        }

        return cloudinary_upload_file($tmp, $mime, 'poster.' . $allowed[$mime], $publicId, $overwrite);
    } finally {
        @unlink($tmp);
    }
}

function cloudinary_delete(string $publicId): bool {
    $publicId = trim($publicId);
    if ($publicId === '') return false;
    $cfg = cloudinary_config();
    if ($cfg === null) return false;

    $params = [
        'invalidate' => 'true',
        'public_id' => $publicId,
        'timestamp' => (string)time(),
    ];
    $params['signature'] = cloudinary_sign($params, $cfg['api_secret']);
    $params['api_key'] = $cfg['api_key'];

    $endpoint = sprintf('https://api.cloudinary.com/v1_1/%s/image/destroy', rawurlencode($cfg['cloud_name']));
    try {
        $res = cloudinary_request($endpoint, $params);
        $result = strtolower((string)($res['result'] ?? ''));
        return $result === 'ok' || $result === 'not found';
    } catch (Throwable $e) {
        error_log('[CineMatch Cloudinary] Delete failed for ' . $publicId . ': ' . $e->getMessage());
        return false;
    }
}
