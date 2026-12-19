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
    // 获取话题列表
    router.get('/list', (req, res) => {
        const { type, keyword } = req.query;
        let sql = "SELECT * FROM topics WHERE 1=1";
        let params = [];

        if (type === 'official') sql += " AND is_official = 1";
        else if (type === 'user') sql += " AND is_official = 0";

        if (keyword) { 
            sql += " AND (title LIKE ? OR description LIKE ?)"; 
            params.push(`%${keyword}%`, `%${keyword}%`); 
        }

        sql += " ORDER BY create_time DESC";

        db.all(sql, params, (err, rows) => {
            res.json(rows || []);
        });
    });

    // 话题详情
    router.get('/:id', (req, res) => {
        const id = req.params.id;
        db.get("SELECT * FROM topics WHERE id = ?", [id], (err, topic) => {
            if (!topic) return res.status(404).json({ message: '话题不存在' });
            res.json(topic);
        });
    });

    // 创建话题
    router.post('/create', authMiddleware, (req, res) => {
        const { title, description, category } = req.body;
        const now = Date.now();

        db.run(`INSERT INTO topics (title, description, category, creator_id, creator_name, is_official, create_time)
                VALUES (?,?,?,?,?,0,?)`,
            [title, description, category, req.user.id, req.user.username, now],
            function(err) {
                res.json({ message: '创建成功', id: this.lastID });
            }
        );
    });

    return router;
};
