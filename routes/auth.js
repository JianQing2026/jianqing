const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const router = express.Router();

const JWT_SECRET = 'jianqing_free_version_2024';

module.exports = (pool) => {
  router.post('/register', async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ message: '请填写完整信息' });
    if (password.length < 6) return res.status(400).json({ message: '密码至少6位' });
    try {
      const exist = await pool.query("SELECT id FROM users WHERE username = $1", [username]);
      if (exist.rows.length > 0) return res.status(400).json({ message: '该笔名已被占用' });
      const hashedPwd = bcrypt.hashSync(password, 10);
      await pool.query("INSERT INTO users (username, password, create_time) VALUES ($1,$2,$3)", [username, hashedPwd, Date.now()]);
      res.json({ message: '注册成功' });
    } catch {
      res.status(500).json({ message: '注册失败' });
    }
  });

  router.post('/login', async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ message: '请填写完整信息' });
    try {
      const result = await pool.query("SELECT * FROM users WHERE username = $1", [username]);
      if (result.rows.length === 0) return res.status(400).json({ message: '用户名或密码错误' });
      const user = result.rows[0];
      if (!bcrypt.compareSync(password, user.password)) return res.status(400).json({ message: '用户名或密码错误' });
      const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '30d' });
      res.json({ message: '登录成功', token, user: { id: user.id, username: user.username, bio: user.bio } });
    } catch {
      res.status(500).json({ message: '登录失败' });
    }
  });

  return router;
};
