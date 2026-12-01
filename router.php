<?php
// Roteador do servidor embutido do PHP: impede baixar o banco, o código do servidor e as credenciais.
$p = '/' . ltrim(rawurldecode((string)parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH)), '/');
foreach (['/database', '/tools', '/run.py', '/router.php', '/php/config.php', '/php/db.local.php', '/php/db.local.example.php'] as $b) {
    if ($p === $b || str_starts_with($p, $b . '/')) { http_response_code(404); exit; }
}
return false;   // o resto (html, js, css, imagens, php/api.php) é servido normalmente
