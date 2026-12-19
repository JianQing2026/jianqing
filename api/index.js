const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(cors());
app.use(express.json());

// 数据库连接池（懒加载，第一次请求才初始化）
let pool;
function getPool() {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false }
    });
  }
  return pool;
}

// 自动加载 routes 文件夹里的接口
const routesPath = path.join(__dirname, '..', 'routes');
if (fs.existsSync(routesPath)) {
  fs.readdirSync(routesPath).forEach(file => {
    if (file.endsWith('.js')) {
      const routeName = file.replace('.js', '');
      app.use('/' + routeName, require('../routes/' + file)(getPool()));
    }
  });
}

// 健康检查接口
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: '服务运行正常' });
});

// Vercel Serverless 标准导出格式
module.exports = app;
