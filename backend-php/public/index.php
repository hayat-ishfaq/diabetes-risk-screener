<?php
declare(strict_types=1);

use Screener\Api;
use Screener\ApiError;
use Screener\Cors;
use Screener\Model;

require dirname(__DIR__).'/vendor/autoload.php';
header('Content-Type: application/json');
header('Cache-Control: no-store');

$cors = Cors::fromEnv(getenv('ALLOWED_ORIGINS'));
$origin = (string)($_SERVER['HTTP_ORIGIN'] ?? '');
foreach ($cors->headers($origin, ($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') as $name => $value) {
    header($name.': '.$value);
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    // Preflight: answered here, never reaches the API. Disallowed origins get no CORS headers.
    http_response_code($cors->isAllowed($origin) ? 204 : 403);
    exit;
}

try {
    $path = (string)parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    $route = $_SERVER['REQUEST_METHOD'].' '.preg_replace('#^/api/#', '/', $path);
    $body = [];
    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        // Same-origin JSON requests only. Cross-origin browsers cannot set this header without preflight.
        if (($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'Screener'
            || strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') {
            throw new ApiError(403, 'Expected a same-origin JSON request');
        }
        $body = json_decode((string)file_get_contents('php://input'), true);
        if (!is_array($body)) {
            throw new ApiError(400, 'Invalid JSON');
        }
    }
    session_start([
        'use_strict_mode' => 1, 'cookie_httponly' => true, 'cookie_samesite' => 'Strict',
        'cookie_secure' => getenv('COOKIE_SECURE') === '1' || isset($_SERVER['HTTPS'])
    ]);
    $file = getenv('DB_PATH') ?: dirname(__DIR__).'/var/screenings.sqlite';
    if (!is_dir(dirname($file))) {
        mkdir(dirname($file), 0700, true);
    }
    $model = new Model(getenv('ML_URL') ?: 'http://127.0.0.1:5000');
    $api = new Api(new PDO('sqlite:'.$file), $model(...));
    $result = $api->handle($route, $body, $_SESSION);
    if (in_array($route, ['POST /register','POST /login'], true)) {
        session_regenerate_id(true);
    } elseif ($route === 'POST /logout') {
        session_destroy();
    }
    echo json_encode($result, JSON_THROW_ON_ERROR | JSON_PRESERVE_ZERO_FRACTION);
} catch (ApiError $e) {
    http_response_code($e->getCode());
    echo json_encode(['error' => $e->getMessage()]);
} catch (Throwable $e) {
    http_response_code(500);
    error_log($e->getMessage());
    echo json_encode(['error' => 'Internal server error']);
}
