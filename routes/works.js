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
    // 获取作品列表
    router.get('/list', (req, res) => {
        const { genre, mood, topicId, sort, keyword } = req.query;
        let sql = "SELECT * FROM works WHERE is_draft = 0 AND is_private = 0";
        let params = [];

        if (genre && genre !== 'all') { sql += " AND genre = ?"; params.push(genre); }
        if (mood && mood !== 'all') { sql += " AND mood = ?"; params.push(mood); }
        if (topicId) { sql += " AND topic_id = ?"; params.push(topicId); }
        if (keyword) { 
            sql += " AND (title LIKE ? OR author_name LIKE ? OR content LIKE ?)"; 
            params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`); 
        }

        if (sort === 'hot') sql += " ORDER BY likes DESC, create_time DESC";
        else sql += " ORDER BY create_time DESC";

        db.all(sql, params, (err, rows) => {
            res.json(rows || []);
        });
    });

    // 获取作品详情
    router.get('/:id', (req, res) => {
        const id = req.params.id;
        db.get("SELECT * FROM works WHERE id = ?", [id], (err, work) => {
            if (!work) return res.status(404).json({ message: '作品不存在' });
            
            // 增加阅读量
            db.run("UPDATE works SET views = views + 1 WHERE id = ?", [id]);
            
            // 获取评论
            db.all("SELECT * FROM comments WHERE work_id = ? ORDER BY create_time DESC", [id], (err, comments) => {
                work.comments = comments || [];
                res.json(work);
            });
        });
    });

    // 发布作品
    router.post('/publish', authMiddleware, (req, res) => {
        const { title, content, genre, mood, topicId, isPrivate, isDraft } = req.body;
        const now = Date.now();
        
        db.run(`INSERT INTO works (title, content, author_id, author_name, genre, mood, topic_id, is_draft, is_private, create_time, update_time)
                VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
            [title, content, req.user.id, req.user.username, genre, mood, topicId || null, isDraft ? 1 : 0, isPrivate ? 1 : 0, now, now],
            function(err) {
                if (err) return res.status(500).json({ message: '发布失败' });
                
                // 记录写作日期
                const dateStr = new Date().toDateString();
                db.run("INSERT OR IGNORE INTO writing_days (user_id, date) VALUES (?,?)", [req.user.id, dateStr]);
                
                res.json({ message: '发布成功', id: this.lastID });
            }
        );
    });

    // 点赞/取消点赞
    router.post('/like/:id', authMiddleware, (req, res) => {
        const workId = req.params.id;
        const userId = req.user.id;

        db.get("SELECT * FROM likes WHERE work_id = ? AND user_id = ?", [workId, userId], (err, row) => {
            if (row) {
                db.run("DELETE FROM likes WHERE work_id = ? AND user_id = ?", [workId, userId]);
                db.run("UPDATE works SET likes = likes - 1 WHERE id = ?", [workId]);
                res.json({ liked: false });
            } else {
                db.run("INSERT INTO likes (work_id, user_id) VALUES (?,?)", [workId, userId]);
                db.run("UPDATE works SET likes = likes + 1 WHERE id = ?", [workId]);
                res.json({ liked: true });
            }
        });
    });

    // 发表评论
    router.post('/comment/:id', authMiddleware, (req, res) => {
        const workId = req.params.id;
        const { content } = req.body;
        const now = Date.now();

        db.run("INSERT INTO comments (work_id, user_id, username, content, create_time) VALUES (?,?,?,?,?)",
            [workId, req.user.id, req.user.username, content, now],
            function(err) {
                res.json({ message: '评论成功', id: this.lastID });
            }
        );
    });

    // 删除作品
    router.delete('/:id', authMiddleware, (req, res) => {
        const id = req.params.id;
        db.get("SELECT * FROM works WHERE id = ?", [id], (err, work) => {
            if (!work) return res.status(404).json({ message: '作品不存在' });
            if (work.author_id !== req.user.id) return res.status(403).json({ message: '无权限' });
            
            db.run("DELETE FROM works WHERE id = ?", [id]);
            db.run("DELETE FROM comments WHERE work_id = ?", [id]);
            db.run("DELETE FROM likes WHERE work_id = ?", [id]);
            res.json({ message: '删除成功' });
        });
    });

    return router;
};
