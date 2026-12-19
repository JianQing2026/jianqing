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
  router.get('/profile', authMiddleware, async (req, res) => {
    const result = await pool.query("SELECT id, username, bio, create_time FROM users WHERE id = $1", [req.user.id]);
    res.json(result.rows[0]);
  });

  router.get('/works', authMiddleware, async (req, res) => {
    const { type } = req.query;
    let sql = "SELECT * FROM works WHERE author_id = $1";
    let params = [req.user.id];
    if (type === 'published') sql += " AND is_draft = 0 AND is_private = 0";
    else if (type === 'draft') sql += " AND is_draft = 1";
    else if (type === 'private') sql += " AND is_private = 1";
    sql += " ORDER BY create_time DESC";
    const result = await pool.query(sql, params);
    res.json(result.rows);
  });

  router.get('/writing-days', authMiddleware, async (req, res) => {
    const result = await pool.query("SELECT date FROM writing_days WHERE user_id = $1", [req.user.id]);
    res.json(result.rows.map(r => r.date));
  });

  return router;
};
