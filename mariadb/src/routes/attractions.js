// 旅遊景點 API 路由
const express = require('express');
const router = express.Router();
const { pool } = require('../db');

// 嚴格驗證管理員身分（寫入／修改／刪除用）
async function requireAdmin(req, res, next) {
  if (!req.session || !req.session.userId) {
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

// 取得所有景點
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM attractions ORDER BY created_at DESC'
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '查詢景點失敗' });
  }
});

// 取得單一景點
router.get('/:id', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT * FROM attractions WHERE id = ?',
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: '找不到這個景點' });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '查詢景點失敗' });
  }
});

// 新增景點（僅限管理員）
router.post('/', requireAdmin, async (req, res) => {
  const {
    name,
    city,
    address,
    description,
    rating,
    category,
    price_info,
    hours,
    phone,
    parking_name,
    parking_tip,
    parking_lat,
    parking_lng,
    team_review,
    signature,
    image,
    visited,
  } = req.body;
  const visitedVal = visited === undefined || visited === null ? 1 : (visited && visited !== '0' && visited !== 0 ? 1 : 0);
  if (!name) {
    return res.status(400).json({ error: '景點名稱 (name) 為必填' });
  }
  try {
    const [result] = await pool.query(
      `INSERT INTO attractions (
         name, city, address, description, rating,
         category, price_info, hours, phone,
         parking_name, parking_tip, parking_lat, parking_lng,
         team_review, signature, image, visited
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        city || null,
        address || null,
        description || null,
        rating || 0,
        category || null,
        price_info || null,
        hours || null,
        phone || null,
        parking_name || null,
        parking_tip || null,
        parking_lat || null,
        parking_lng || null,
        team_review || null,
        signature || null,
        image || null,
        visitedVal,
      ]
    );
    res.status(201).json({ id: result.insertId, message: '景點新增成功' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '新增景點失敗（請確認已執行 migrate_full_data.sql 擴充欄位）' });
  }
});

// 更新景點（僅限管理員）
router.put('/:id', requireAdmin, async (req, res) => {
  const {
    name,
    city,
    address,
    description,
    rating,
    category,
    price_info,
    hours,
    phone,
    parking_name,
    parking_tip,
    parking_lat,
    parking_lng,
    team_review,
    signature,
    image,
    visited,
  } = req.body;
  const visitedVal = visited === undefined || visited === null ? null : (visited && visited !== '0' && visited !== 0 ? 1 : 0);
  if (!name) {
    return res.status(400).json({ error: '景點名稱 (name) 為必填' });
  }
  try {
    const [result] = await pool.query(
      `UPDATE attractions
       SET name = ?,
           city = COALESCE(?, city),
           address = COALESCE(?, address),
           description = COALESCE(?, description),
           rating = COALESCE(?, rating),
           category = COALESCE(?, category),
           price_info = COALESCE(?, price_info),
           hours = COALESCE(?, hours),
           phone = COALESCE(?, phone),
           parking_name = COALESCE(?, parking_name),
           parking_tip = COALESCE(?, parking_tip),
           parking_lat = COALESCE(?, parking_lat),
           parking_lng = COALESCE(?, parking_lng),
           team_review = COALESCE(?, team_review),
           signature = COALESCE(?, signature),
           image = COALESCE(?, image),
           visited = COALESCE(?, visited)
       WHERE id = ?`,
      [
        name,
        city ?? null,
        address ?? null,
        description ?? null,
        rating ?? null,
        category ?? null,
        price_info ?? null,
        hours ?? null,
        phone ?? null,
        parking_name ?? null,
        parking_tip ?? null,
        parking_lat ?? null,
        parking_lng ?? null,
        team_review ?? null,
        signature ?? null,
        image ?? null,
        visitedVal,
        req.params.id,
      ]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: '找不到這個景點' });
    }
    res.json({ message: '景點更新成功' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '更新景點失敗（請確認已執行 migrate_full_data.sql 擴充欄位）' });
  }
});

// 刪除景點（僅限管理員）
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const [result] = await pool.query(
      'DELETE FROM attractions WHERE id = ?',
      [req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: '找不到這個景點' });
    }
    res.json({ message: '景點刪除成功' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '刪除景點失敗' });
  }
});

module.exports = router;
