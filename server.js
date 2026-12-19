const express = require('express');
const path = require('path');
const cors = require('cors');
const { Pool } = require('pg');
const fs = require('fs');

const app = express();

// 基础中间件
app.use(cors());
app.use(express.json());
// 托管 public 静态文件
app.use(express.static(path.join(__dirname, 'public')));

// 数据库连接池
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

// 初始化数据表
async function initTables() {
  const client = await pool.connect();
  try {
    await client.query(`CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      bio TEXT DEFAULT '在文字里安放自己',
      create_time BIGINT NOT NULL
    )`);

    await client.query(`CREATE TABLE IF NOT EXISTS works (
      id SERIAL PRIMARY KEY,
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
      create_time BIGINT NOT NULL,
      update_time BIGINT NOT NULL
    )`);

    await client.query(`CREATE TABLE IF NOT EXISTS comments (
      id SERIAL PRIMARY KEY,
      work_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      username TEXT NOT NULL,
      content TEXT NOT NULL,
      create_time BIGINT NOT NULL
    )`);

    await client.query(`CREATE TABLE IF NOT EXISTS likes (
      id SERIAL PRIMARY KEY,
      work_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      UNIQUE(work_id, user_id)
    )`);

    await client.query(`CREATE TABLE IF NOT EXISTS topics (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      creator_id INTEGER,
      creator_name TEXT DEFAULT '官方',
      is_official INTEGER DEFAULT 1,
      create_time BIGINT NOT NULL
    )`);

    await client.query(`CREATE TABLE IF NOT EXISTS writing_days (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      UNIQUE(user_id, date)
    )`);

    const res = await client.query("SELECT COUNT(*) as count FROM topics");
    if (res.rows[0].count === 0) {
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
      const now = Date.now();
      for (const t of initTopics) {
        await client.query(
          "INSERT INTO topics (title, description, category, creator_name, is_official, create_time) VALUES ($1,$2,$3,'官方',1,$4)",
          [t[0], t[1], t[2], now]
        );
      }
    }
  } finally {
    client.release();
  }
}
initTables().catch(console.error);

// 自动加载路由
const routesPath = path.join(__dirname, 'routes');
if (fs.existsSync(routesPath)) {
  fs.readdirSync(routesPath).forEach(file => {
    if (file.endsWith('.js')) {
      const routeName = file.replace('.js', '');
      app.use('/api/' + routeName, require('./routes/' + file)(pool));
    }
  });
}

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: '青简后端服务运行正常' });
});

// 单页应用回退：所有非接口请求返回首页
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Vercel Serverless 导出（核心：去掉 listen，直接导出 app）
module.exports = app;
