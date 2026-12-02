// 旅遊景點 API 路由
const express = require('express');
const router = express.Router();
const { pool } = require('../db');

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

// 新增景點
router.post('/', async (req, res) => {
  const { name, city, address, description, rating } = req.body;
  if (!name) {
    return res.status(400).json({ error: '景點名稱 (name) 為必填' });
  }
  try {
    const [result] = await pool.query(
      `INSERT INTO attractions (name, city, address, description, rating)
       VALUES (?, ?, ?, ?, ?)`,
      [name, city || null, address || null, description || null, rating || 0]
    );
    res.status(201).json({ id: result.insertId, message: '景點新增成功' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '新增景點失敗' });
  }
});

// 更新景點
router.put('/:id', async (req, res) => {
  const { name, city, address, description, rating } = req.body;
  try {
    const [result] = await pool.query(
      `UPDATE attractions
       SET name = ?, city = ?, address = ?, description = ?, rating = ?
       WHERE id = ?`,
      [name, city || null, address || null, description || null, rating || 0, req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: '找不到這個景點' });
    }
    res.json({ message: '景點更新成功' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '更新景點失敗' });
  }
});

// 刪除景點
router.delete('/:id', async (req, res) => {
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
