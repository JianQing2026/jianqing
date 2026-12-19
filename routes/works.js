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
    const { genre, mood, topicId, sort, keyword } = req.query;
    let sql = "SELECT * FROM works WHERE is_draft = 0 AND is_private = 0";
    let params = [];
    let i = 1;
    if (genre && genre !== 'all') { sql += ` AND genre = $${i++}`; params.push(genre); }
    if (mood && mood !== 'all') { sql += ` AND mood = $${i++}`; params.push(mood); }
    if (topicId) { sql += ` AND topic_id = $${i++}`; params.push(topicId); }
    if (keyword) { sql += ` AND (title ILIKE $${i} OR author_name ILIKE $${i} OR content ILIKE $${i})`; params.push(`%${keyword}%`); }
    sql += sort === 'hot' ? " ORDER BY likes DESC, create_time DESC" : " ORDER BY create_time DESC";
    const result = await pool.query(sql, params);
    res.json(result.rows);
  });

  router.get('/:id', async (req, res) => {
    const id = req.params.id;
    const workRes = await pool.query("SELECT * FROM works WHERE id = $1", [id]);
    if (workRes.rows.length === 0) return res.status(404).json({ message: '作品不存在' });
    const work = workRes.rows[0];
    await pool.query("UPDATE works SET views = views + 1 WHERE id = $1", [id]);
    const commentsRes = await pool.query("SELECT * FROM comments WHERE work_id = $1 ORDER BY create_time DESC", [id]);
    work.comments = commentsRes.rows;
    res.json(work);
  });

  router.post('/publish', authMiddleware, async (req, res) => {
    const { title, content, genre, mood, topicId, isPrivate, isDraft } = req.body;
    const now = Date.now();
    try {
      const result = await pool.query(`
        INSERT INTO works (title, content, author_id, author_name, genre, mood, topic_id, is_draft, is_private, create_time, update_time)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
        [title, content, req.user.id, req.user.username, genre, mood, topicId || null, isDraft ? 1 : 0, isPrivate ? 1 : 0, now, now]
      );
      const dateStr = new Date().toDateString();
      await pool.query("INSERT INTO writing_days (user_id, date) VALUES ($1,$2) ON CONFLICT (user_id, date) DO NOTHING", [req.user.id, dateStr]);
      res.json({ message: '发布成功', id: result.rows[0].id });
    } catch {
      res.status(500).json({ message: '发布失败' });
    }
  });

  router.post('/like/:id', authMiddleware, async (req, res) => {
    const workId = req.params.id;
    const userId = req.user.id;
    const likeRes = await pool.query("SELECT * FROM likes WHERE work_id = $1 AND user_id = $2", [workId, userId]);
    if (likeRes.rows.length > 0) {
      await pool.query("DELETE FROM likes WHERE work_id = $1 AND user_id = $2", [workId, userId]);
      await pool.query("UPDATE works SET likes = likes - 1 WHERE id = $1", [workId]);
      res.json({ liked: false });
    } else {
      await pool.query("INSERT INTO likes (work_id, user_id) VALUES ($1,$2)", [workId, userId]);
      await pool.query("UPDATE works SET likes = likes + 1 WHERE id = $1", [workId]);
      res.json({ liked: true });
    }
  });

  router.post('/comment/:id', authMiddleware, async (req, res) => {
    const { content } = req.body;
    const result = await pool.query(`
      INSERT INTO comments (work_id, user_id, username, content, create_time)
      VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [req.params.id, req.user.id, req.user.username, content, Date.now()]
    );
    res.json({ message: '评论成功', id: result.rows[0].id });
  });

  router.delete('/:id', authMiddleware, async (req, res) => {
    const id = req.params.id;
    const workRes = await pool.query("SELECT * FROM works WHERE id = $1", [id]);
    if (workRes.rows.length === 0) return res.status(404).json({ message: '作品不存在' });
    if (workRes.rows[0].author_id !== req.user.id) return res.status(403).json({ message: '无权限' });
    await pool.query("DELETE FROM works WHERE id = $1", [id]);
    await pool.query("DELETE FROM comments WHERE work_id = $1", [id]);
    await pool.query("DELETE FROM likes WHERE work_id = $1", [id]);
    res.json({ message: '删除成功' });
  });

  return router;
};
