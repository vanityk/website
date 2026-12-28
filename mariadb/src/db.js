// 資料庫連線模組：建立連線池並在啟動時嘗試升級資料表與建立預設管理員帳號
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'appuser',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'travel_food',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4_unicode_ci',
});

async function ensureSchemaAndAdmin() {
  try {
    // 嘗試自動補齊 role 欄位與新資料表（若 appuser 無 DDL 權限會略過並提示手動執行 migrate SQL）
    const [cols] = await pool.query("SHOW COLUMNS FROM users LIKE 'role'");
    if (cols.length === 0) {
      try {
        await pool.query("ALTER TABLE users ADD COLUMN role ENUM('user', 'admin') NOT NULL DEFAULT 'user' AFTER display_name");
      } catch (ddlErr) {
        console.warn('⚠️ 無法自動新增 users.role 欄位，請以 root 執行 mariadb/db/migrate_auth_admin.sql：', ddlErr.message);
        return;
      }
    }

    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS comments (
          id INT AUTO_INCREMENT PRIMARY KEY,
          target_key VARCHAR(120) NOT NULL,
          target_name VARCHAR(150) NOT NULL,
          user_id INT NULL,
          author_name VARCHAR(100) NOT NULL,
          content TEXT NOT NULL,
          is_edited TINYINT(1) NOT NULL DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_comments_target (target_key),
          CONSTRAINT fk_comments_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS password_reset_codes (
          id INT AUTO_INCREMENT PRIMARY KEY,
          user_id INT NOT NULL,
          email VARCHAR(255) NOT NULL,
          code_hash VARCHAR(128) NOT NULL,
          expires_at DATETIME NOT NULL,
          used TINYINT(1) NOT NULL DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_reset_email (email),
          CONSTRAINT fk_reset_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);
    } catch (ddlErr) {
      console.warn('⚠️ 無法自動建立新資料表，請以 root 執行 mariadb/db/migrate_auth_admin.sql：', ddlErr.message);
    }

    // 若系統內尚無任何管理員帳號，自動建立預設管理員（密碼一律 bcrypt hash 儲存）
    const [admins] = await pool.query("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
    if (admins.length === 0) {
      const adminUsername = process.env.ADMIN_USERNAME || 'admin';
      const adminEmail = process.env.ADMIN_EMAIL || 'admin@liujiao.local';
      const adminPassword = process.env.ADMIN_DEFAULT_PASSWORD || 'Admin@1234';
      const hash = await bcrypt.hash(adminPassword, 10);

      await pool.query(
        `INSERT INTO users (username, email, password_hash, display_name, role)
         VALUES (?, ?, ?, '系統管理員', 'admin')
         ON DUPLICATE KEY UPDATE role = 'admin'`,
        [adminUsername, adminEmail, hash]
      );
      console.log(`🛡️ 已建立預設管理員帳號：${adminUsername}（請於登入後儘速修改密碼）`);
    }
  } catch (err) {
    console.warn('⚠️ 初始化檢查未完全完成：', err.message);
  }
}

async function testConnection() {
  try {
    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    console.log('✅ 已成功連上 MariaDB 資料庫');
    await ensureSchemaAndAdmin();
  } catch (err) {
    console.error('❌ 無法連上資料庫，請檢查 .env 設定與 MariaDB 是否啟動');
    console.error('   錯誤訊息：', err.message);
  }
}

module.exports = { pool, testConnection };
