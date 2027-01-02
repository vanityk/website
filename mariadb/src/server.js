// 後端主程式：Express 伺服器
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const express = require('express');
const session = require('express-session');
const { testConnection } = require('./db');

const attractionsRouter = require('./routes/attractions');
const restaurantsRouter = require('./routes/restaurants');
const authRouter = require('./routes/auth');
const favoritesRouter = require('./routes/favorites');
const commentsRouter = require('./routes/comments');
const adminRouter = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;

// 解析 JSON 請求 body
app.use(express.json());

// 允許外層前端網頁跨來源存取 API（需放在路由註冊之前）
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

// Session 設定：登入後把使用者資訊存在伺服器端的 session，
// 瀏覽器只持有一個 session cookie，不會接觸到資料庫帳密
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'please_change_this_secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,            // 禁止前端 JS 讀取 cookie，降低 XSS 風險
      sameSite: 'lax',
      maxAge: 1000 * 60 * 60 * 24, // cookie 有效一天
    },
  })
);

// 禁止瀏覽器與 CDN（例如 Cloudflare）快取會員／收藏／管理員等個人化 API 回應
app.use(['/api/auth', '/api/favorites', '/api/admin', '/api/comments'], (req, res, next) => {
  res.set('Cache-Control', 'private, no-store, no-cache, must-revalidate, max-age=0');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  res.set('Vary', 'Cookie');
  res.set('CDN-Cache-Control', 'no-store');
  res.set('Cloudflare-CDN-Cache-Control', 'no-store');
  next();
});

// 提供前端靜態檔案（public 資料夾）
app.use(express.static(path.join(__dirname, '..', 'public')));

// API 路由
app.use('/api/auth', authRouter);            // 註冊 / 登入 / 登出 / 忘記密碼
app.use('/api/favorites', favoritesRouter);  // 個人收藏
app.use('/api/comments', commentsRouter);    // 景點與餐廳留言
app.use('/api/admin', adminRouter);          // 管理員後台
app.use('/api/attractions', attractionsRouter);
app.use('/api/restaurants', restaurantsRouter);

// 簡單的健康檢查端點
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// 啟動伺服器
app.listen(PORT, async () => {
  console.log(`🚀 伺服器已啟動： http://localhost:${PORT}`);
  await testConnection();
});
