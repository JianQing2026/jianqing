const express = require('express');
const jwt = require('jsonwebtoken');
const router = express.Router();

const JWT_SECRET = 'jianqing_free_version_2024';

function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ message: '请先登录' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: '登录已过期' });
  }
}

module.exports = (pool) => {
  router.get('/list', async (req, res) => {
    const { type, keyword } = req.query;
    let sql = "SELECT * FROM topics WHERE 1=1";
    let params = [];
    let i = 1;
    if (type === 'official') { sql += ` AND is_official = $${i++}`; params.push(1); }
    else if (type === 'user') { sql += ` AND is_official = $${i++}`; params.push(0); }
    if (keyword) { sql += ` AND (title ILIKE $${i} OR description ILIKE $${i})`; params.push(`%${keyword}%`); }
    sql += " ORDER BY create_time DESC";
    const result = await pool.query(sql, params);
    res.json(result.rows);
  });

  router.get('/:id', async (req, res) => {
    const result = await pool.query("SELECT * FROM topics WHERE id = $1", [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ message: '话题不存在' });
    res.json(result.rows[0]);
  });

  router.post('/create', authMiddleware, async (req, res) => {
    const { title, description, category } = req.body;
    const result = await pool.query(`
      INSERT INTO topics (title, description, category, creator_id, creator_name, is_official, create_time)
      VALUES ($1,$2,$3,$4,$5,0,$6) RETURNING id`,
      [title, description, category, req.user.id, req.user.username, Date.now()]
    );
    res.json({ message: '创建成功', id: result.rows[0].id });
  });

  return router;
};
