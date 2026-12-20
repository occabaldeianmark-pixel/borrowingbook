<?php
// Loans. This file holds the KEY FEATURE: borrowing that rejects books with no copies
// and deducts copies in ONE transaction. All rules are enforced here, not in React.
//   GET            list loans (members: only their own; librarian/admin: all)
//   POST           member borrows from the basket (checkout)
//   PUT ?id=       librarian hands over (borrowed), receives return (returned) or cancels
//   DELETE ?id=    member cancels their own pending loan
require __DIR__ . '/auth.php';

const FINE_PER_DAY = 5.00;   // pesos per book per day late
const MAX_BOOKS    = 5;      // books a member can hold at once

$method = $_SERVER['REQUEST_METHOD'];

// Put the copies of every book in a loan back on the shelf
function restore_copies(int $loanId): void {
    run(
        'UPDATE books b JOIN loan_items li ON li.book_id = b.book_id
         SET b.copies_available = LEAST(b.copies_total, b.copies_available + 1)
         WHERE li.loan_id = ?',
        [$loanId]
    );
}

function cancel_loan(int $loanId, ?int $onlyMemberId): void {
    transaction(function () use ($loanId, $onlyMemberId) {
        $loan = run('SELECT member_id, status FROM loans WHERE loan_id = ? FOR UPDATE', [$loanId])->fetch();
        // A member asking for someone else's loan gets "not found", not "forbidden"
        if (!$loan || ($onlyMemberId !== null && (int) $loan['member_id'] !== $onlyMemberId)) {
            throw new RuleError('Loan not found.', 404);
        }
        if ($loan['status'] !== 'pending') {
            throw new RuleError('Only a pending loan can be cancelled.');
        }
        run("UPDATE loans SET status = 'cancelled' WHERE loan_id = ?", [$loanId]);
        restore_copies($loanId);
    });
}

// ---------------------------------------------------------------- GET
if ($method === 'GET') {
    $me = require_role(['member', 'librarian', 'admin']);

    $page = max(1, (int) ($_GET['page'] ?? 1));
    $limit = 10;
    $offset = ($page - 1) * $limit;

    $where = [];
    $params = [];

    if ($me['role'] === 'member') {
        $where[] = 'l.member_id = ?';
        $params[] = $me['user_id'];
    }

    $status = trim((string) ($_GET['status'] ?? ''));
    if ($status === 'overdue') {
        $where[] = "l.status = 'borrowed' AND l.due_date < CURDATE()";
    } elseif ($status !== '') {
        if (!in_array($status, ['pending', 'borrowed', 'returned', 'cancelled'], true)) fail('Invalid status.');
        $where[] = 'l.status = ?';
        $params[] = $status;
    }

    $search = trim((string) ($_GET['search'] ?? ''));
    if ($search !== '' && $me['role'] !== 'member') {
        $where[] = '(u.full_name LIKE ? OR u.email LIKE ? OR l.loan_id = ?)';
        array_push($params, "%$search%", "%$search%", (int) $search);
    }

    $sqlWhere = $where ? 'WHERE ' . implode(' AND ', $where) : '';
    $from = "FROM loans l JOIN users u ON u.user_id = l.member_id $sqlWhere";

    $total = (int) run("SELECT COUNT(*) $from", $params)->fetchColumn();

    $loans = run(
        "SELECT l.loan_id, l.member_id, u.full_name AS member_name, u.email AS member_email,
                l.status, l.loan_days, l.created_at, l.borrowed_at, l.due_date, l.returned_at, l.fine,
                COALESCE(GREATEST(0, DATEDIFF(CURDATE(), l.due_date)), 0) AS days_late
         $from
         ORDER BY l.loan_id DESC
         LIMIT ? OFFSET ?",
        array_merge($params, [$limit, $offset])
    )->fetchAll();

    // Load the books of these loans in one query
    $byLoan = [];
    if ($loans) {
        $ids = array_map(fn($l) => (int) $l['loan_id'], $loans);
        $marks = implode(',', array_fill(0, count($ids), '?'));
        $items = run(
            "SELECT loan_id, book_id, title_snapshot AS title FROM loan_items WHERE loan_id IN ($marks) ORDER BY loan_item_id",
            $ids
        )->fetchAll();
        foreach ($items as $it) $byLoan[(int) $it['loan_id']][] = $it;
    }

    foreach ($loans as &$l) {
        $l['items'] = $byLoan[(int) $l['loan_id']] ?? [];
        $l['overdue'] = $l['status'] === 'borrowed' && (int) $l['days_late'] > 0;
        // Returned loans keep the fine that was charged; borrowed loans show the fine so far
        $l['fine'] = $l['status'] === 'borrowed'
            ? (int) $l['days_late'] * count($l['items']) * FINE_PER_DAY
            : (float) $l['fine'];
    }
    unset($l);

    json_out([
        'success' => true,
        'loans' => $loans,
        'pagination' => [
            'current_page' => $page,
            'per_page' => $limit,
            'total_loans' => $total,
            'total_pages' => max(1, (int) ceil($total / $limit)),
        ],
    ]);
}

