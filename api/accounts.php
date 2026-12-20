<?php
// Accounts. Admin only: see everyone and approve or reject librarian accounts.
require __DIR__ . '/auth.php';

require_role(['admin']);
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    $where = [];
    $params = [];

    $role = trim((string) ($_GET['role'] ?? ''));
    if ($role !== '') {
        if (!in_array($role, ['admin', 'librarian', 'member'], true)) fail('Invalid role.');
        $where[] = 'role = ?';
        $params[] = $role;
    }
    $search = trim((string) ($_GET['search'] ?? ''));
    if ($search !== '') {
        $where[] = '(full_name LIKE ? OR email LIKE ?)';
        array_push($params, "%$search%", "%$search%");
    }
    $sqlWhere = $where ? 'WHERE ' . implode(' AND ', $where) : '';

    $accounts = run(
        "SELECT user_id, full_name, email, role, account_status, created_at
         FROM users $sqlWhere ORDER BY role, user_id",
        $params
    )->fetchAll();
    json_out(['success' => true, 'accounts' => $accounts]);
}

if ($method === 'PUT') {
    $id = (int) ($_GET['id'] ?? 0);
    $status = (string) (json_in()['account_status'] ?? '');
    if ($id <= 0 || !in_array($status, ['pending', 'approved', 'rejected'], true)) {
        fail('Invalid account ID or status.');
    }
    // Only librarian accounts need approval; admin and members are never changed here
    $found = run("SELECT 1 FROM users WHERE user_id = ? AND role = 'librarian'", [$id])->fetch();
    if (!$found) fail('Librarian account not found.', 404);

    run("UPDATE users SET account_status = ? WHERE user_id = ? AND role = 'librarian'", [$status, $id]);
    json_out(['success' => true, 'message' => 'Account status updated.']);
}

fail('Method not allowed.', 405);
