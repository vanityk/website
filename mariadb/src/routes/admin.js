// 管理員專用 API 路由：管理全站會員帳號與所有留言
const express = require('express');
const bcrypt = require('bcryptjs');
const router = express.Router();
const { pool } = require('../db');

// 嚴格驗證管理員身分（每次請求向資料庫核對最新角色）
async function requireAdmin(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: '請先登入管理員帳號' });
  }
  try {
    const [rows] = await pool.query('SELECT id, role FROM users WHERE id = ?', [req.session.userId]);
    if (rows.length === 0 || rows[0].role !== 'admin') {
      return res.status(403).json({ error: '此功能僅限管理員使用' });
    }
    next();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '權限驗證失敗' });
  }
}

router.use(requireAdmin);

// 取得所有會員清單（絕不回傳 password_hash）
router.get('/users', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT u.id, u.username, u.email, u.display_name, u.role, u.created_at,
             (SELECT COUNT(*) FROM comments c WHERE c.user_id = u.id) AS comment_count,
             ((SELECT COUNT(*) FROM user_saved_attractions a WHERE a.user_id = u.id) +
              (SELECT COUNT(*) FROM user_saved_restaurants r WHERE r.user_id = u.id)) AS favorite_count
      FROM users u
      ORDER BY u.role DESC, u.id ASC
    `);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '讀取會員清單失敗' });
  }
});

// 管理員更新會員資料（暱稱、Email、角色、或選擇性重設新密碼為 bcrypt hash）
router.put('/users/:id', async (req, res) => {
  const targetId = Number(req.params.id);
  const display_name = String(req.body.display_name || '').trim();
  const email = String(req.body.email || '').trim();
  const role = req.body.role === 'admin' ? 'admin' : 'user';
  const new_password = String(req.body.new_password || '').trim();

  if (!display_name || !email) {
    return res.status(400).json({ error: '暱稱與 Email 皆為必填' });
  }
  if (targetId === Number(req.session.userId) && role !== 'admin') {
    return res.status(400).json({ error: '不可移除目前登入管理員自己的管理權限' });
  }
  if (new_password && new_password.length < 4) {
    return res.status(400).json({ error: '重設的新密碼至少需 4 碼' });
  }

  try {
    if (new_password) {
      const hash = await bcrypt.hash(new_password, 10);
      await pool.query(
        'UPDATE users SET display_name = ?, email = ?, role = ?, password_hash = ? WHERE id = ?',
        [display_name, email, role, hash, targetId]
      );
    } else {
      await pool.query(
        'UPDATE users SET display_name = ?, email = ?, role = ? WHERE id = ?',
        [display_name, email, role, targetId]
      );
    }
    const [rows] = await pool.query(
      'SELECT id, username, email, display_name, role, created_at FROM users WHERE id = ?',
      [targetId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: '找不到此會員' });
    }
    res.json(rows[0]);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: '此 Email 已被其他帳號使用' });
    }
    console.error(err);
    res.status(500).json({ error: '更新會員資料失敗' });
  }
});

// 管理員刪除會員帳號
router.delete('/users/:id', async (req, res) => {
  const targetId = Number(req.params.id);
  if (targetId === Number(req.session.userId)) {
    return res.status(400).json({ error: '不可在後台刪除目前登入中的管理員帳號' });
  }
  try {
    const [result] = await pool.query('DELETE FROM users WHERE id = ?', [targetId]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: '找不到此會員' });
    }
    res.json({ message: '已刪除會員帳號' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '刪除會員失敗' });
  }
});

// 取得全站所有留言
router.get('/comments', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT c.id, c.target_key, c.target_name, c.user_id, c.author_name,
             u.username AS author_username, c.content, c.is_edited,
             c.created_at, c.updated_at
      FROM comments c
      LEFT JOIN users u ON u.id = c.user_id
      ORDER BY c.created_at DESC, c.id DESC
    `);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '讀取全站留言失敗' });
  }
});

// 管理員刪除任一留言
router.delete('/comments/:id', async (req, res) => {
  try {
    const [result] = await pool.query('DELETE FROM comments WHERE id = ?', [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: '找不到這則留言' });
    }
    res.json({ message: '已刪除留言' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '刪除留言失敗' });
  }
});

module.exports = router;
