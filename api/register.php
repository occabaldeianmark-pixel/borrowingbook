<?php
require __DIR__ . '/auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('Method not allowed.', 405);

$data = json_in();
$name  = trim((string) ($data['full_name'] ?? ''));
$email = strtolower(trim((string) ($data['email'] ?? '')));
$pass  = (string) ($data['password'] ?? '');
$role  = (string) ($data['role'] ?? 'member');

if ($name === '' || mb_strlen($name) > 100) fail('Please enter your full name.');
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 150) fail('Please enter a valid email.');
if (strlen($pass) < 8) fail('Password must be at least 8 characters.');
// Nobody can register as admin. Librarians must be approved by the admin first.
if (!in_array($role, ['member', 'librarian'], true)) fail('Invalid role.');

$status = $role === 'librarian' ? 'pending' : 'approved';

try {
    run(
        'INSERT INTO users (full_name, email, password_hash, role, account_status) VALUES (?, ?, ?, ?, ?)',
        [$name, $email, password_hash($pass, PASSWORD_DEFAULT), $role, $status]
    );
} catch (PDOException $e) {
    if ($e->getCode() === '23000') fail('That email is already registered.');
    throw $e;
}

json_out([
    'success' => true,
    'message' => $role === 'librarian'
        ? 'Account created. The admin must approve it before you can log in.'
        : 'Account created. You can log in now.',
], 201);
