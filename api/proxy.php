<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: private, no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('Expires: 0');
header('Vary: Cookie');
header('CDN-Cache-Control: no-store');
header('Cloudflare-CDN-Cache-Control: no-store');

$endpoint = isset($_GET['endpoint']) ? trim($_GET['endpoint']) : '';
// 僅允許白名單路徑，避免 SSRF
$allowed = '#^(auth/(register|login|logout|me|profile|password|account|forgot-password|reset-password)|favorites/(attractions|restaurants)(/\d+)?|comments(/\d+)?|admin/(users(/\d+)?|comments(/\d+)?)|(attractions|restaurants)(/\d+)?)$#';
if (!preg_match($allowed, $endpoint)) {
    http_response_code(400);
    echo json_encode(['error' => '不合法的 API 路徑'], JSON_UNESCAPED_UNICODE);
    exit;
}

if (!function_exists('curl_init')) {
    http_response_code(502);
    echo json_encode(['error' => '伺服器未啟用 cURL 擴充模組'], JSON_UNESCAPED_UNICODE);
    exit;
}

// 轉發除 endpoint 外的額外查詢參數（例如 target_key）
$extraQuery = $_GET;
unset($extraQuery['endpoint']);
$queryString = !empty($extraQuery) ? ('?' . http_build_query($extraQuery)) : '';

$targetUrl = 'http://127.0.0.1:3000/api/' . $endpoint . $queryString;
$method = $_SERVER['REQUEST_METHOD'];
$rawBody = file_get_contents('php://input');

$ch = curl_init($targetUrl);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_HEADER, true);
curl_setopt($ch, CURLOPT_TIMEOUT, 12);
curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);

$headers = ['Accept: application/json'];
if ($rawBody !== false && $rawBody !== '') {
    $headers[] = 'Content-Type: application/json';
    curl_setopt($ch, CURLOPT_POSTFIELDS, $rawBody);
}

// 轉發瀏覽器原始 Cookie 標頭給 Node.js（不可用 $_COOKIE['connect.sid']，PHP 會把點轉成底線）
if (!empty($_SERVER['HTTP_COOKIE'])) {
    $headers[] = 'Cookie: ' . $_SERVER['HTTP_COOKIE'];
}

curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
$response = curl_exec($ch);

if ($response === false) {
    $err = curl_error($ch);
    curl_close($ch);
    http_response_code(502);
    echo json_encode(['error' => '無法連線至 Node.js 後端', 'detail' => $err], JSON_UNESCAPED_UNICODE);
    exit;
}

$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
$headerSize = curl_getinfo($ch, CURLINFO_HEADER_SIZE);
curl_close($ch);

$respHeaders = substr($response, 0, $headerSize);
$respBody = substr($response, $headerSize);

// 將 Node.js 回傳的 Set-Cookie 轉發回瀏覽器
foreach (explode("\r\n", $respHeaders) as $line) {
    if (stripos($line, 'Set-Cookie:') === 0) {
        header($line, false);
    }
}

http_response_code($httpCode ?: 200);
echo $respBody;
