// 會員認證 API 路由：註冊、登入、登出、查詢目前登入者
const express = require('express');
const bcrypt = require('bcryptjs');
const router = express.Router();
const { pool } = require('../db');

// 註冊：建立新帳號，密碼以 bcrypt 雜湊後儲存
router.post('/register', async (req, res) => {
  const { username, email, password, display_name } = req.body;
  if (!username || !email || !password) {
    return res.status(400).json({ error: '帳號、email、密碼皆為必填' });
  }
  try {
    // 把明碼雜湊成不可逆字串後才存入資料庫
    const password_hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      `INSERT INTO users (username, email, password_hash, display_name)
       VALUES (?, ?, ?, ?)`,
      [username, email, password_hash, display_name || username]
    );
    // 註冊成功後直接把使用者寫進 session（自動登入）
    req.session.userId = result.insertId;
    req.session.username = username;
    res.status(201).json({
      id: result.insertId,
      username,
      display_name: display_name || username,
    });
  } catch (err) {
    // 帳號或 email 重複會觸發 UNIQUE 約束錯誤
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: '帳號或 email 已被註冊' });
    }
    console.error(err);
    res.status(500).json({ error: '註冊失敗' });
  }
});

// 登入：驗證帳號密碼，成功則寫入 session
router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: '請輸入帳號與密碼' });
  }
  try {
    const [rows] = await pool.query(
      'SELECT id, username, password_hash, display_name FROM users WHERE username = ? OR email = ?',
      [username, username]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: '帳號或密碼錯誤' });
    }
    const user = rows[0];
    // 比對輸入的明碼與資料庫裡的雜湊
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ error: '帳號或密碼錯誤' });
    }
    req.session.userId = user.id;
    req.session.username = user.username;
    res.json({
      id: user.id,
      username: user.username,
      display_name: user.display_name,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '登入失敗' });
  }
});

// 登出：清除 session
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ message: '已登出' });
  });
});

// 取得目前登入者資訊（前端用來判斷是否已登入）
router.get('/me', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: '尚未登入' });
  }
  try {
    const [rows] = await pool.query(
      'SELECT id, username, email, display_name, created_at FROM users WHERE id = ?',
      [req.session.userId]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: '尚未登入' });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '查詢失敗' });
  }
});

// 更新個人資料（顯示暱稱、Email）
router.put('/profile', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: '請先登入' });
  }
  const display_name = String(req.body.display_name || '').trim();
  const email = String(req.body.email || '').trim();
  if (!display_name || !email) {
    return res.status(400).json({ error: '暱稱與 Email 皆不可空白' });
  }
  try {
    await pool.query(
      'UPDATE users SET display_name = ?, email = ? WHERE id = ?',
      [display_name, email, req.session.userId]
    );
    const [rows] = await pool.query(
      'SELECT id, username, email, display_name, created_at FROM users WHERE id = ?',
      [req.session.userId]
    );
    res.json(rows[0]);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: '此 Email 已被其他帳號使用' });
    }
    console.error(err);
    res.status(500).json({ error: '更新個人資料失敗' });
  }
});

// 變更密碼
router.put('/password', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: '請先登入' });
  }
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password || String(new_password).length < 4) {
    return res.status(400).json({ error: '請輸入目前密碼與至少 4 碼的新密碼' });
  }
  try {
    const [rows] = await pool.query(
      'SELECT password_hash FROM users WHERE id = ?',
      [req.session.userId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: '找不到帳號' });
    }
    const ok = await bcrypt.compare(current_password, rows[0].password_hash);
    if (!ok) {
      return res.status(401).json({ error: '目前密碼輸入不正確' });
    }
    const nextHash = await bcrypt.hash(new_password, 10);
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [
      nextHash,
      req.session.userId,
    ]);
    res.json({ message: '密碼已更新' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '變更密碼失敗' });
  }
});

// 刪除帳號（需驗證目前密碼）
router.delete('/account', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: '請先登入' });
  }
  const { password } = req.body || {};
  if (!password) {
    return res.status(400).json({ error: '請輸入密碼以確認刪除帳號' });
  }
  try {
    const [rows] = await pool.query(
      'SELECT password_hash FROM users WHERE id = ?',
      [req.session.userId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: '找不到帳號' });
    }
    const ok = await bcrypt.compare(password, rows[0].password_hash);
    if (!ok) {
      return res.status(401).json({ error: '密碼錯誤，無法刪除帳號' });
    }
    await pool.query('DELETE FROM users WHERE id = ?', [req.session.userId]);
    req.session.destroy(() => {
      res.json({ message: '帳號已刪除' });
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '刪除帳號失敗' });
  }
});

module.exports = router;
