<?php
// Login session and role checks. Every API file requires this.
require_once __DIR__ . '/db.php';

if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params([
        'httponly' => true,
        'samesite' => 'Lax',
        'secure'   => !empty($_SERVER['HTTPS']),
    ]);
    session_start();
}

function end_session(): void {
    $_SESSION = [];
    if (session_status() === PHP_SESSION_ACTIVE) session_destroy();
}

// The logged-in user, always read fresh from the database (so an
// account that was rejected loses access immediately), or null.
function current_user(): ?array {
    if (empty($_SESSION['user_id'])) return null;
    $stmt = run(
        'SELECT user_id, full_name, email, role, account_status FROM users WHERE user_id = ?',
        [(int) $_SESSION['user_id']]
    );
    $user = $stmt->fetch();
    if (!$user || $user['account_status'] !== 'approved') {
        end_session();
        return null;
    }
    $user['user_id'] = (int) $user['user_id'];
    return $user;
}

function require_login(): array {
    $user = current_user();
    if (!$user) fail('Please log in first.', 401);
    return $user;
}

function require_role(array $roles): array {
    $user = require_login();
    if (!in_array($user['role'], $roles, true)) {
        fail('You do not have permission to do this.', 403);
    }
    return $user;
}
