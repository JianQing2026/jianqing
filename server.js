const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// 连接数据库（Render环境下用data目录持久化）
const dbPath = path.join(__dirname, 'data', 'qingjian.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new sqlite3.Database(dbPath);

// 初始化数据表
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        bio TEXT DEFAULT '在文字里安放自己',
        create_time INTEGER NOT NULL
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS works (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        author_id INTEGER NOT NULL,
        author_name TEXT NOT NULL,
        genre TEXT NOT NULL,
        mood TEXT,
        topic_id INTEGER,
        views INTEGER DEFAULT 0,
        likes INTEGER DEFAULT 0,
        is_draft INTEGER DEFAULT 0,
        is_private INTEGER DEFAULT 0,
        create_time INTEGER NOT NULL,
        update_time INTEGER NOT NULL
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS comments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        work_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        username TEXT NOT NULL,
        content TEXT NOT NULL,
        create_time INTEGER NOT NULL
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS likes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        work_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        UNIQUE(work_id, user_id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS topics (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL,
        creator_id INTEGER,
        creator_name TEXT DEFAULT '官方',
        is_official INTEGER DEFAULT 1,
        create_time INTEGER NOT NULL
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS collections (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        work_id INTEGER,
        topic_id INTEGER,
        create_time INTEGER NOT NULL
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS letters (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sender_id INTEGER NOT NULL,
        sender_name TEXT NOT NULL,
        receiver_id INTEGER,
        content TEXT NOT NULL,
        is_anonymous INTEGER DEFAULT 1,
        is_drift INTEGER DEFAULT 1,
        penpal_pair_id INTEGER,
        create_time INTEGER NOT NULL
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS penpals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user1_id INTEGER NOT NULL,
        user2_id INTEGER NOT NULL,
        status INTEGER DEFAULT 1,
        create_time INTEGER NOT NULL
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS writing_days (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        date TEXT NOT NULL,
        UNIQUE(user_id, date)
    )`);

    // 初始化官方话题
    const initTopics = [
        ['关于离开', '那些生命里来了又走的人', '情感'],
        ['写给未来的自己', '给三年后的自己留一段话', '成长'],
        ['城市里的孤独', '人潮汹涌，你在哪一刻感到孤单', '生活'],
        ['夜与失眠', '凌晨三点，你在想什么', '情绪'],
        ['第一次心动', '还记得第一次喜欢一个人的感觉吗', '情感'],
        ['和父母的距离', '我们渐行渐远，又彼此牵挂', '情感'],
        ['理想与现实', '曾梦想仗剑天涯，后来工作忙没去', '成长'],
        ['毕业之后', '走出校门的那一天之后', '成长'],
        ['一个人的餐桌', '好好吃饭，是最朴素的治愈', '生活'],
        ['被治愈的瞬间', '那些让你突然觉得「活着真好」的时刻', '情绪']
    ];

    db.get("SELECT COUNT(*) as count FROM topics", (err, row) => {
        if (row.count === 0) {
            const stmt = db.prepare("INSERT INTO topics (title, description, category, creator_name, is_official, create_time) VALUES (?,?,?,?,1,?)");
            const now = Date.now();
            initTopics.forEach(t => stmt.run(t[0], t[1], t[2], '官方', now));
            stmt.finalize();
            console.log('官方话题初始化完成');
        }
    });
});

// 自动加载路由文件
const routesPath = path.join(__dirname, 'routes');
if (fs.existsSync(routesPath)) {
    fs.readdirSync(routesPath).forEach(file => {
        if (file.endsWith('.js')) {
            const routeName = file.replace('.js', '');
            app.use('/api/' + routeName, require('./routes/' + file)(db));
        }
    });
}

// 健康检查
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: '青简后端服务运行正常' });
});

// 前端页面路由（SPA单页应用）
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`青简服务已启动，端口：${PORT}`);
});