// ---------------------------------------------------------------- POST: borrow
if ($method === 'POST') {
    $me = require_role(['member']);
    $data = json_in();

    // null = borrow everything in the basket; an array = borrow only those items
    $selected = $data['basket_item_ids'] ?? null;
    if ($selected !== null) {
        if (!is_array($selected) || count($selected) === 0) fail('Please select at least one book.');
        $selected = array_values(array_unique(array_map('intval', $selected)));
        foreach ($selected as $s) if ($s <= 0) fail('Invalid selection.');
    }

    $loanId = transaction(function () use ($me, $selected) {
        // Lock this member so two checkouts by the same person cannot both pass the limit
        run('SELECT user_id FROM users WHERE user_id = ? FOR UPDATE', [$me['user_id']]);

        $basketId = (int) run('SELECT basket_id FROM baskets WHERE member_id = ?', [$me['user_id']])->fetchColumn();
        if (!$basketId) throw new RuleError('Your basket is empty.');

        $sql = 'SELECT bi.basket_item_id, bi.book_id, bi.loan_days, b.title, b.copies_available, b.status
                FROM basket_items bi JOIN books b ON b.book_id = bi.book_id
                WHERE bi.basket_id = ?';
        $params = [$basketId];
        if ($selected !== null) {
            $sql .= ' AND bi.basket_item_id IN (' . implode(',', array_fill(0, count($selected), '?')) . ')';
            $params = array_merge($params, $selected);
        }
        // Lock the book rows (always in the same order) so nobody else can take the last copy meanwhile
        $items = run($sql . ' ORDER BY b.book_id FOR UPDATE', $params)->fetchAll();

        if (!$items) throw new RuleError('Your basket is empty.');
        if ($selected !== null && count($items) !== count($selected)) {
            throw new RuleError('Some selected books are no longer in your basket. Please refresh.');
        }

        // Rule: no new loans while a book is overdue
        $overdue = (int) run(
            "SELECT COUNT(*) FROM loans WHERE member_id = ? AND status = 'borrowed' AND due_date < CURDATE()",
            [$me['user_id']]
        )->fetchColumn();
        if ($overdue > 0) throw new RuleError('Please return your overdue books before borrowing more.');

        // Rule: at most MAX_BOOKS books at once
        $holding = (int) run(
            "SELECT COUNT(*) FROM loan_items li JOIN loans l ON l.loan_id = li.loan_id
             WHERE l.member_id = ? AND l.status IN ('pending', 'borrowed')",
            [$me['user_id']]
        )->fetchColumn();
        if ($holding + count($items) > MAX_BOOKS) {
            throw new RuleError("You can hold at most " . MAX_BOOKS . " books at once. You already hold $holding.");
        }

        // Rule: every book needs a free copy
        foreach ($items as $it) {
            if ($it['status'] !== 'active') throw new RuleError("\"{$it['title']}\" is not available.");
            if ((int) $it['copies_available'] < 1) throw new RuleError("No copies left of \"{$it['title']}\".");
        }

        $days = max(array_map(fn($i) => (int) $i['loan_days'], $items));
        run("INSERT INTO loans (member_id, status, loan_days) VALUES (?, 'pending', ?)", [$me['user_id'], $days]);
        $loanId = (int) db()->lastInsertId();

        foreach ($items as $it) {
            run('INSERT INTO loan_items (loan_id, book_id, title_snapshot) VALUES (?, ?, ?)',
                [$loanId, $it['book_id'], $it['title']]);

            // The guard (copies_available >= 1) makes it impossible to go below zero
            $stmt = run(
                'UPDATE books SET copies_available = copies_available - 1
                 WHERE book_id = ? AND copies_available >= 1',
                [$it['book_id']]
            );
            if ($stmt->rowCount() !== 1) throw new RuleError("No copies left of \"{$it['title']}\".");

            run('DELETE FROM basket_items WHERE basket_item_id = ?', [$it['basket_item_id']]);
        }
        return $loanId;
    });

    json_out([
        'success' => true,
        'message' => 'Borrow request sent. Please pick up your books at the library desk.',
        'loan_id' => $loanId,
    ], 201);
}

