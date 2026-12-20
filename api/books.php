<?php
// Books. Everyone logged in can read. Only librarians can create, update, delete.
require __DIR__ . '/auth.php';

$method = $_SERVER['REQUEST_METHOD'];

// Check and clean the fields sent from the form
function read_book(array $d): array {
    $title  = trim((string) ($d['title'] ?? ''));
    $author = trim((string) ($d['author'] ?? ''));
    $cat    = trim((string) ($d['category'] ?? '')) ?: 'General';
    $isbn   = trim((string) ($d['isbn'] ?? ''));
    $desc   = trim((string) ($d['description'] ?? ''));
    $photo  = trim((string) ($d['photo'] ?? ''));
    $copies = filter_var($d['copies_total'] ?? null, FILTER_VALIDATE_INT);

    if ($title === '' || mb_strlen($title) > 150)   fail('Title is required (max 150 characters).');
    if ($author === '' || mb_strlen($author) > 100) fail('Author is required (max 100 characters).');
    if (mb_strlen($cat) > 50)                       fail('Category is too long (max 50 characters).');
    if (mb_strlen($isbn) > 20)                      fail('ISBN is too long (max 20 characters).');
    if (mb_strlen($desc) > 1000)                    fail('Description is too long (max 1000 characters).');
    if ($copies === false || $copies < 1 || $copies > 1000) fail('Copies must be a number from 1 to 1000.');
    if ($photo !== '' && (!preg_match('#^https?://#i', $photo) || strlen($photo) > 255)) {
        fail('Photo must be a web link that starts with http:// or https://');
    }
    return [$title, $author, $cat, $isbn ?: null, $desc ?: null, $photo ?: null, $copies];
}

if ($method === 'GET') {
    $me = require_login();

    $page   = max(1, (int) ($_GET['page'] ?? 1));
    $limit  = 12;
    $offset = ($page - 1) * $limit;

    $where  = [];
    $params = [];

    // Members only see active books. Librarians and the admin can also see hidden ones.
    $status = trim((string) ($_GET['status'] ?? ''));
    if ($me['role'] === 'member') $status = 'active';
    if ($status !== '') {
        if (!in_array($status, ['active', 'inactive'], true)) fail('Invalid status.');
        $where[] = 'status = ?';
        $params[] = $status;
    }

    $search = trim((string) ($_GET['search'] ?? ''));
    if ($search !== '') {
        $where[] = '(title LIKE ? OR author LIKE ? OR isbn LIKE ?)';
        array_push($params, "%$search%", "%$search%", "%$search%");
    }

    $category = trim((string) ($_GET['category'] ?? ''));
    if ($category !== '') {
        $where[] = 'category = ?';
        $params[] = $category;
    }

    if (($_GET['available'] ?? '') === '1') $where[] = 'copies_available > 0';

    $sqlWhere = $where ? 'WHERE ' . implode(' AND ', $where) : '';

    $total = (int) run("SELECT COUNT(*) FROM books $sqlWhere", $params)->fetchColumn();

    $books = run(
        "SELECT book_id, title, author, category, isbn, description, copies_total,
                copies_available, photo, status
         FROM books $sqlWhere
         ORDER BY title ASC
         LIMIT ? OFFSET ?",
        array_merge($params, [$limit, $offset])
    )->fetchAll();

    $categories = run("SELECT DISTINCT category FROM books ORDER BY category")->fetchAll(PDO::FETCH_COLUMN);

    json_out([
        'success' => true,
        'books' => $books,
        'categories' => $categories,
        'pagination' => [
            'current_page' => $page,
            'per_page' => $limit,
            'total_books' => $total,
            'total_pages' => max(1, (int) ceil($total / $limit)),
        ],
    ]);
}

// Everything below changes data: librarians only
require_role(['librarian']);
$id = (int) ($_GET['id'] ?? 0);

if ($method === 'POST') {
    [$title, $author, $cat, $isbn, $desc, $photo, $copies] = read_book(json_in());
    try {
        run(
            'INSERT INTO books (title, author, category, isbn, description, copies_total, copies_available, photo)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [$title, $author, $cat, $isbn, $desc, $copies, $copies, $photo]
        );
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') fail('A book with that ISBN already exists.');
        throw $e;
    }
    json_out(['success' => true, 'message' => 'Book added.', 'book_id' => (int) db()->lastInsertId()], 201);
}

if ($method === 'PUT') {
    if ($id <= 0) fail('Valid book ID is required.');
    $data = json_in();
    [$title, $author, $cat, $isbn, $desc, $photo, $copies] = read_book($data);
    $status = $data['status'] ?? 'active';
    if (!in_array($status, ['active', 'inactive'], true)) fail('Invalid status.');

    transaction(function () use ($id, $title, $author, $cat, $isbn, $desc, $photo, $copies, $status) {
        $book = run('SELECT copies_total, copies_available FROM books WHERE book_id = ? FOR UPDATE', [$id])->fetch();
        if (!$book) throw new RuleError('Book not found.', 404);

        // Copies that are out right now must still fit in the new total
        $out = (int) $book['copies_total'] - (int) $book['copies_available'];
        if ($copies < $out) {
            throw new RuleError("$out copies are on loan, so the total can't be lower than $out.");
        }

        try {
            run(
                'UPDATE books SET title=?, author=?, category=?, isbn=?, description=?, photo=?,
                        copies_total=?, copies_available=?, status=?
                 WHERE book_id = ?',
                [$title, $author, $cat, $isbn, $desc, $photo, $copies, $copies - $out, $status, $id]
            );
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') throw new RuleError('A book with that ISBN already exists.');
            throw $e;
        }
    });
    json_out(['success' => true, 'message' => 'Book updated.']);
}

if ($method === 'DELETE') {
    if ($id <= 0) fail('Valid book ID is required.');

    $exists = run('SELECT book_id FROM books WHERE book_id = ?', [$id])->fetch();
    if (!$exists) fail('Book not found.', 404);

    // A book that appears in old loans is hidden, not deleted, so history stays correct
    $used = (int) run('SELECT COUNT(*) FROM loan_items WHERE book_id = ?', [$id])->fetchColumn();
    if ($used > 0) {
        run("UPDATE books SET status = 'inactive' WHERE book_id = ?", [$id]);
        json_out(['success' => true, 'message' => 'This book has loan history, so it was hidden instead of deleted.']);
    }

    run('DELETE FROM books WHERE book_id = ?', [$id]);
    json_out(['success' => true, 'message' => 'Book deleted.']);
}

fail('Method not allowed.', 405);
