// 前端只透過 HTTP 呼叫後端 API，從頭到尾不直接碰資料庫
const API = '/api';

// 目前登入者（null 表示未登入）
let currentUser = null;
// 目前使用者已收藏的 id 集合，用來判斷按鈕要顯示「收藏」還是「已收藏」
let savedAttractionIds = new Set();
let savedRestaurantIds = new Set();

// ---------- 分頁切換 ----------
document.querySelectorAll('.tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach((c) => c.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(tab.dataset.tab).classList.add('active');
    if (tab.dataset.tab === 'favorites') loadFavorites();
  });
});

// 把表單欄位轉成物件
function formToObject(form) {
  const data = {};
  new FormData(form).forEach((value, key) => {
    data[key] = value === '' ? null : value;
  });
  return data;
}

function stars(rating) {
  const r = Number(rating) || 0;
  return `⭐ ${r.toFixed(1)}`;
}

// 防止 XSS：把使用者輸入的特殊字元轉義後才放進 HTML
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// =============================================================
//  登入 / 註冊
// =============================================================
const authModal = document.getElementById('auth-modal');
const authMsg = document.getElementById('auth-msg');

document.getElementById('show-login-btn').addEventListener('click', () => {
  authModal.classList.remove('hidden');
});
document.getElementById('close-auth').addEventListener('click', () => {
  authModal.classList.add('hidden');
  authMsg.textContent = '';
});

// 登入 / 註冊 子分頁切換
document.querySelectorAll('.auth-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.auth-tab').forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    const isLogin = tab.dataset.auth === 'login';
    document.getElementById('login-form').classList.toggle('hidden', !isLogin);
    document.getElementById('register-form').classList.toggle('hidden', isLogin);
    authMsg.textContent = '';
  });
});

// 登入
document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(formToObject(e.target)),
  });
  const data = await res.json();
  if (res.ok) {
    authModal.classList.add('hidden');
    e.target.reset();
    await refreshAuth();
  } else {
    authMsg.textContent = data.error || '登入失敗';
  }
});

// 註冊
document.getElementById('register-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const res = await fetch(`${API}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(formToObject(e.target)),
  });
  const data = await res.json();
  if (res.ok) {
    authModal.classList.add('hidden');
    e.target.reset();
    await refreshAuth();
  } else {
    authMsg.textContent = data.error || '註冊失敗';
  }
});

// 登出
document.getElementById('logout-btn').addEventListener('click', async () => {
  await fetch(`${API}/auth/logout`, { method: 'POST' });
  await refreshAuth();
});

// 向後端查詢目前登入狀態並更新畫面
async function refreshAuth() {
  try {
    const res = await fetch(`${API}/auth/me`);
    currentUser = res.ok ? await res.json() : null;
  } catch {
    currentUser = null;
  }
  updateUserBox();
  await loadSavedIds();
  // 重新渲染清單，讓收藏按鈕狀態正確
  loadAttractions();
  loadRestaurants();
  loadFavorites();
}

function updateUserBox() {
  const greeting = document.getElementById('user-greeting');
  const logoutBtn = document.getElementById('logout-btn');
  const showLoginBtn = document.getElementById('show-login-btn');
  if (currentUser) {
    greeting.textContent = `👋 ${currentUser.display_name || currentUser.username}`;
    greeting.classList.remove('hidden');
    logoutBtn.classList.remove('hidden');
    showLoginBtn.classList.add('hidden');
  } else {
    greeting.classList.add('hidden');
    logoutBtn.classList.add('hidden');
    showLoginBtn.classList.remove('hidden');
  }
}

// 載入目前使用者已收藏的 id（未登入則清空）
async function loadSavedIds() {
  savedAttractionIds = new Set();
  savedRestaurantIds = new Set();
  if (!currentUser) return;
  try {
    const [a, r] = await Promise.all([
      fetch(`${API}/favorites/attractions`).then((x) => x.json()),
      fetch(`${API}/favorites/restaurants`).then((x) => x.json()),
    ]);
    a.forEach((item) => savedAttractionIds.add(item.id));
    r.forEach((item) => savedRestaurantIds.add(item.id));
  } catch {
    // 忽略
  }
}

// =============================================================
//  景點
// =============================================================
async function loadAttractions() {
  const list = document.getElementById('attractions-list');
  try {
    const res = await fetch(`${API}/attractions`);
    const items = await res.json();
    if (items.length === 0) {
      list.innerHTML = '<div class="empty">目前還沒有景點，先新增一筆吧！</div>';
      return;
    }
    list.innerHTML = items.map((a) => attractionCard(a)).join('');
  } catch (err) {
    list.innerHTML = '<div class="empty">載入失敗，請確認後端與資料庫是否正常。</div>';
  }
}