// ---------------------------------------------------------------- PUT: librarian updates status
if ($method === 'PUT') {
    require_role(['librarian']);
    $id = (int) ($_GET['id'] ?? 0);
    $to = (string) (json_in()['status'] ?? '');
    if ($id <= 0 || !in_array($to, ['borrowed', 'returned', 'cancelled'], true)) fail('Invalid loan ID or status.');

    if ($to === 'cancelled') {
        cancel_loan($id, null);
        json_out(['success' => true, 'message' => 'Loan cancelled and copies put back.']);
    }

    $message = transaction(function () use ($id, $to) {
        $loan = run(
            'SELECT status, due_date, DATEDIFF(CURDATE(), due_date) AS late FROM loans WHERE loan_id = ? FOR UPDATE',
            [$id]
        )->fetch();
        if (!$loan) throw new RuleError('Loan not found.', 404);

        if ($to === 'borrowed' && $loan['status'] === 'pending') {
            run(
                "UPDATE loans SET status = 'borrowed', borrowed_at = NOW(),
                        due_date = DATE_ADD(CURDATE(), INTERVAL loan_days DAY)
                 WHERE loan_id = ?",
                [$id]
            );
            return 'Books handed over. The due date has been set.';
        }

        if ($to === 'returned' && $loan['status'] === 'borrowed') {
            $count = (int) run('SELECT COUNT(*) FROM loan_items WHERE loan_id = ?', [$id])->fetchColumn();
            $fine = max(0, (int) $loan['late']) * $count * FINE_PER_DAY;
            run("UPDATE loans SET status = 'returned', returned_at = NOW(), fine = ? WHERE loan_id = ?", [$fine, $id]);
            restore_copies($id);
            return $fine > 0
                ? 'Returned. Late fine: PHP ' . number_format($fine, 2) . '.'
                : 'Returned on time. No fine.';
        }

        throw new RuleError("A {$loan['status']} loan cannot become $to.");
    });
    json_out(['success' => true, 'message' => $message]);
}

// ---------------------------------------------------------------- DELETE: member cancels
if ($method === 'DELETE') {
    $me = require_role(['member']);
    $id = (int) ($_GET['id'] ?? 0);
    if ($id <= 0) fail('Valid loan ID is required.');
    cancel_loan($id, $me['user_id']);
    json_out(['success' => true, 'message' => 'Loan cancelled and copies put back.']);
}

fail('Method not allowed.', 405);
