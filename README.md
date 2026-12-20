# LibroLink: Library Borrowing System

**Developer:** Jomalyn Camino · **Users:** Member, Librarian, Admin  
**Final pull request deadline:** (add your instructor's date)

---

## Problem statement

A small library records borrowing in a paper logbook, so the same book is lent out beyond the copies it has, returns
are forgotten, and nobody can tell which loans are overdue.

## General objective

To develop an online library where members borrow books from a basket and librarians track every loan until the book is returned.

## Core modules (deliver all of them)

- Login for each role (Member, Librarian, Admin), with pages and API checks per role
- Books (with copies and cover photo): full CRUD
- Borrow baskets and basket items: full CRUD
- Loans: full CRUD
- Key feature: borrowing that rejects books with no available copies and deducts the copies in one transaction. Returning a book adds the copy back and computes a late fine
- Search or filter on the main list, with pagination once records pass 20

**Main CRUD resources (minimum):** Books, Borrow baskets and basket items, Loans  
**Key feature beyond CRUD:** Borrowing that rejects books beyond available copies and deducts copies in one transaction

## Who can do what

| Role | Can do |
| --- | --- |
| Admin | Approves librarian accounts. Can view all accounts, books and loans |
| Librarian | Manages books and copies. Marks loans as borrowed (handed over) or returned, or cancels a pending loan |
| Member | Manages their own basket and loans. Can cancel a loan that is still pending |

## Rules (what the system must guarantee)

- A book can never be borrowed beyond its available copies
- A member can hold at most 5 books at once
- A member with an overdue book cannot borrow more until it is returned
- A loan starts as `pending`, becomes `borrowed` when the librarian hands it over (due in 7 or 14 days, chosen by the member), then `returned`
- Cancelling a pending loan, or returning a book, adds the copies back
- Late fine: ₱5 per book per day after the due date
- A book that already has loans is hidden (`inactive`), not deleted, so history is kept
- New librarian accounts stay `pending` until the admin approves them

---

## Requirements

| Area | Requirement |
| --- | --- |
| Stack | React (Vite) frontend + PHP API in `api/` + MySQL in `database.sql` |
| Login and roles | Login with hashed passwords; every PHP endpoint checks the user's role on the server |
| CRUD | Full create, read, update, delete on at least 3 resources |
| Key feature | The feature above works and is enforced in PHP, not only in React |
| Security | Prepared statements only (`?` placeholders), no passwords in the code |
| Data | `database.sql` creates all tables and sample data, and can be imported twice. Your live site is public: sample data only |
| Design | Works on a phone and a laptop |
| Workflow | Work on `dev`; every release goes through a pull request to `main` |

## How to build it: **P**roblems **R**equire **D**ata, **A**PIs, **F**rontends, **T**ests

| Step | Do this |
| --- | --- |
| 1. Problem | List the pain points above and what your system must guarantee |
| 2. Requirements | Write your roles, resources and rules in this README |
| 3. Database | `database.sql`: one table per resource, foreign keys, sample data |
| 4. API | `api/*.php`: login, roles, CRUD, the key feature |
| 5. Frontend | React pages, one per task, phone-friendly |
| 6. Test and deploy | Try to break each rule, build, push to `dev`, open a pull request |

## How you'll be graded (100 points)

| Criterion | Points |
| --- | --- |
| Core modules: every module above works | 25 |
| Key feature: works and is enforced in PHP | 20 |
| Login and roles: hashed passwords, roles checked in PHP | 15 |
| Database: `database.sql` with tables, foreign keys, sample data | 10 |
| Security: prepared statements, no secrets in the code | 10 |
| Design: usable on a phone and a laptop | 10 |
| Workflow: steady commits, pull request by the deadline | 10 |

---

## Run it on your laptop (XAMPP)

1. Put this folder in `C:\xampp\htdocs` so you have `C:\xampp\htdocs\librolink`.
2. Start **Apache** and **MySQL** in XAMPP.
3. In phpMyAdmin, create a database named `librolink`, click it, then **Import** `database.sql`.
4. In `api`, copy `config.local.example.php` to `config.local.php` (it stays on your laptop).
5. Open `http://localhost/librolink/api/health.php`. You should see `"db":"ok"`.
6. In a terminal:
   ```
   cd frontend
   npm install
   npm run dev
   ```
7. Open the link it shows (usually `http://localhost:5173`).

## Sample accounts (sample data only)

Every sample account uses the same password: `Libro-e72ea1d0`

| Role | Email | Notes |
| --- | --- | --- |
| Admin | admin@example.com | Approves librarians |
| Librarian | maria@example.com | Manages books and loans |
| Librarian | pending@example.com | Starts pending: cannot log in until the admin approves |
| Member | ana@example.com | Has two books in her basket |
| Member | ben@example.com | Has an overdue book (shows the late fine) |
| Member | carla@example.com | Has a pending loan |
