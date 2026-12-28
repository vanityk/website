-- =============================================================
-- 旅遊景點與美食店家 資料庫 Schema
-- 使用方式（在終端機）：
--   mysql -u root -p < db/schema.sql
-- =============================================================

-- 1. 建立資料庫（utf8mb4 支援中文與 emoji）
CREATE DATABASE IF NOT EXISTS travel_food
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE travel_food;

-- 2. 旅遊景點資料表
CREATE TABLE IF NOT EXISTS attractions (
  id          INT AUTO_INCREMENT PRIMARY KEY,          -- 主鍵，自動遞增
  name        VARCHAR(150) NOT NULL,                   -- 景點名稱
  city        VARCHAR(100),                            -- 所在城市/地區
  address     VARCHAR(255),                            -- 地址
  description TEXT,                                     -- 景點描述
  rating      DECIMAL(2,1) DEFAULT 0.0,                -- 評分 0.0 ~ 5.0
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 3. 美食店家資料表
CREATE TABLE IF NOT EXISTS restaurants (
  id           INT AUTO_INCREMENT PRIMARY KEY,         -- 主鍵，自動遞增
  name         VARCHAR(150) NOT NULL,                  -- 店家名稱
  city         VARCHAR(100),                           -- 所在城市/地區
  address      VARCHAR(255),                           -- 地址
  cuisine_type VARCHAR(100),                           -- 料理類型（例如：日式、小吃、火鍋）
  price_range  VARCHAR(50),                            -- 價位（例如：$、$$、$$$）
  description  TEXT,                                    -- 店家描述
  rating       DECIMAL(2,1) DEFAULT 0.0,               -- 評分 0.0 ~ 5.0
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 4. 會員（使用者）資料表
--    儲存註冊的帳號，密碼一律以雜湊後的字串儲存，不存明碼
CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,         -- 主鍵，自動遞增
  username      VARCHAR(50)  NOT NULL UNIQUE,           -- 登入帳號（不可重複）
  email         VARCHAR(255) NOT NULL UNIQUE,           -- 電子郵件（不可重複）
  password_hash VARCHAR(255) NOT NULL,                  -- bcrypt 雜湊後的密碼
  display_name  VARCHAR(100),                           -- 顯示名稱（暱稱）
  role          ENUM('user', 'admin') NOT NULL DEFAULT 'user', -- 角色權限
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 4-1. 景點／餐廳留言資料表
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
) ENGINE=InnoDB;

-- 4-2. 忘記密碼 Gmail 驗證碼資料表（驗證碼以雜湊儲存）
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
) ENGINE=InnoDB;

-- 5. 使用者收藏的景點（多對多關聯表）
--    一位使用者可以收藏多個景點，一個景點也可被多位使用者收藏
CREATE TABLE IF NOT EXISTS user_saved_attractions (
  id            INT AUTO_INCREMENT PRIMARY KEY,         -- 主鍵，自動遞增
  user_id       INT NOT NULL,                           -- 外鍵，指向 users.id
  attraction_id INT NOT NULL,                           -- 外鍵，指向 attractions.id
  note          VARCHAR(255),                           -- 使用者自己的備註（選填）
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,    -- 收藏時間

  -- 同一位使用者不可重複收藏同一個景點
  UNIQUE KEY uq_user_attraction (user_id, attraction_id),

  -- 外鍵：使用者或景點被刪除時，連帶刪除這筆收藏
  CONSTRAINT fk_usa_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_usa_attraction
    FOREIGN KEY (attraction_id) REFERENCES attractions(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 6. 使用者收藏的美食店家（多對多關聯表）
CREATE TABLE IF NOT EXISTS user_saved_restaurants (
  id            INT AUTO_INCREMENT PRIMARY KEY,         -- 主鍵，自動遞增
  user_id       INT NOT NULL,                           -- 外鍵，指向 users.id
  restaurant_id INT NOT NULL,                           -- 外鍵，指向 restaurants.id
  note          VARCHAR(255),                           -- 使用者自己的備註（選填）
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,    -- 收藏時間

  -- 同一位使用者不可重複收藏同一家店
  UNIQUE KEY uq_user_restaurant (user_id, restaurant_id),

  -- 外鍵：使用者或店家被刪除時，連帶刪除這筆收藏
  CONSTRAINT fk_usr_user
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_usr_restaurant
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 7. 建立應用程式專用使用者（請把密碼改成你自己的）
--    注意：前端不要用 root，用這個權限受限的帳號
CREATE USER IF NOT EXISTS 'appuser'@'localhost' IDENTIFIED BY 'yeh';
GRANT SELECT, INSERT, UPDATE, DELETE ON travel_food.* TO 'appuser'@'localhost';
FLUSH PRIVILEGES;

-- 範例資料請另外匯入：db/seed_chiayi.sql
