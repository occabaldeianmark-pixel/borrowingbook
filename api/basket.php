<?php
// The member's borrow basket. Members only, and only their own basket.
require __DIR__ . '/auth.php';

const BASKET_LIMIT = 5;

$me = require_role(['member']);
$method = $_SERVER['REQUEST_METHOD'];

// Every member has exactly one basket; create it the first time it is needed
function basket_id(int $memberId): int {
    run('INSERT IGNORE INTO baskets (member_id) VALUES (?)', [$memberId]);
    return (int) run('SELECT basket_id FROM baskets WHERE member_id = ?', [$memberId])->fetchColumn();
}

function valid_days($value): int {
    $days = filter_var($value, FILTER_VALIDATE_INT);
    if (!in_array($days, [7, 14], true)) fail('Loan period must be 7 or 14 days.');
    return $days;
}

$basketId = basket_id($me['user_id']);

if ($method === 'GET') {
    $items = run(
        'SELECT bi.basket_item_id, bi.book_id, bi.loan_days, b.title, b.author, b.photo,
                b.copies_available, b.status
         FROM basket_items bi
         JOIN books b ON b.book_id = bi.book_id
         WHERE bi.basket_id = ?
         ORDER BY bi.basket_item_id',
        [$basketId]
    )->fetchAll();
    json_out(['success' => true, 'items' => $items, 'limit' => BASKET_LIMIT]);
}

if ($method === 'POST') {
    $data = json_in();
    $bookId = (int) ($data['book_id'] ?? 0);
    $days = valid_days($data['loan_days'] ?? 7);
    if ($bookId <= 0) fail('Valid book ID is required.');

    $book = run('SELECT title, copies_available, status FROM books WHERE book_id = ?', [$bookId])->fetch();
    if (!$book || $book['status'] !== 'active') fail('Book not found or unavailable.', 404);
    if ((int) $book['copies_available'] < 1) fail('No copies of this book are available right now.');

    $count = (int) run('SELECT COUNT(*) FROM basket_items WHERE basket_id = ?', [$basketId])->fetchColumn();
    if ($count >= BASKET_LIMIT) fail('Your basket is full (' . BASKET_LIMIT . ' books at most).');

    try {
        run('INSERT INTO basket_items (basket_id, book_id, loan_days) VALUES (?, ?, ?)', [$basketId, $bookId, $days]);
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') fail('That book is already in your basket.');
        throw $e;
    }
    json_out(['success' => true, 'message' => 'Added to your basket.'], 201);
}

if ($method === 'PUT') {
    $itemId = (int) ($_GET['id'] ?? 0);
    $days = valid_days(json_in()['loan_days'] ?? null);
    $stmt = run(
        'UPDATE basket_items SET loan_days = ? WHERE basket_item_id = ? AND basket_id = ?',
        [$days, $itemId, $basketId]
    );
    // rowCount is 0 both when not found and when nothing changed, so look it up
    $found = run('SELECT 1 FROM basket_items WHERE basket_item_id = ? AND basket_id = ?', [$itemId, $basketId])->fetch();
    if (!$found) fail('Basket item not found.', 404);
    json_out(['success' => true, 'message' => 'Loan period updated.']);
}

if ($method === 'DELETE') {
    $itemId = (int) ($_GET['id'] ?? 0);
    $stmt = run('DELETE FROM basket_items WHERE basket_item_id = ? AND basket_id = ?', [$itemId, $basketId]);
    if ($stmt->rowCount() === 0) fail('Basket item not found.', 404);
    json_out(['success' => true, 'message' => 'Removed from your basket.']);
}

fail('Method not allowed.', 405);
