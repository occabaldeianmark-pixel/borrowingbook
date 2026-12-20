<?php
// Shared helpers for every API file.
// Database settings come from environment variables (DB_HOST, DB_NAME, DB_USER, DB_PASS)
// or from api/config.local.php on your laptop. No passwords live in the code.

declare(strict_types=1);

// A rule of the system was broken (not enough copies, wrong status, ...).
// The message is safe to show to the user.
class RuleError extends Exception {
    public function __construct(string $message, int $status = 422) {
        parent::__construct($message, $status);
    }
}

function load_config(): array {
    if (getenv('DB_NAME')) {
        return [
            'db_host' => getenv('DB_HOST') ?: 'localhost',
            'db_name' => getenv('DB_NAME'),
            'db_user' => getenv('DB_USER') ?: 'root',
            'db_pass' => getenv('DB_PASS') ?: '',
        ];
    }
    $local = __DIR__ . '/config.local.php';
    if (is_file($local)) return require $local;
    json_out(['error' => 'No database config. Copy api/config.local.example.php to api/config.local.php'], 500);
    exit;
}

function db(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    $c = load_config();
    $pdo = new PDO(
        "mysql:host={$c['db_host']};dbname={$c['db_name']};charset=utf8mb4",
        $c['db_user'], $c['db_pass'],
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,   // real prepared statements
        ]
    );
    return $pdo;
}

function json_out($data, ?int $status = null): void {
    if ($status !== null) http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data);
    exit;
}

function fail(string $message, int $status = 422): void {
    json_out(['error' => $message], $status);
}

function json_in(): array {
    $data = json_decode(file_get_contents('php://input') ?: '', true);
    return is_array($data) ? $data : [];
}

// Run $fn inside one transaction: everything is saved together or nothing is.
function transaction(callable $fn) {
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $result = $fn($pdo);
        $pdo->commit();
        return $result;
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        throw $e;
    }
}

// Bind a list of values to a prepared statement. Integers stay integers (needed for LIMIT).
function run(string $sql, array $params = []): PDOStatement {
    $stmt = db()->prepare($sql);
    foreach (array_values($params) as $i => $value) {
        $stmt->bindValue($i + 1, $value, is_int($value) ? PDO::PARAM_INT : PDO::PARAM_STR);
    }
    $stmt->execute();
    return $stmt;
}

// Any uncaught error becomes JSON. Rule errors show their message; real errors are only logged.
set_exception_handler(function (Throwable $e) {
    if ($e instanceof RuleError) {
        json_out(['error' => $e->getMessage()], $e->getCode());
    }
    error_log($e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
    json_out(['error' => 'Server error'], 500);
});
