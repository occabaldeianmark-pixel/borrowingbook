-- LibroLink: Library Borrowing System
-- Safe to import more than once. Re-importing RESETS all data to the samples.
-- Import into the database that is already selected (for example: librolink).
-- Every sample account uses the same password (see README.md). Only its hash is stored here.

SET NAMES utf8mb4;

-- Drop child tables first so foreign keys do not block the drop
DROP TABLE IF EXISTS loan_items;
DROP TABLE IF EXISTS loans;
DROP TABLE IF EXISTS basket_items;
DROP TABLE IF EXISTS baskets;
DROP TABLE IF EXISTS books;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  user_id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name      VARCHAR(100) NOT NULL,
  email          VARCHAR(150) NOT NULL UNIQUE,
  password_hash  VARCHAR(255) NOT NULL,
  role           ENUM('admin','librarian','member') NOT NULL DEFAULT 'member',
  -- librarians start as 'pending' until the admin approves them
  account_status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'approved',
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE books (
  book_id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title            VARCHAR(150) NOT NULL,
  author           VARCHAR(100) NOT NULL,
  category         VARCHAR(50)  NOT NULL DEFAULT 'General',
  isbn             VARCHAR(20)  NULL UNIQUE,
  description      TEXT NULL,
  copies_total     INT UNSIGNED NOT NULL,
  copies_available INT UNSIGNED NOT NULL,
  photo            VARCHAR(255) NULL,
  -- a book with loan history is hidden (inactive), never deleted
  status           ENUM('active','inactive') NOT NULL DEFAULT 'active',
  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (copies_available <= copies_total)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One basket per member
CREATE TABLE baskets (
  basket_id  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  member_id  INT UNSIGNED NOT NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (member_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE basket_items (
  basket_item_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  basket_id      INT UNSIGNED NOT NULL,
  book_id        INT UNSIGNED NOT NULL,
  loan_days      TINYINT UNSIGNED NOT NULL DEFAULT 7,   -- 7 or 14
  UNIQUE (basket_id, book_id),
  FOREIGN KEY (basket_id) REFERENCES baskets(basket_id) ON DELETE CASCADE,
  FOREIGN KEY (book_id) REFERENCES books(book_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- One loan = one borrowing by one member (it can hold several books)
CREATE TABLE loans (
  loan_id     INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  member_id   INT UNSIGNED NOT NULL,
  status      ENUM('pending','borrowed','returned','cancelled') NOT NULL DEFAULT 'pending',
  loan_days   TINYINT UNSIGNED NOT NULL DEFAULT 7,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  borrowed_at DATETIME NULL,
  due_date    DATE NULL,
  returned_at DATETIME NULL,
  fine        DECIMAL(8,2) NOT NULL DEFAULT 0,
  FOREIGN KEY (member_id) REFERENCES users(user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE loan_items (
  loan_item_id   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  loan_id        INT UNSIGNED NOT NULL,
  book_id        INT UNSIGNED NOT NULL,
  title_snapshot VARCHAR(150) NOT NULL,   -- the title at the time of borrowing
  UNIQUE (loan_id, book_id),
  FOREIGN KEY (loan_id) REFERENCES loans(loan_id) ON DELETE CASCADE,
  FOREIGN KEY (book_id) REFERENCES books(book_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------- Sample data ----------
INSERT INTO users (user_id, full_name, email, password_hash, role, account_status) VALUES
(1,'Site Admin','admin@example.com','$2y$10$oJAqsKO7AZ8ptgjl5GG5OOudvdGyVTaLN4q44LoUy7ryVFDagfw.C','admin','approved'),
(2,'Maria Librarian','maria@example.com','$2y$10$oJAqsKO7AZ8ptgjl5GG5OOudvdGyVTaLN4q44LoUy7ryVFDagfw.C','librarian','approved'),
(3,'New Librarian','pending@example.com','$2y$10$oJAqsKO7AZ8ptgjl5GG5OOudvdGyVTaLN4q44LoUy7ryVFDagfw.C','librarian','pending'),
(4,'Ana Member','ana@example.com','$2y$10$oJAqsKO7AZ8ptgjl5GG5OOudvdGyVTaLN4q44LoUy7ryVFDagfw.C','member','approved'),
(5,'Ben Member','ben@example.com','$2y$10$oJAqsKO7AZ8ptgjl5GG5OOudvdGyVTaLN4q44LoUy7ryVFDagfw.C','member','approved'),
(6,'Carla Member','carla@example.com','$2y$10$oJAqsKO7AZ8ptgjl5GG5OOudvdGyVTaLN4q44LoUy7ryVFDagfw.C','member','approved');

INSERT INTO books (book_id, title, author, category, copies_total, copies_available) VALUES
(1,'Noli Me Tangere','José Rizal','Filipino Literature',3,3),
(2,'El Filibusterismo','José Rizal','Filipino Literature',3,3),
(3,'To Kill a Mockingbird','Harper Lee','Fiction',2,2),
(4,'1984','George Orwell','Fiction',4,4),
(5,'Pride and Prejudice','Jane Austen','Fiction',2,2),
(6,'The Little Prince','Antoine de Saint-Exupéry','Children',3,3),
(7,'Charlotte\'s Web','E. B. White','Children',2,2),
(8,'A Brief History of Time','Stephen Hawking','Science',3,2),
(9,'Cosmos','Carl Sagan','Science',2,2),
(10,'The Selfish Gene','Richard Dawkins','Science',2,2),
(11,'Sapiens','Yuval Noah Harari','History',3,3),
(12,'Guns, Germs, and Steel','Jared Diamond','History',1,0),
(13,'The Diary of a Young Girl','Anne Frank','History',2,2),
(14,'Clean Code','Robert C. Martin','Technology',2,2),
(15,'The Pragmatic Programmer','Andrew Hunt and David Thomas','Technology',2,2),
(16,'Introduction to Algorithms','Thomas H. Cormen et al.','Technology',1,1),
(17,'Database System Concepts','Abraham Silberschatz et al.','Technology',2,2),
(18,'The Alchemist','Paulo Coelho','Fiction',3,3),
(19,'Animal Farm','George Orwell','Fiction',3,3),
(20,'The Hobbit','J. R. R. Tolkien','Fiction',2,2),
(21,'Mga Kuwento ni Lola Basyang','Severino Reyes','Filipino Literature',2,2),
(22,'Dekada \'70','Lualhati Bautista','Filipino Literature',2,2),
(23,'Matilda','Roald Dahl','Children',3,3),
(24,'Atomic Habits','James Clear','Self-Help',2,2);

INSERT INTO baskets (basket_id, member_id) VALUES (1,4),(2,5),(3,6);

-- Ana has two books in her basket
INSERT INTO basket_items (basket_id, book_id, loan_days) VALUES (1,3,7),(1,4,14);

-- Loan 1: Ana, returned on time
-- Loan 2: Ben, borrowed and already OVERDUE (shows the late fine); he holds the only copy of book 12
-- Loan 3: Carla, pending pick-up
INSERT INTO loans (loan_id, member_id, status, loan_days, created_at, borrowed_at, due_date, returned_at, fine) VALUES
(1,4,'returned',7,  NOW() - INTERVAL 20 DAY, NOW() - INTERVAL 20 DAY, CURDATE() - INTERVAL 13 DAY, NOW() - INTERVAL 14 DAY, 0),
(2,5,'borrowed',7,  NOW() - INTERVAL 10 DAY, NOW() - INTERVAL 10 DAY, CURDATE() - INTERVAL 3 DAY,  NULL, 0),
(3,6,'pending',7,   NOW(), NULL, NULL, NULL, 0);

INSERT INTO loan_items (loan_id, book_id, title_snapshot) VALUES
(1,1,'Noli Me Tangere'),
(1,2,'El Filibusterismo'),
(2,12,'Guns, Germs, and Steel'),
(3,8,'A Brief History of Time');
