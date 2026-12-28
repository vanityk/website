-- =============================================================
-- 升級既有資料庫：新增角色欄位、留言資料表、忘記密碼驗證碼資料表
-- 若資料庫已經存在，請用 root 執行一次：
--   mysql -u root -p < mariadb/db/migrate_auth_admin.sql
-- =============================================================
USE travel_food;

-- 1. users 新增 role 欄位（若尚無此欄位）
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS role ENUM('user', 'admin') NOT NULL DEFAULT 'user' AFTER display_name;

-- 2. 全站景點／餐廳留言表（支援編輯標記 is_edited 與管理員刪除）
CREATE TABLE IF NOT EXISTS comments (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  target_key  VARCHAR(120) NOT NULL,
  target_name VARCHAR(150) NOT NULL,
  user_id     INT NULL,
  author_name VARCHAR(100) NOT NULL,
  content     TEXT NOT NULL,
  is_edited   TINYINT(1) NOT NULL DEFAULT 0,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_comments_target (target_key),
  CONSTRAINT fk_comments_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. 忘記密碼 Gmail 驗證碼表（驗證碼一律以 SHA-256 雜湊儲存）
CREATE TABLE IF NOT EXISTS password_reset_codes (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  email      VARCHAR(255) NOT NULL,
  code_hash  VARCHAR(128) NOT NULL,
  expires_at DATETIME NOT NULL,
  used       TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_reset_email (email),
  CONSTRAINT fk_reset_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
