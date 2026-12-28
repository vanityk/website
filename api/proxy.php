<?php
header('Content-Type: application/json; charset=utf-8');

$endpoint = isset($_GET['endpoint']) ? trim($_GET['endpoint']) : '';
// 僅允許白名單路徑，避免 SSRF
if (!preg_match('#^(auth/(register|login|logout|me|profile|password|account)|favorites/(attractions|restaurants)(/\d+)?|attractions|restaurants)$#', $endpoint)) {
    http_response_code(400);
    echo json_encode(['error' => '不合法的 API 路徑'], JSON_UNESCAPED_UNICODE);
    exit;
}

if (!function_exists('curl_init')) {
    http_response_code(502);
    echo json_encode(['error' => '伺服器未啟用 cURL 擴充模組'], JSON_UNESCAPED_UNICODE);
    exit;
}

$targetUrl = 'http://127.0.0.1:3000/api/' . $endpoint;
$method = $_SERVER['REQUEST_METHOD'];
$rawBody = file_get_contents('php://input');

$ch = curl_init($targetUrl);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_HEADER, true);
curl_setopt($ch, CURLOPT_TIMEOUT, 5);
curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);

$headers = ['Accept: application/json'];
if ($rawBody !== false && $rawBody !== '') {
    $headers[] = 'Content-Type: application/json';
    curl_setopt($ch, CURLOPT_POSTFIELDS, $rawBody);
}

// 轉發瀏覽器的 connect.sid Session Cookie 給 Node.js
if (!empty($_COOKIE['connect.sid'])) {
    $headers[] = 'Cookie: connect.sid=' . rawurlencode($_COOKIE['connect.sid']);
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
