// 資料庫連線模組：建立一個連線池 (connection pool) 供整個後端共用
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

// 連線池會自動管理多條連線，比每次查詢都重新連線更有效率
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

// 啟動時測試一下連線，連不上就提早給出清楚的錯誤訊息
async function testConnection() {
  try {
    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();
    console.log('✅ 已成功連上 MariaDB 資料庫');
  } catch (err) {
    console.error('❌ 無法連上資料庫，請檢查 .env 設定與 MariaDB 是否啟動');
    console.error('   錯誤訊息：', err.message);
  }
}

module.exports = { pool, testConnection };
