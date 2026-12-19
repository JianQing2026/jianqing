const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const router = express.Router();

const JWT_SECRET = 'jianqing_free_version_2024';

module.exports = (db) => {
    // 注册接口
    router.post('/register', (req, res) => {
        const { username, password } = req.body;
        if (!username || !password) return res.status(400).json({ message: '请填写完整信息' });
        if (password.length < 6) return res.status(400).json({ message: '密码至少6位' });

        db.get("SELECT id FROM users WHERE username = ?", [username], (err, row) => {
            if (row) return res.status(400).json({ message: '该笔名已被占用' });
            
            const hashedPwd = bcrypt.hashSync(password, 10);
            const now = Date.now();
            
            db.run("INSERT INTO users (username, password, create_time) VALUES (?,?,?)", 
                [username, hashedPwd, now], 
                function(err) {
                    if (err) return res.status(500).json({ message: '注册失败' });
                    res.json({ message: '注册成功' });
                }
            );
        });
    });

    // 登录接口
    router.post('/login', (req, res) => {
        const { username, password } = req.body;
        if (!username || !password) return res.status(400).json({ message: '请填写完整信息' });

        db.get("SELECT * FROM users WHERE username = ?", [username], (err, user) => {
            if (!user) return res.status(400).json({ message: '用户名或密码错误' });
            
            const valid = bcrypt.compareSync(password, user.password);
            if (!valid) return res.status(400).json({ message: '用户名或密码错误' });

            const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '30d' });
            res.json({
                message: '登录成功',
                token,
                user: { id: user.id, username: user.username, bio: user.bio }
            });
        });
    });

    return router;
};
