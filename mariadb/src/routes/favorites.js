// 個人收藏 API 路由：讓登入的使用者收藏/移除/列出景點與美食
const express = require('express');
const router = express.Router();
const { pool } = require('../db');

// 中介層：要求必須先登入
function requireLogin(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: '請先登入' });
  }
  next();
}

// 這個路由底下所有端點都需要登入
router.use(requireLogin);

// ---------- 景點收藏 ----------

// 列出目前使用者收藏的景點（JOIN 回景點詳細資料）
router.get('/attractions', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT a.*, s.note, s.created_at AS saved_at
       FROM user_saved_attractions s
       JOIN attractions a ON a.id = s.attraction_id
       WHERE s.user_id = ?
       ORDER BY s.created_at DESC`,
      [req.session.userId]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '查詢收藏景點失敗' });
  }
});

// 收藏一個景點
router.post('/attractions/:attractionId', async (req, res) => {
  try {
    await pool.query(
      `INSERT INTO user_saved_attractions (user_id, attraction_id, note)
       VALUES (?, ?, ?)`,
      [req.session.userId, req.params.attractionId, req.body.note || null]
    );
    res.status(201).json({ message: '已收藏景點' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: '你已經收藏過這個景點' });
    }
    console.error(err);
    res.status(500).json({ error: '收藏景點失敗' });
  }
});

// 取消收藏一個景點
router.delete('/attractions/:attractionId', async (req, res) => {
  try {
    const [result] = await pool.query(
      'DELETE FROM user_saved_attractions WHERE user_id = ? AND attraction_id = ?',
      [req.session.userId, req.params.attractionId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: '找不到這筆收藏' });
    }
    res.json({ message: '已取消收藏' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '取消收藏失敗' });
  }
});

// ---------- 美食收藏 ----------

// 列出目前使用者收藏的美食店家
router.get('/restaurants', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.*, s.note, s.created_at AS saved_at
       FROM user_saved_restaurants s
       JOIN restaurants r ON r.id = s.restaurant_id
       WHERE s.user_id = ?
       ORDER BY s.created_at DESC`,
      [req.session.userId]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '查詢收藏店家失敗' });
  }
});

// 收藏一家店
router.post('/restaurants/:restaurantId', async (req, res) => {
  try {
    await pool.query(
      `INSERT INTO user_saved_restaurants (user_id, restaurant_id, note)
       VALUES (?, ?, ?)`,
      [req.session.userId, req.params.restaurantId, req.body.note || null]
    );
    res.status(201).json({ message: '已收藏店家' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: '你已經收藏過這家店' });
    }
    console.error(err);
    res.status(500).json({ error: '收藏店家失敗' });
  }
});

// 取消收藏一家店
router.delete('/restaurants/:restaurantId', async (req, res) => {
  try {
    const [result] = await pool.query(
      'DELETE FROM user_saved_restaurants WHERE user_id = ? AND restaurant_id = ?',
      [req.session.userId, req.params.restaurantId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: '找不到這筆收藏' });
    }
    res.json({ message: '已取消收藏' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '取消收藏失敗' });
  }
});

module.exports = router;
