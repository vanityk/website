<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');

function fetchBackendApi($url) {
    if (function_exists('curl_init')) {
        $ch = curl_init();
        curl_setopt($ch, CURLOPT_URL, $url);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, 5);
        $body = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = curl_error($ch);
        curl_close($ch);

        if ($body === false || $httpCode < 200 || $httpCode >= 300) {
            return ['ok' => false, 'status' => $httpCode ?: 502, 'error' => $err ?: "HTTP {$httpCode}"];
        }
        $decoded = json_decode($body, true);
        if (!is_array($decoded)) {
            return ['ok' => false, 'status' => 502, 'error' => '後端回傳非 JSON 格式'];
        }
        return ['ok' => true, 'data' => $decoded];
    }

    $ctx = stream_context_create(['http' => ['timeout' => 5]]);
    $body = @file_get_contents($url, false, $ctx);
    if ($body === false) {
        return ['ok' => false, 'status' => 502, 'error' => '無法連線至本機後端'];
    }
    $decoded = json_decode($body, true);
    if (!is_array($decoded)) {
        return ['ok' => false, 'status' => 502, 'error' => '後端回傳非 JSON 格式'];
    }
    return ['ok' => true, 'data' => $decoded];
}

$attractionsRes = fetchBackendApi('http://127.0.0.1:3000/api/attractions');
$restaurantsRes = fetchBackendApi('http://127.0.0.1:3000/api/restaurants');

if (!$attractionsRes['ok'] && !$restaurantsRes['ok']) {
    http_response_code(502);
    echo json_encode([
        'status' => 'error',
        'message' => '無法連線至 Node.js 後端 API',
        'attractions_error' => $attractionsRes['error'],
        'restaurants_error' => $restaurantsRes['error'],
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

echo json_encode([
    'attractions' => $attractionsRes['ok'] ? $attractionsRes['data'] : [],
    'restaurants' => $restaurantsRes['ok'] ? $restaurantsRes['data'] : [],
    'attractions_error' => $attractionsRes['ok'] ? null : $attractionsRes['error'],
    'restaurants_error' => $restaurantsRes['ok'] ? null : $restaurantsRes['error'],
], JSON_UNESCAPED_UNICODE);