function attractionCard(a) {
  const saved = savedAttractionIds.has(a.id);
  const favBtn = currentUser
    ? `<button class="fav-btn ${saved ? 'saved' : ''}" onclick="toggleFav('attractions', ${a.id}, ${saved})">
         ${saved ? '★ 已收藏' : '☆ 收藏'}
       </button>`
    : '';
  return `
    <div class="item">
      <button class="delete-btn" onclick="deleteItem('attractions', ${a.id})">刪除</button>
      <h3>${escapeHtml(a.name)}</h3>
      <div class="meta">${escapeHtml(a.city || '')} ${a.address ? '・' + escapeHtml(a.address) : ''}</div>
      <span class="rating">${stars(a.rating)}</span>
      ${a.description ? `<div class="desc">${escapeHtml(a.description)}</div>` : ''}
      ${favBtn}
    </div>`;
}

document.getElementById('attraction-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const res = await fetch(`${API}/attractions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(formToObject(e.target)),
  });
  if (res.ok) {
    e.target.reset();
    loadAttractions();
  } else {
    const err = await res.json();
    alert('新增失敗：' + (err.error || '未知錯誤'));
  }
});

// =============================================================
//  美食
// =============================================================
async function loadRestaurants() {
  const list = document.getElementById('restaurants-list');
  try {
    const res = await fetch(`${API}/restaurants`);
    const items = await res.json();
    if (items.length === 0) {
      list.innerHTML = '<div class="empty">目前還沒有店家，先新增一筆吧！</div>';
      return;
    }
    list.innerHTML = items.map((r) => restaurantCard(r)).join('');
  } catch (err) {
    list.innerHTML = '<div class="empty">載入失敗，請確認後端與資料庫是否正常。</div>';
  }
}

function restaurantCard(r) {
  const saved = savedRestaurantIds.has(r.id);
  const favBtn = currentUser
    ? `<button class="fav-btn ${saved ? 'saved' : ''}" onclick="toggleFav('restaurants', ${r.id}, ${saved})">
         ${saved ? '★ 已收藏' : '☆ 收藏'}
       </button>`
    : '';
  return `
    <div class="item">
      <button class="delete-btn" onclick="deleteItem('restaurants', ${r.id})">刪除</button>
      <h3>${escapeHtml(r.name)}</h3>
      <div class="meta">${escapeHtml(r.city || '')} ${r.address ? '・' + escapeHtml(r.address) : ''}</div>
      ${r.cuisine_type ? `<span class="tag">${escapeHtml(r.cuisine_type)}</span>` : ''}
      ${r.price_range ? `<span class="tag">${escapeHtml(r.price_range)}</span>` : ''}
      <span class="rating">${stars(r.rating)}</span>
      ${r.description ? `<div class="desc">${escapeHtml(r.description)}</div>` : ''}
      ${favBtn}
    </div>`;
}

document.getElementById('restaurant-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const res = await fetch(`${API}/restaurants`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(formToObject(e.target)),
  });
  if (res.ok) {
    e.target.reset();
    loadRestaurants();
  } else {
    const err = await res.json();
    alert('新增失敗：' + (err.error || '未知錯誤'));
  }
});

// =============================================================
//  收藏（切換收藏 / 取消收藏）
// =============================================================
async function toggleFav(type, id, isSaved) {
  if (!currentUser) {
    alert('請先登入');
    return;
  }
  const method = isSaved ? 'DELETE' : 'POST';
  const res = await fetch(`${API}/favorites/${type}/${id}`, { method });
  if (res.ok) {
    await loadSavedIds();
    loadAttractions();
    loadRestaurants();
    loadFavorites();
  } else {
    const err = await res.json();
    alert('操作失敗：' + (err.error || '未知錯誤'));
  }
}

// 載入「我的收藏」分頁內容
async function loadFavorites() {
  const hint = document.getElementById('favorites-login-hint');
  const content = document.getElementById('favorites-content');
  if (!currentUser) {
    hint.classList.remove('hidden');
    content.classList.add('hidden');
    return;
  }
  hint.classList.add('hidden');
  content.classList.remove('hidden');

  const favA = document.getElementById('fav-attractions-list');
  const favR = document.getElementById('fav-restaurants-list');
  try {
    const [attractions, restaurants] = await Promise.all([
      fetch(`${API}/favorites/attractions`).then((x) => x.json()),
      fetch(`${API}/favorites/restaurants`).then((x) => x.json()),
    ]);

    favA.innerHTML = attractions.length
      ? attractions.map((a) => attractionCard(a)).join('')
      : '<div class="empty">還沒有收藏任何景點。</div>';

    favR.innerHTML = restaurants.length
      ? restaurants.map((r) => restaurantCard(r)).join('')
      : '<div class="empty">還沒有收藏任何店家。</div>';
  } catch {
    favA.innerHTML = '<div class="empty">載入收藏失敗。</div>';
    favR.innerHTML = '';
  }
}

// =============================================================
//  共用：刪除
// =============================================================
async function deleteItem(type, id) {
  if (!confirm('確定要刪除這筆資料嗎？')) return;
  const res = await fetch(`${API}/${type}/${id}`, { method: 'DELETE' });
  if (res.ok) {
    await loadSavedIds();
    type === 'attractions' ? loadAttractions() : loadRestaurants();
    loadFavorites();
  } else {
    alert('刪除失敗');
  }
}

// =============================================================
//  初始化
// =============================================================
refreshAuth();
