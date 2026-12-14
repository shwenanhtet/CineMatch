<?php
declare(strict_types=1);

/**
 * Supabase PostgreSQL connection helper via PDO (pdo_pgsql).
 *
 * Configure either DATABASE_URL (standard Supabase pooler connection URI)
 * or individual DB_HOST / DB_PORT / DB_NAME / DB_USER / DB_PASS / DB_SSLMODE
 * environment variables.
 */
function db_config(): array {
    $databaseUrl = getenv('DATABASE_URL') ?: '';
    if ($databaseUrl !== '') {
        $parts = parse_url($databaseUrl);
        if (is_array($parts) && !empty($parts['host'])) {
            $query = [];
            if (!empty($parts['query'])) {
                parse_str($parts['query'], $query);
            }
            return [
                'host' => $parts['host'],
                'port' => (string)($parts['port'] ?? '5432'),
                'name' => isset($parts['path']) ? ltrim($parts['path'], '/') : 'postgres',
                'user' => isset($parts['user']) ? rawurldecode($parts['user']) : 'postgres',
                'pass' => isset($parts['pass']) ? rawurldecode($parts['pass']) : '',
                'sslmode' => (string)($query['sslmode'] ?? (getenv('DB_SSLMODE') ?: 'require')),
            ];
        }
    }

    return [
        'host' => getenv('DB_HOST') ?: '127.0.0.1',
        'port' => getenv('DB_PORT') ?: '5432',
        'name' => getenv('DB_NAME') ?: 'postgres',
        'user' => getenv('DB_USER') ?: 'postgres',
        'pass' => getenv('DB_PASS') !== false ? getenv('DB_PASS') : '',
        'sslmode' => getenv('DB_SSLMODE') ?: 'require',
    ];
}

function db(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $cfg = db_config();
    $emulateEnv = getenv('DB_EMULATE_PREPARES');
    // Supavisor transaction pooler (port 6543) does not support server-side prepared statements.
    $emulatePrepares = $emulateEnv !== false
        ? in_array(strtolower($emulateEnv), ['1', 'true', 'yes'], true)
        : ((string)$cfg['port'] === '6543');

    $dsn = sprintf(
        'pgsql:host=%s;port=%s;dbname=%s;sslmode=%s',
        $cfg['host'],
        $cfg['port'],
        $cfg['name'],
        $cfg['sslmode']
    );

    try {
        $pdo = new PDO(
            $dsn,
            $cfg['user'],
            $cfg['pass'],
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => $emulatePrepares,
            ]
        );
        return $pdo;
    } catch (Throwable $e) {
        error_log('[CineMatch DB] Connection failed: ' . $e->getMessage());
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode([
            'success' => false,
            'message' => 'Database connection failed. Please check your Supabase PostgreSQL configuration.',
        ]);
        exit;
    }
}
