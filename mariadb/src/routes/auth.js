// 會員認證 API 路由：註冊、登入、登出、查詢、個人資料、變更密碼、忘記密碼 Gmail 驗證、刪除帳號
const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const router = express.Router();
const { pool } = require('../db');
const { isGmailConfigured, sendGmailCode } = require('../mailer');

function sha256(str) {
  return crypto.createHash('sha256').update(String(str)).digest('hex');
}

// 註冊：建立新帳號，密碼一律以 bcrypt 雜湊後儲存
router.post('/register', async (req, res) => {
  const { username, email, password, display_name } = req.body;
  if (!username || !email || !password || String(password).length < 4) {
    return res.status(400).json({ error: '帳號、Email、密碼（至少 4 碼）皆為必填' });
  }
  try {
    const password_hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      `INSERT INTO users (username, email, password_hash, display_name, role)
       VALUES (?, ?, ?, ?, 'user')`,
      [username.trim(), email.trim(), password_hash, (display_name || username).trim()]
    );
    req.session.userId = result.insertId;
    req.session.username = username.trim();
    req.session.role = 'user';
    res.status(201).json({
      id: result.insertId,
      username: username.trim(),
      email: email.trim(),
      display_name: (display_name || username).trim(),
      role: 'user',
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: '帳號或 Email 已被註冊' });
    }
    console.error('註冊錯誤：', err);
    res.status(500).json({ error: `註冊失敗（${err.code || err.message}）` });
  }
});

// 登入：驗證帳號密碼（bcrypt.compare），成功則寫入 session
router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: '請輸入帳號與密碼' });
  }
  try {
    const [rows] = await pool.query(
      'SELECT id, username, email, password_hash, display_name, role FROM users WHERE username = ? OR email = ?',
      [username.trim(), username.trim()]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: '帳號或密碼錯誤' });
    }
    const user = rows[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ error: '帳號或密碼錯誤' });
    }
    req.session.userId = user.id;
    req.session.username = user.username;
    req.session.role = user.role || 'user';
    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      display_name: user.display_name,
      role: user.role || 'user',
    });
  } catch (err) {
    console.error('登入錯誤：', err);
    res.status(500).json({ error: `登入失敗（${err.code || err.message}）` });
  }
});

// 登出：清除伺服器端 session 與瀏覽器 cookie
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ message: '已登出' });
  });
});

// 取得目前登入者資訊
router.get('/me', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: '尚未登入' });
  }
  try {
    const [rows] = await pool.query(
      'SELECT id, username, email, display_name, role, created_at FROM users WHERE id = ?',
      [req.session.userId]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: '尚未登入' });
    }
    req.session.role = rows[0].role || 'user';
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
      'SELECT id, username, email, display_name, role, created_at FROM users WHERE id = ?',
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

// 忘記密碼：寄送 6 位數驗證碼至註冊的 Gmail
router.post('/forgot-password', async (req, res) => {
  const email = String(req.body.email || '').trim();
  if (!email) {
    return res.status(400).json({ error: '請輸入註冊時使用的 Gmail 信箱' });
  }
  try {
    const [rows] = await pool.query(
      'SELECT id, email, display_name, username FROM users WHERE email = ? LIMIT 1',
      [email]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: '查無此 Email 註冊的帳號' });
    }
    const user = rows[0];
    const code = String(crypto.randomInt(100000, 1000000));
    const codeHash = sha256(`${email.toLowerCase()}:${code}`);

    // 使舊驗證碼失效，並寫入新雜湊驗證碼（10 分鐘有效）
    await pool.query('UPDATE password_reset_codes SET used = 1 WHERE user_id = ? AND used = 0', [user.id]);
    await pool.query(
      `INSERT INTO password_reset_codes (user_id, email, code_hash, expires_at)
       VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))`,
      [user.id, user.email, codeHash]
    );

    if (isGmailConfigured()) {
      await sendGmailCode({
        to: user.email,
        code,
        displayName: user.display_name || user.username,
      });
      return res.json({
        sent: true,
        message: `驗證碼已寄送至 ${user.email}，請於 10 分鐘內完成驗證。`,
      });
    }

    // 若尚未於 .env 設定 GMAIL_USER / GMAIL_APP_PASSWORD，回傳測試提示方便開發驗證
    res.json({
      sent: false,
      demo_mode: true,
      demo_code: code,
      message: '伺服器尚未在 .env 設定 GMAIL_USER 與 GMAIL_APP_PASSWORD，已先產生測試驗證碼供驗證流程。',
    });
  } catch (err) {
    console.error('忘記密碼寄信錯誤：', err);
    res.status(500).json({ error: '寄送驗證碼失敗：' + err.message });
  }
});

// 驗證 Gmail 驗證碼並重設密碼（以 bcrypt 雜湊寫入）
router.post('/reset-password', async (req, res) => {
  const email = String(req.body.email || '').trim();
  const code = String(req.body.code || '').trim();
  const newPassword = String(req.body.new_password || '');

  if (!email || !code || newPassword.length < 4) {
    return res.status(400).json({ error: '請完整輸入 Email、6 位數驗證碼與至少 4 碼的新密碼' });
  }
  try {
    const codeHash = sha256(`${email.toLowerCase()}:${code}`);
    const [rows] = await pool.query(
      `SELECT id, user_id FROM password_reset_codes
       WHERE email = ? AND code_hash = ? AND used = 0 AND expires_at >= NOW()
       ORDER BY id DESC LIMIT 1`,
      [email, codeHash]
    );
    if (rows.length === 0) {
      return res.status(400).json({ error: '驗證碼錯誤或已過期，請重新申請' });
    }
    const record = rows[0];
    const nextHash = await bcrypt.hash(newPassword, 10);

    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [nextHash, record.user_id]);
    await pool.query('UPDATE password_reset_codes SET used = 1 WHERE id = ?', [record.id]);

    res.json({ message: '密碼已成功重設，請使用新密碼登入。' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '重設密碼失敗' });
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
