// 留言 API 路由：檢視、發表、本人編輯（標記 is_edited=1）、本人或管理員刪除
const express = require('express');
const router = express.Router();
const { pool } = require('../db');

// 取得留言（可依 target_key 篩選特定景點／店家）
router.get('/', async (req, res) => {
  const targetKey = String(req.query.target_key || '').trim();
  try {
    let sql = `
      SELECT c.id, c.target_key, c.target_name, c.user_id, c.author_name,
             u.username AS author_username, c.content, c.is_edited,
             c.created_at, c.updated_at
      FROM comments c
      LEFT JOIN users u ON u.id = c.user_id
    `;
    const params = [];
    if (targetKey) {
      sql += ' WHERE c.target_key = ?';
      params.push(targetKey);
    }
    sql += ' ORDER BY c.created_at DESC, c.id DESC';
    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '讀取留言失敗' });
  }
});

// 發表留言（需登入）
router.post('/', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: '請先登入會員後再留言' });
  }
  const target_key = String(req.body.target_key || '').trim();
  const target_name = String(req.body.target_name || '').trim();
  const content = String(req.body.content || '').trim();
  if (!target_key || !content) {
    return res.status(400).json({ error: '留言內容不可空白' });
  }
  if (content.length > 500) {
    return res.status(400).json({ error: '留言內容不可超過 500 字' });
  }
  try {
    const [uRows] = await pool.query(
      'SELECT id, username, display_name FROM users WHERE id = ?',
      [req.session.userId]
    );
    if (uRows.length === 0) {
      return res.status(401).json({ error: '請重新登入' });
    }
    const authorName = uRows[0].display_name || uRows[0].username;
    const [result] = await pool.query(
      `INSERT INTO comments (target_key, target_name, user_id, author_name, content, is_edited)
       VALUES (?, ?, ?, ?, ?, 0)`,
      [target_key, target_name || target_key, uRows[0].id, authorName, content]
    );
    const [created] = await pool.query(
      `SELECT c.id, c.target_key, c.target_name, c.user_id, c.author_name,
              u.username AS author_username, c.content, c.is_edited,
              c.created_at, c.updated_at
       FROM comments c
       LEFT JOIN users u ON u.id = c.user_id
       WHERE c.id = ?`,
      [result.insertId]
    );
    res.status(201).json(created[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '發表留言失敗' });
  }
});

// 編輯留言（僅限留言本人，編輯後自動標記 is_edited = 1）
router.put('/:id', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: '請先登入' });
  }
  const content = String(req.body.content || '').trim();
  if (!content || content.length > 500) {
    return res.status(400).json({ error: '留言內容須介於 1 至 500 字' });
  }
  try {
    const [rows] = await pool.query('SELECT id, user_id FROM comments WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: '找不到這則留言' });
    }
    if (Number(rows[0].user_id) !== Number(req.session.userId)) {
      return res.status(403).json({ error: '只能編輯自己的留言' });
    }
    await pool.query(
      'UPDATE comments SET content = ?, is_edited = 1 WHERE id = ?',
      [content, req.params.id]
    );
    const [updated] = await pool.query(
      `SELECT c.id, c.target_key, c.target_name, c.user_id, c.author_name,
              u.username AS author_username, c.content, c.is_edited,
              c.created_at, c.updated_at
       FROM comments c
       LEFT JOIN users u ON u.id = c.user_id
       WHERE c.id = ?`,
      [req.params.id]
    );
    res.json(updated[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '編輯留言失敗' });
  }
});

// 刪除留言（留言本人或管理員皆可刪除）
router.delete('/:id', async (req, res) => {
  if (!req.session.userId) {
    return res.status(401).json({ error: '請先登入' });
  }
  try {
    const [rows] = await pool.query('SELECT id, user_id FROM comments WHERE id = ?', [req.params.id]);
    if (rows.length === 0) {
      return res.status(404).json({ error: '找不到這則留言' });
    }
    const [uRows] = await pool.query('SELECT role FROM users WHERE id = ?', [req.session.userId]);
    const isAdmin = uRows.length > 0 && uRows[0].role === 'admin';
    const isOwner = Number(rows[0].user_id) === Number(req.session.userId);

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: '權限不足，僅本人或管理員可刪除此留言' });
    }
    await pool.query('DELETE FROM comments WHERE id = ?', [req.params.id]);
    res.json({ message: '留言已刪除' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '刪除留言失敗' });
  }
});

module.exports = router;
