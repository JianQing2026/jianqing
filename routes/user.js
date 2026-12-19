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

module.exports = (db) => {
    // 获取个人信息
    router.get('/profile', authMiddleware, (req, res) => {
        db.get("SELECT id, username, bio, create_time FROM users WHERE id = ?", [req.user.id], (err, user) => {
            res.json(user);
        });
    });

    // 获取我的作品
    router.get('/works', authMiddleware, (req, res) => {
        const { type } = req.query;
        let sql = "SELECT * FROM works WHERE author_id = ?";
        let params = [req.user.id];

        if (type === 'published') sql += " AND is_draft = 0 AND is_private = 0";
        else if (type === 'draft') sql += " AND is_draft = 1";
        else if (type === 'private') sql += " AND is_private = 1";

        sql += " ORDER BY create_time DESC";

        db.all(sql, params, (err, rows) => {
            res.json(rows || []);
        });
    });

    // 写作日历
    router.get('/writing-days', authMiddleware, (req, res) => {
        db.all("SELECT date FROM writing_days WHERE user_id = ?", [req.user.id], (err, rows) => {
            res.json(rows.map(r => r.date));
        });
    });

    return router;
};
