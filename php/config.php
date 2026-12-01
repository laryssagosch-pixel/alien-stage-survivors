<?php
// Cookie de sessão com proteções adequadas para o jogo servido localmente.
session_set_cookie_params([
    'httponly' => true,
    'samesite' => 'Lax',
    'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    'path' => '/',
]);
session_start();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');

function out($data, int $code = 200): void {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
function me(): ?int { return $_SESSION['uid'] ?? null; }

// ───────────────────────── BANCO DE DADOS ─────────────────────────
// Configure de um destes jeitos (o último vence):
//   1) editando os valores padrão abaixo;
//   2) copiando php/db.local.example.php para php/db.local.php e editando lá;
//   3) variáveis de ambiente DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASS.
$cfg = [
    'host'   => getenv('DB_HOST')   ?: '127.0.0.1',   // use 127.0.0.1 em vez de "localhost" (evita erro de socket)
    'port'   => getenv('DB_PORT')   ?: '3306',        // MAMP costuma usar 8889
    'name'   => getenv('DB_NAME')   ?: 'alienstage',
    'user'   => getenv('DB_USER')   ?: 'root',
    'pass'   => getenv('DB_PASS')   !== false ? getenv('DB_PASS') : '',   // XAMPP: senha vazia
];
if (is_file(__DIR__ . '/db.local.php')) $cfg = array_merge($cfg, (array)(require __DIR__ . '/db.local.php'));

// Traduz o SQL escrito para SQLite para a sintaxe do MySQL/MariaDB (assim o api.php não precisa mudar).
function dbq(string $q): string {
    $q = preg_replace('/ON CONFLICT\s*\([^)]*\)\s*DO UPDATE SET/i', 'ON DUPLICATE KEY UPDATE', $q);
    $q = preg_replace('/\bexcluded\.(\w+)/i', 'VALUES($1)', $q);
    $q = preg_replace('/\bMAX\(/i', 'GREATEST(', $q);
    $q = preg_replace('/INSERT\s+OR\s+IGNORE/i', 'INSERT IGNORE', $q);
    return $q;
}
class DbPDO extends PDO {
    #[\ReturnTypeWillChange]
    public function prepare($query, $options = []) { return parent::prepare(dbq($query), $options); }
    #[\ReturnTypeWillChange]
    public function exec($statement) { return parent::exec(dbq($statement)); }
}

$opts = [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC];

{
    if (!extension_loaded('pdo_mysql')) {
        out(['error' => 'O PHP está sem a extensão pdo_mysql. No php.ini ative "extension=pdo_mysql" (tire o ; da frente) e reinicie o servidor.'], 500);
    }
    if (!preg_match('/^[A-Za-z0-9_]+$/', (string)$cfg['name'])) out(['error' => 'Nome do banco inválido em php/config.php (use só letras, números e _).'], 500);

    $dsn = fn(bool $withDb) => 'mysql:host=' . $cfg['host'] . ';port=' . $cfg['port'] . ($withDb ? ';dbname=' . $cfg['name'] : '') . ';charset=utf8mb4';
    $dica = function (PDOException $e) use ($cfg): string {
        $c = (int)($e->errorInfo[1] ?? $e->getCode());
        return match (true) {
            $c === 1045 => "Usuário ou senha do MySQL incorretos (usuário '{$cfg['user']}'). Ajuste em php/config.php ou php/db.local.php.",
            $c === 1049 => "O banco '{$cfg['name']}' não existe e não foi possível criá-lo.",
            in_array($c, [2002, 2003, 2006], true) => "Não achei o servidor MySQL em {$cfg['host']}:{$cfg['port']}. Ele está ligado? (XAMPP: botão Start do MySQL). Confira host e porta.",
            default => 'Falha ao conectar no MySQL.',
        };
    };

    try {
        try {
            $pdo = new DbPDO($dsn(true), $cfg['user'], $cfg['pass'], $opts);
        } catch (PDOException $e) {
            if ((int)($e->errorInfo[1] ?? 0) !== 1049) throw $e;
            // Banco ainda não existe: cria e conecta de novo.
            $tmp = new PDO($dsn(false), $cfg['user'], $cfg['pass'], $opts);
            $tmp->exec('CREATE DATABASE IF NOT EXISTS `' . $cfg['name'] . '` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
            $pdo = new DbPDO($dsn(true), $cfg['user'], $cfg['pass'], $opts);
        }
        // Primeira execução: importa as tabelas, o catálogo e os cadastros.
        if (!$pdo->query("SHOW TABLES LIKE 'users'")->fetch()) {
            $sql = file_get_contents(__DIR__ . '/../database/alienstage.sql');
            foreach (preg_split('/;[ \t]*\r?\n/', $sql) as $stmt) {
                $stmt = trim(preg_replace('/^\s*--.*$/m', '', $stmt));
                if ($stmt === '' || preg_match('/^(CREATE\s+DATABASE|USE)\b/i', $stmt)) continue;   // o banco já foi criado/selecionado acima
                $pdo->exec($stmt);
            }
        }
    } catch (PDOException $e) {
        out(['error' => $dica($e), 'detail' => $e->getMessage()], 500);
    }
}
