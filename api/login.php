<?php
require __DIR__ . '/auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('Method not allowed.', 405);

$data = json_in();
$email = strtolower(trim((string) ($data['email'] ?? '')));
$pass  = (string) ($data['password'] ?? '');
if ($email === '' || $pass === '') fail('Email and password are required.');

$user = run(
    'SELECT user_id, full_name, email, password_hash, role, account_status FROM users WHERE email = ?',
    [$email]
)->fetch();

// Same message for "no such email" and "wrong password"
if (!$user || !password_verify($pass, $user['password_hash'])) {
    fail('Invalid email or password.', 401);
}
if ($user['account_status'] === 'pending')  fail('Your account is waiting for admin approval.', 403);
if ($user['account_status'] === 'rejected') fail('Your account was not approved.', 403);

session_regenerate_id(true);
$_SESSION['user_id'] = (int) $user['user_id'];

json_out([
    'success' => true,
    'user' => [
        'user_id'   => (int) $user['user_id'],
        'full_name' => $user['full_name'],
        'email'     => $user['email'],
        'role'      => $user['role'],
    ],
]);
