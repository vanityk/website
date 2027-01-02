// js/site-features.js
// 全站互動功能：首頁輪播、景點美食幸運輪盤、雜湊密碼會員／帳號管理／忘記密碼 Gmail 驗證、
// 我的最愛，以及支援本人編輯(edited)與刪除＋管理員刪文的留言系統
(function () {
  const LS_USER_KEY = 'liujiao_demo_user';
  const LS_USERS_DB_KEY = 'liujiao_demo_users_db';
  const LS_FAVS_PREFIX = 'liujiao_favs_';
  const LS_COMMENTS_KEY = 'liujiao_comments_v2';
  const LS_RESET_KEY = 'liujiao_demo_reset_codes';

  const appState = {
    user: null,          // { id, username, email, display_name, role, mode: 'server' | 'local' }
    backendOnline: false,
    favorites: [],       // [{ uniqueKey, itemType, id, name, note }]
    wheelRestaurants: [],
    wheelRotation: 0,
    wheelSpinning: false,
    wheelWinner: null,
    activeDetailKey: null,
    editingCommentId: null,
    forgotEmail: ''
  };

  function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateTime(raw) {
    if (!raw) return '';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return String(raw);
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function getCatalog() {
    return window.LIUJIAO_CATALOG || { attractions: [], restaurants: [], all: [] };
  }

  function findItemByKey(key) {
    return getCatalog().all.find(i => i.uniqueKey === key) || null;
  }

  function findItemByTypeAndIdOrName(type, id, name) {
    const list = type === 'attraction' ? getCatalog().attractions : getCatalog().restaurants;
    return list.find(i => (id && String(i.id) === String(id)) || (name && i.name === name)) || null;
  }

  function getLocalUsersDB() {
    let raw = [];
    try {
      raw = JSON.parse(localStorage.getItem(LS_USERS_DB_KEY) || '[]');
    } catch (_) {
      raw = [];
    }
    const { users, changed } = window.LiujiaoHash.normalizeAndSeedLocalUsers(raw);
    if (changed) saveLocalUsersDB(users);
    return users;
  }

  function saveLocalUsersDB(users) {
    try {
      localStorage.setItem(LS_USERS_DB_KEY, JSON.stringify(users));
    } catch (_) {}
  }

  /* =========================================================
     1. 首頁團隊實拍照片輪播（自動播放 + 箭頭 + 圓點 + 手機滑動）
     ========================================================= */
  function initHeroCarousel() {
    const root = document.getElementById('hero-carousel');
    if (!root) return;

    const slides = Array.from(root.querySelectorAll('.carousel-slide'));
    const dotsWrap = document.getElementById('carousel-dots');
    const prevBtn = document.getElementById('carousel-prev');
    const nextBtn = document.getElementById('carousel-next');
    if (!slides.length || !dotsWrap) return;

    let current = 0;
    let timer = null;
    let touchStartX = 0;

    dotsWrap.innerHTML = slides
      .map((_, i) => `<button type="button" class="carousel-dot ${i === 0 ? 'is-active' : ''}" aria-label="切換至第 ${i + 1} 張"></button>`)
      .join('');
    const dots = Array.from(dotsWrap.querySelectorAll('.carousel-dot'));

    function goTo(index) {
      current = (index + slides.length) % slides.length;
      slides.forEach((s, i) => s.classList.toggle('is-active', i === current));
      dots.forEach((d, i) => d.classList.toggle('is-active', i === current));
    }

    function startAuto() {
      stopAuto();
      timer = setInterval(() => goTo(current + 1), 7500);
    }

    function stopAuto() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    }

    if (prevBtn) prevBtn.addEventListener('click', () => { goTo(current - 1); startAuto(); });
    if (nextBtn) nextBtn.addEventListener('click', () => { goTo(current + 1); startAuto(); });
    dots.forEach((dot, i) => dot.addEventListener('click', () => { goTo(i); startAuto(); }));

    root.addEventListener('mouseenter', stopAuto);
    root.addEventListener('mouseleave', startAuto);

    root.addEventListener('touchstart', e => {
      touchStartX = e.changedTouches[0].clientX;
    }, { passive: true });

    root.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 40) {
        goTo(dx > 0 ? current - 1 : current + 1);
        startAuto();
      }
    }, { passive: true });

    startAuto();
  }

  /* =========================================================
     2. API 代理呼叫工具
     ========================================================= */
  async function apiProxy(endpoint, options = {}) {
    const query = options.query ? `&${new URLSearchParams(options.query).toString()}` : '';
    const res = await fetch(`api/proxy.php?endpoint=${encodeURIComponent(endpoint)}${query}`, {
      method: options.method || 'GET',
      headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
      credentials: 'same-origin',
      cache: 'no-store'
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error('PROXY_UNAVAILABLE');
    }
    const data = await res.json();
    if (res.status === 502) {
      throw new Error('BACKEND_OFFLINE');
    }
    return { ok: res.ok, status: res.status, data };
  }

  /* =========================================================
     3. 會員登入／登出／忘記密碼／帳號管理 ＆ 我的最愛
     ========================================================= */
  function getLocalFavKey(usernameOverride) {
    const uid = usernameOverride || (appState.user ? appState.user.username : 'guest');
    return `${LS_FAVS_PREFIX}${uid}`;
  }

  function loadLocalFavorites() {
    try {
      const raw = localStorage.getItem(getLocalFavKey());
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalFavorites(list) {
    try {
      localStorage.setItem(getLocalFavKey(), JSON.stringify(list));
    } catch (_) {}
  }

  async function initAuthAndFavorites() {
    // 確保本機帳號庫完成雜湊正規化與預設管理員初始化
    getLocalUsersDB();

    try {
      const me = await apiProxy('auth/me');
      appState.backendOnline = true;
      if (me.ok && me.data && me.data.id) {
        appState.user = Object.assign({ mode: 'server', role: me.data.role || 'user' }, me.data);
      }
    } catch (_) {
      appState.backendOnline = false;
      try {
        const cached = localStorage.getItem(LS_USER_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          const dbUser = getLocalUsersDB().find(u => u.username === parsed.username);
          if (dbUser) {
            appState.user = {
              id: dbUser.id,
              username: dbUser.username,
              email: dbUser.email,
              display_name: dbUser.display_name,
              role: dbUser.role || 'user',
              mode: 'local'
            };
          } else {
            localStorage.removeItem(LS_USER_KEY);
          }
        }
      } catch (__) {}
    }

    renderAuthNav();
    await loadFavorites();
  }

  async function loadFavorites() {
    if (appState.backendOnline && appState.user && appState.user.mode === 'server') {
      try {
        const [aRes, rRes] = await Promise.all([
          apiProxy('favorites/attractions'),
          apiProxy('favorites/restaurants')
        ]);
        const list = [];
        if (aRes.ok && Array.isArray(aRes.data)) {
          aRes.data.forEach(row => {
            list.push({
              uniqueKey: `attraction:${row.id}`,
              itemType: 'attraction',
              id: row.id,
              name: row.name,
              note: row.note || ''
            });
          });
        }
        if (rRes.ok && Array.isArray(rRes.data)) {
          rRes.data.forEach(row => {
            list.push({
              uniqueKey: `restaurant:${row.id}`,
              itemType: 'restaurant',
              id: row.id,
              name: row.name,
              note: row.note || ''
            });
          });
        }
        appState.favorites = list;
        syncFavoritesUI();
        return;
      } catch (_) {
        appState.backendOnline = false;
      }
    }

    appState.favorites = loadLocalFavorites();
    syncFavoritesUI();
  }

  function isFavorite(itemType, id, name) {
    return appState.favorites.some(
      f =>
        f.itemType === itemType &&
        ((id && String(f.id) === String(id)) || (name && f.name === name))
    );
  }

  async function toggleFavoriteByKey(uniqueKey) {
    const item = findItemByKey(uniqueKey);
    if (!item) return;

    const existingIdx = appState.favorites.findIndex(
      f =>
        f.itemType === item.itemType &&
        (String(f.id) === String(item.id) || f.name === item.name)
    );

    const canSyncServer =
      appState.backendOnline &&
      appState.user &&
      appState.user.mode === 'server' &&
      Number(item.id) > 0 &&
      Number(item.id) < 100;

    if (existingIdx >= 0) {
      if (canSyncServer) {
        const path = item.itemType === 'attraction' ? `favorites/attractions/${item.id}` : `favorites/restaurants/${item.id}`;
        try { await apiProxy(path, { method: 'DELETE' }); } catch (_) {}
      }
      appState.favorites.splice(existingIdx, 1);
    } else {
      if (canSyncServer) {
        const path = item.itemType === 'attraction' ? `favorites/attractions/${item.id}` : `favorites/restaurants/${item.id}`;
        try { await apiProxy(path, { method: 'POST', body: { note: '' } }); } catch (_) {}
      }
      appState.favorites.unshift({
        uniqueKey: item.uniqueKey,
        itemType: item.itemType,
        id: item.id,
        name: item.name,
        note: ''
      });
    }

    if (!canSyncServer) {
      saveLocalFavorites(appState.favorites);
    }
    syncFavoritesUI();
  }

  function updateFavoriteNote(uniqueKey, noteValue) {
    const target = appState.favorites.find(f => f.uniqueKey === uniqueKey);
    if (!target) return;
    target.note = noteValue;
    saveLocalFavorites(appState.favorites);
  }

  function syncFavoritesUI() {
    const countEl = document.getElementById('nav-fav-count');
    if (countEl) countEl.textContent = String(appState.favorites.length);
    const mobileBadge = document.getElementById('mobile-tab-fav-count');
    if (mobileBadge) {
      mobileBadge.textContent = String(appState.favorites.length);
      mobileBadge.hidden = appState.favorites.length === 0;
    }

    renderFavoritesSection();

    if (window.LIUJIAO_CATALOG && typeof window.LIUJIAO_CATALOG.refreshCards === 'function') {
      window.LIUJIAO_CATALOG.refreshCards();
    }

    document.dispatchEvent(new CustomEvent('liujiao:favorites-changed', {
      detail: { favorites: appState.favorites.slice() }
    }));
  }

  function getFavOrderStorageKey() {
    return `liujiao_fav_order_${appState.user ? appState.user.username : 'guest'}`;
  }

  function saveFavOrder() {
    try {
      const order = appState.favorites.map(f => f.uniqueKey);
      localStorage.setItem(getFavOrderStorageKey(), JSON.stringify(order));
    } catch (_) {}
  }

  function applySavedFavOrder() {
    try {
      const raw = localStorage.getItem(getFavOrderStorageKey());
      if (!raw) return;
      const order = JSON.parse(raw);
      if (!Array.isArray(order) || !order.length) return;
      const rank = new Map(order.map((k, idx) => [k, idx]));
      appState.favorites.sort((a, b) => {
        const ra = rank.has(a.uniqueKey) ? rank.get(a.uniqueKey) : 9999;
        const rb = rank.has(b.uniqueKey) ? rank.get(b.uniqueKey) : 9999;
        return ra - rb;
      });
    } catch (_) {}
  }

  function moveFavorite(fromIdx, toIdx) {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    if (fromIdx >= appState.favorites.length || toIdx >= appState.favorites.length) return;
    const [moved] = appState.favorites.splice(fromIdx, 1);
    appState.favorites.splice(toIdx, 0, moved);
    saveFavOrder();
    renderFavoritesSection();
  }

  function buildFavFocusCard(item) {
    if (!item) {
      return '<div class="tf-map-focus"><p class="tf-map-focus-empty">收藏景點後，這裡會顯示站點資訊與導航按鈕。</p></div>';
    }
    return `
      <div class="tf-map-focus">
        <div class="tf-map-focus-info">
          <h3 class="tf-map-focus-title">${escapeHTML(item.name)}</h3>
          <p class="tf-map-focus-addr">停車：${escapeHTML(item.parking_name || item.address || '')}</p>
        </div>
        <a href="${escapeHTML(item.map_url || '#')}" target="_blank" rel="noopener noreferrer" class="tf-focus-nav-btn">
          Google 導航 ↗
        </a>
      </div>
    `;
  }

  function highlightFavSelection(key, scrollIntoView) {
    if (!key) return;
    appState.selectedFavKey = key;

    document.querySelectorAll('#fav-map-stage .tf-map-pin').forEach(pin => {
      const active = pin.getAttribute('data-fav-pin-key') === key;
      pin.classList.toggle('is-active', active);
      const num = pin.querySelector('.tf-pin-num');
      if (num) num.setAttribute('fill', active ? '#332C27' : '#FAF8F5');
    });

    let matched = null;
    document.querySelectorAll('#favorites-list .fav-item-card').forEach(card => {
      const active = card.getAttribute('data-fav-card-key') === key;
      card.classList.toggle('is-selected', active);
      if (active) matched = card;
    });

    const fav = appState.favorites.find(f => f.uniqueKey === key);
    const full = fav ? (findItemByKey(fav.uniqueKey) || findItemByTypeAndIdOrName(fav.itemType, fav.id, fav.name)) : null;
    const focusSlot = document.getElementById('fav-map-focus-slot');
    if (focusSlot) focusSlot.innerHTML = buildFavFocusCard(full || fav || null);

    if (scrollIntoView && matched) {
      matched.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function renderFavoritesSvgMap() {
    const stage = document.getElementById('fav-map-stage');
    const focusSlot = document.getElementById('fav-map-focus-slot');
    if (!stage) return;

    const entries = appState.favorites.map((fav, idx) => {
      const full = findItemByKey(fav.uniqueKey) || findItemByTypeAndIdOrName(fav.itemType, fav.id, fav.name);
      return {
        fav,
        full,
        stepNumber: idx + 1,
        pos: (full && full.map_pos) || { x: 200, y: 160 }
      };
    });

    if (!entries.length) {
      stage.innerHTML = `
        <svg class="tf-svg-map" viewBox="0 0 400 320" role="img" aria-label="六腳互動路線圖">
          <rect width="400" height="320" rx="14" fill="#FAF8F5" />
          <path d="M 10 92 Q 110 42 210 74 T 390 52" fill="none" stroke="#C9D3C0" stroke-width="18" stroke-linecap="round" opacity="0.65" />
          <text x="292" y="54" fill="#68735E" font-size="10" letter-spacing="1">朴子溪</text>
          <path d="M 24 176 L 376 196" fill="none" stroke="#E6DFD3" stroke-width="6" stroke-linecap="round" />
          <path d="M 192 26 L 166 298" fill="none" stroke="#E6DFD3" stroke-width="6" stroke-linecap="round" />
          <text x="316" y="191" fill="#8A7F76" font-size="9">南宮路</text>
          <text x="200" y="160" text-anchor="middle" dominant-baseline="central" fill="#6E635B" font-size="13" font-weight="600">收藏景點後，這裡會自動連出你的路線</text>
        </svg>
      `;
      if (focusSlot) focusSlot.innerHTML = buildFavFocusCard(null);
      return;
    }

    if (!entries.some(e => e.fav.uniqueKey === appState.selectedFavKey)) {
      appState.selectedFavKey = entries[0].fav.uniqueKey;
    }

    const pathD = entries.length > 1
      ? entries.map((e, i) => `${i === 0 ? 'M' : 'L'} ${e.pos.x} ${e.pos.y}`).join(' ')
      : '';

    const routeLineHTML = pathD
      ? `<path d="${pathD}" fill="none" stroke="#5C3D2E" stroke-width="3" stroke-dasharray="7 6" stroke-linecap="round" stroke-linejoin="round" opacity="0.72" />`
      : '';

    const pinsHTML = entries.map(e => {
      const active = e.fav.uniqueKey === appState.selectedFavKey;
      const pinColor = e.fav.itemType === 'restaurant' ? '#B47B2B' : '#5C3D2E';
      const label = e.fav.name.length > 7 ? `${e.fav.name.slice(0, 7)}…` : e.fav.name;
      const labelY = e.pos.y > 240 ? e.pos.y - 22 : e.pos.y + 28;
      return `
        <g class="tf-map-pin ${active ? 'is-active' : ''}" data-fav-pin-key="${escapeHTML(e.fav.uniqueKey)}" transform="translate(${e.pos.x}, ${e.pos.y})" role="button" tabindex="0" aria-label="${escapeHTML(e.fav.name)}">
          <circle class="tf-pin-halo" r="18" fill="${pinColor}" opacity="0.16" />
          <circle class="tf-pin-dot" r="13" fill="${active ? '#E5B54B' : pinColor}" stroke="#FAF8F5" stroke-width="2.5" />
          <text class="tf-pin-num" text-anchor="middle" dominant-baseline="central" fill="${active ? '#332C27' : '#FAF8F5'}" font-size="11" font-weight="700">${e.stepNumber}</text>
          <text class="tf-pin-label" x="0" y="${labelY - e.pos.y}" text-anchor="middle" fill="#332C27" font-size="11" font-weight="600">${escapeHTML(label)}</text>
        </g>
      `;
    }).join('');

    stage.innerHTML = `
      <svg class="tf-svg-map" viewBox="0 0 400 320" role="img" aria-label="我的最愛互動路線圖">
        <rect width="400" height="320" rx="14" fill="#FAF8F5" />
        <path d="M 10 92 Q 110 42 210 74 T 390 52" fill="none" stroke="#C9D3C0" stroke-width="18" stroke-linecap="round" opacity="0.65" />
        <text x="292" y="54" fill="#68735E" font-size="10" letter-spacing="1">朴子溪</text>
        <path d="M 24 176 L 376 196" fill="none" stroke="#E6DFD3" stroke-width="6" stroke-linecap="round" />
        <path d="M 192 26 L 166 298" fill="none" stroke="#E6DFD3" stroke-width="6" stroke-linecap="round" />
        <text x="316" y="191" fill="#8A7F76" font-size="9">南宮路</text>
        ${routeLineHTML}
        ${pinsHTML}
      </svg>
    `;

    stage.querySelectorAll('[data-fav-pin-key]').forEach(pin => {
      const activate = () => highlightFavSelection(pin.getAttribute('data-fav-pin-key'), true);
      pin.addEventListener('click', activate);
      pin.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      });
    });

    const selectedEntry = entries.find(e => e.fav.uniqueKey === appState.selectedFavKey) || entries[0];
    if (focusSlot) focusSlot.innerHTML = buildFavFocusCard(selectedEntry.full || selectedEntry.fav);
  }

  function renderFavoritesSection() {
    const listEl = document.getElementById('favorites-list');
    const routeBtn = document.getElementById('favorites-route-btn');
    const hintEl = document.getElementById('favorites-mode-hint');
    if (!listEl) return;

    applySavedFavOrder();

    if (hintEl) {
      if (appState.user) {
        const modeText = appState.user.mode === 'server' ? '已同步 MariaDB 會員資料庫' : '已於本機瀏覽器儲存';
        hintEl.textContent = `你好，${appState.user.display_name || appState.user.username}！你的收藏清單${modeText}，拖曳或點上下鈕就能調整路線順序。`;
      } else {
        hintEl.textContent = '目前為訪客收藏模式（登入後可綁定專屬帳號），拖曳或點上下鈕調整順序即可連動右側路線圖。';
      }
    }

    if (!appState.favorites.length) {
      listEl.innerHTML = `
        <div class="favorites-empty">
          目前還沒有收藏任何景點或美食。<br>
          到「<a href="spots.html" style="color:#E2BE68;">景點與美食</a>」點擊卡片上的 <strong>收藏</strong>，就能在這裡排專屬路線。
        </div>
      `;
      if (routeBtn) routeBtn.disabled = true;
      renderFavoritesSvgMap();
      return;
    }

    if (routeBtn) routeBtn.disabled = false;

    const total = appState.favorites.length;
    listEl.innerHTML = appState.favorites
      .map((fav, idx) => {
        const full = findItemByKey(fav.uniqueKey) || findItemByTypeAndIdOrName(fav.itemType, fav.id, fav.name);
        const typeLabel = fav.itemType === 'attraction' ? '觀光景點' : '在地美食';
        const parking = full ? full.parking_name : '附近停車區';
        const mapUrl = full ? full.map_url : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fav.name + ' 嘉義縣六腳鄉')}`;
        const parkingUrl = full ? full.parking_map_url : mapUrl;
        const selected = fav.uniqueKey === appState.selectedFavKey;

        return `
          <div class="fav-sort-row" draggable="true" data-fav-idx="${idx}">
            <div class="fav-order-col" aria-label="第 ${idx + 1} 站">
              <span class="fav-step-badge">${idx + 1}</span>
              <span class="fav-drag-handle" title="拖曳調整順序" aria-hidden="true">⋮⋮</span>
            </div>
            <article class="fav-item-card ${selected ? 'is-selected' : ''}" data-fav-card-key="${escapeHTML(fav.uniqueKey)}">
              <div class="fav-item-head">
                <h3>${escapeHTML(fav.name)}</h3>
                <div class="fav-head-right">
                  <span class="fav-type-pill">${typeLabel}</span>
                  <div class="fav-move-btns">
                    <button type="button" class="fav-move-btn" data-fav-move-up="${idx}" ${idx === 0 ? 'disabled' : ''} aria-label="上移" title="上移">↑</button>
                    <button type="button" class="fav-move-btn" data-fav-move-down="${idx}" ${idx === total - 1 ? 'disabled' : ''} aria-label="下移" title="下移">↓</button>
                  </div>
                </div>
              </div>
              <p class="tf-address">停車：${escapeHTML(parking)}</p>
              <input
                type="text"
                class="fav-note-input"
                placeholder="新增行程備註（例：下午三點來吃豆花）"
                value="${escapeHTML(fav.note || '')}"
                data-fav-note="${escapeHTML(fav.uniqueKey)}"
              >
              <div class="fav-item-actions">
                <a href="${escapeHTML(mapUrl)}" target="_blank" rel="noopener noreferrer" class="tf-action-link">地點導航</a>
                <a href="${escapeHTML(parkingUrl)}" target="_blank" rel="noopener noreferrer" class="tf-action-link">停車位置</a>
                <button type="button" class="fav-remove-btn" data-fav-remove="${escapeHTML(fav.uniqueKey)}">移除</button>
              </div>
            </article>
          </div>
        `;
      })
      .join('');

    listEl.querySelectorAll('[data-fav-remove]').forEach(btn => {
      btn.addEventListener('click', () => {
        toggleFavoriteByKey(btn.getAttribute('data-fav-remove'));
        saveFavOrder();
      });
    });

    listEl.querySelectorAll('[data-fav-note]').forEach(input => {
      input.addEventListener('change', () => updateFavoriteNote(input.getAttribute('data-fav-note'), input.value));
    });

    listEl.querySelectorAll('[data-fav-move-up]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-fav-move-up'));
        moveFavorite(i, i - 1);
      });
    });

    listEl.querySelectorAll('[data-fav-move-down]').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = Number(btn.getAttribute('data-fav-move-down'));
        moveFavorite(i, i + 1);
      });
    });

    let dragFromIdx = -1;
    listEl.querySelectorAll('.fav-sort-row').forEach(row => {
      const idx = Number(row.getAttribute('data-fav-idx'));
      const card = row.querySelector('.fav-item-card');
      if (card) {
        const key = card.getAttribute('data-fav-card-key');
        card.addEventListener('mouseenter', () => highlightFavSelection(key, false));
        card.addEventListener('click', e => {
          if (e.target.closest('a, button, input')) return;
          highlightFavSelection(key, false);
        });
      }

      row.addEventListener('dragstart', e => {
        dragFromIdx = idx;
        row.classList.add('is-dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', String(idx));
        }
      });

      row.addEventListener('dragover', e => {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        row.classList.add('is-drag-over');
      });

      row.addEventListener('dragleave', () => {
        row.classList.remove('is-drag-over');
      });

      row.addEventListener('drop', e => {
        e.preventDefault();
        row.classList.remove('is-drag-over');
        if (dragFromIdx >= 0 && dragFromIdx !== idx) {
          moveFavorite(dragFromIdx, idx);
        }
        dragFromIdx = -1;
      });

      row.addEventListener('dragend', () => {
        dragFromIdx = -1;
        listEl.querySelectorAll('.fav-sort-row').forEach(r => {
          r.classList.remove('is-dragging', 'is-drag-over');
        });
      });
    });

    renderFavoritesSvgMap();
  }

  function openGoogleMapsDrivingRoute() {
    if (!appState.favorites.length) return;
    const places = appState.favorites.map(fav => {
      const full = findItemByKey(fav.uniqueKey) || findItemByTypeAndIdOrName(fav.itemType, fav.id, fav.name);
      const rawAddr = (full && full.address) || fav.name || '嘉義縣六腳鄉';
      return String(rawAddr).replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '').trim();
    });

    let url = '';
    if (places.length === 1) {
      url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(places[0])}&travelmode=driving`;
    } else {
      const origin = places[0];
      const destination = places[places.length - 1];
      const midStops = places.slice(1, -1);
      const wpParam = midStops.length ? `&waypoints=${encodeURIComponent(midStops.join('|'))}` : '';
      url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}${wpParam}&travelmode=driving`;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  function renderAuthNav() {
    const slot = document.getElementById('auth-nav-slot');
    if (!slot) return;

    if (appState.user) {
      const displayName = escapeHTML(appState.user.display_name || appState.user.username);
      const adminLink = appState.user.role === 'admin'
        ? `<a href="admin.html" class="nav-admin-link">管理後台</a>`
        : '';
      slot.innerHTML = `
        ${adminLink}
        <button type="button" class="nav-pill-btn" id="open-account-btn" title="管理個人帳號">${displayName} · 帳號管理</button>
      `;
      const accBtn = document.getElementById('open-account-btn');
      if (accBtn) accBtn.addEventListener('click', openAccountModal);
    } else {
      slot.innerHTML = `<button type="button" class="nav-pill-btn" id="open-auth-btn">登入 / 註冊</button>`;
      const openBtn = document.getElementById('open-auth-btn');
      if (openBtn) openBtn.addEventListener('click', openAuthModal);
    }
  }

  async function handleLogout() {
    if (appState.backendOnline && appState.user && appState.user.mode === 'server') {
      try { await apiProxy('auth/logout', { method: 'POST' }); } catch (_) {}
    }
    appState.user = null;
    try { localStorage.removeItem(LS_USER_KEY); } catch (_) {}
    closeAccountModal();
    renderAuthNav();
    await loadFavorites();
    if (appState.activeDetailKey) {
      openDetailByKey(appState.activeDetailKey);
    }
  }

  function openAuthModal() {
    const overlay = document.getElementById('auth-modal-overlay');
    if (!overlay) return;
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
  }

  function closeAuthModal() {
    const overlay = document.getElementById('auth-modal-overlay');
    if (!overlay) return;
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
  }

  async function openAccountModal() {
    if (!appState.user) {
      openAuthModal();
      return;
    }
    const overlay = document.getElementById('account-modal-overlay');
    if (!overlay) return;

    const u = appState.user;
    const roleLabel = u.role === 'admin' ? '管理員' : '一般會員';
    const modeLabel = u.mode === 'server' ? '已連線至 MariaDB 資料庫（bcrypt 雜湊儲存）' : '本機瀏覽器模式（SHA-256 加鹽雜湊儲存）';
    document.getElementById('account-status-line').textContent = `身分：${roleLabel} ｜ ${modeLabel}`;
    document.getElementById('account-username-display').value = u.username || '';
    document.getElementById('account-display-name').value = u.display_name || u.username || '';
    document.getElementById('account-email').value = u.email || '';

    const attrCount = appState.favorites.filter(f => f.itemType === 'attraction').length;
    const restCount = appState.favorites.filter(f => f.itemType === 'restaurant').length;
    document.getElementById('stat-fav-attractions').textContent = String(attrCount);
    document.getElementById('stat-fav-restaurants').textContent = String(restCount);
    document.getElementById('stat-comments').textContent = String(await countMyComments());

    document.getElementById('account-profile-msg').textContent = '';
    document.getElementById('account-password-msg').textContent = '';
    document.getElementById('account-delete-msg').textContent = '';

    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
  }

  function closeAccountModal() {
    const overlay = document.getElementById('account-modal-overlay');
    if (!overlay) return;
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
  }

  function initAccountModal() {
    const overlay = document.getElementById('account-modal-overlay');
    if (!overlay) return;

    const closeBtn = document.getElementById('account-modal-close');
    const tabs = overlay.querySelectorAll('[data-account-tab]');
    const profileForm = document.getElementById('account-profile-form');
    const securityPanel = document.getElementById('account-security-panel');
    const passwordForm = document.getElementById('account-password-form');
    const deleteForm = document.getElementById('account-delete-form');
    const logoutBtn = document.getElementById('account-logout-btn');
    const goFavsLink = document.getElementById('account-go-favs');

    const profileMsg = document.getElementById('account-profile-msg');
    const passwordMsg = document.getElementById('account-password-msg');
    const deleteMsg = document.getElementById('account-delete-msg');

    if (closeBtn) closeBtn.addEventListener('click', closeAccountModal);
    overlay.addEventListener('click', e => {
      if (e.target === overlay) closeAccountModal();
    });
    if (logoutBtn) logoutBtn.addEventListener('click', handleLogout);
    if (goFavsLink) goFavsLink.addEventListener('click', closeAccountModal);

    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        const mode = tab.getAttribute('data-account-tab');
        tabs.forEach(t => t.classList.toggle('is-active', t === tab));
        profileForm.hidden = mode !== 'profile';
        securityPanel.hidden = mode !== 'security';
      });
    });

    // 更新個人資料
    profileForm.addEventListener('submit', async e => {
      e.preventDefault();
      if (!appState.user) return;
      const fd = new FormData(profileForm);
      const display_name = String(fd.get('display_name') || '').trim();
      const email = String(fd.get('email') || '').trim();
      profileMsg.textContent = '儲存中...';

      if (appState.backendOnline && appState.user.mode === 'server') {
        try {
          const res = await apiProxy('auth/profile', { method: 'PUT', body: { display_name, email } });
          if (!res.ok) {
            profileMsg.textContent = res.data.error || '更新失敗';
            return;
          }
          appState.user = Object.assign({ mode: 'server' }, res.data);
          renderAuthNav();
          renderFavoritesSection();
          profileMsg.textContent = '個人資料已更新。';
          return;
        } catch (_) {
          profileMsg.textContent = '無法連線至伺服器，更新失敗。';
          return;
        }
      }

      const users = getLocalUsersDB();
      const duplicate = users.some(u => u.username !== appState.user.username && u.email === email);
      if (duplicate) {
        profileMsg.textContent = '此 Email 已被其他帳號使用。';
        return;
      }
      const target = users.find(u => u.username === appState.user.username);
      if (target) {
        target.display_name = display_name;
        target.email = email;
        saveLocalUsersDB(users);
      }
      appState.user.display_name = display_name;
      appState.user.email = email;
      localStorage.setItem(LS_USER_KEY, JSON.stringify(appState.user));
      renderAuthNav();
      renderFavoritesSection();
      profileMsg.textContent = '個人資料已更新。';
    });

    // 變更密碼（一律雜湊儲存）
    passwordForm.addEventListener('submit', async e => {
      e.preventDefault();
      if (!appState.user) return;
      const fd = new FormData(passwordForm);
      const current_password = String(fd.get('current_password') || '');
      const new_password = String(fd.get('new_password') || '');
      const confirm_password = String(fd.get('confirm_password') || '');

      if (new_password !== confirm_password) {
        passwordMsg.textContent = '兩次輸入的新密碼不一致。';
        return;
      }
      passwordMsg.textContent = '更新密碼中...';

      if (appState.backendOnline && appState.user.mode === 'server') {
        try {
          const res = await apiProxy('auth/password', {
            method: 'PUT',
            body: { current_password, new_password }
          });
          if (!res.ok) {
            passwordMsg.textContent = res.data.error || '更新密碼失敗';
            return;
          }
          passwordForm.reset();
          passwordMsg.textContent = '密碼已更新（以雜湊格式安全儲存）。';
          return;
        } catch (_) {
          passwordMsg.textContent = '無法連線至伺服器，密碼未變更。';
          return;
        }
      }

      const users = getLocalUsersDB();
      const target = users.find(u => u.username === appState.user.username);
      if (!target || !window.LiujiaoHash.verifyPassword(current_password, target.password_hash)) {
        passwordMsg.textContent = '目前密碼輸入不正確。';
        return;
      }
      target.password_hash = window.LiujiaoHash.hashPassword(new_password);
      delete target.password;
      saveLocalUsersDB(users);
      passwordForm.reset();
      passwordMsg.textContent = '密碼已更新（以 SHA-256 加鹽雜湊儲存）。';
    });

    // 刪除帳號
    deleteForm.addEventListener('submit', async e => {
      e.preventDefault();
      if (!appState.user) return;
      const fd = new FormData(deleteForm);
      const password = String(fd.get('password') || '');
      if (!window.confirm('確定要永久刪除這個帳號與收藏紀錄嗎？此動作無法復原。')) {
        return;
      }
      deleteMsg.textContent = '處理中...';

      if (appState.backendOnline && appState.user.mode === 'server') {
        try {
          const res = await apiProxy('auth/account', { method: 'DELETE', body: { password } });
          if (!res.ok) {
            deleteMsg.textContent = res.data.error || '刪除失敗';
            return;
          }
          deleteForm.reset();
          appState.user = null;
          closeAccountModal();
          renderAuthNav();
          await loadFavorites();
          return;
        } catch (_) {
          deleteMsg.textContent = '無法連線至伺服器，請稍後再試。';
          return;
        }
      }

      const users = getLocalUsersDB();
      const idx = users.findIndex(u => u.username === appState.user.username);
      if (idx < 0 || !window.LiujiaoHash.verifyPassword(password, users[idx].password_hash)) {
        deleteMsg.textContent = '密碼錯誤，無法刪除帳號。';
        return;
      }
      const deletedUsername = appState.user.username;
      users.splice(idx, 1);
      saveLocalUsersDB(users);
      try {
        localStorage.removeItem(getLocalFavKey(deletedUsername));
        localStorage.removeItem(LS_USER_KEY);
      } catch (_) {}
      deleteForm.reset();
      appState.user = null;
      closeAccountModal();
      renderAuthNav();
      await loadFavorites();
    });
  }

  function initAuthModal() {
    const overlay = document.getElementById('auth-modal-overlay');
    if (!overlay) return;

    const closeBtn = document.getElementById('auth-modal-close');
    const tabs = overlay.querySelectorAll('[data-auth-tab]');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const forgotPanel = document.getElementById('forgot-panel');
    const forgotSendForm = document.getElementById('forgot-send-form');
    const forgotResetForm = document.getElementById('forgot-reset-form');
    const openForgotBtn = document.getElementById('open-forgot-btn');
    const backToLoginBtn = document.getElementById('back-to-login-btn');

    const loginMsg = document.getElementById('login-msg');
    const registerMsg = document.getElementById('register-msg');
    const forgotSendMsg = document.getElementById('forgot-send-msg');
    const forgotResetMsg = document.getElementById('forgot-reset-msg');

    function showAuthView(view) {
      tabs.forEach(t => t.classList.toggle('is-active', t.getAttribute('data-auth-tab') === view));
      loginForm.hidden = view !== 'login';
      registerForm.hidden = view !== 'register';
      forgotPanel.hidden = view !== 'forgot';
      loginMsg.textContent = '';
      registerMsg.textContent = '';
      forgotSendMsg.textContent = '';
      forgotResetMsg.textContent = '';
    }

    if (closeBtn) closeBtn.addEventListener('click', closeAuthModal);
    overlay.addEventListener('click', e => {
      if (e.target === overlay) closeAuthModal();
    });

    tabs.forEach(tab => {
      tab.addEventListener('click', () => showAuthView(tab.getAttribute('data-auth-tab')));
    });

    if (openForgotBtn) {
      openForgotBtn.addEventListener('click', () => {
        forgotResetForm.hidden = true;
        showAuthView('forgot');
      });
    }
    if (backToLoginBtn) {
      backToLoginBtn.addEventListener('click', () => showAuthView('login'));
    }

    // 登入
    loginForm.addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(loginForm);
      const username = String(fd.get('username') || '').trim();
      const password = String(fd.get('password') || '');
      loginMsg.textContent = '驗證中...';

      try {
        const res = await apiProxy('auth/login', { method: 'POST', body: { username, password } });
        appState.backendOnline = true;
        if (!res.ok) {
          loginMsg.textContent = res.data.error || '帳號或密碼錯誤';
          return;
        }
        const me = await apiProxy('auth/me').catch(() => null);
        appState.user = Object.assign({ mode: 'server' }, (me && me.ok ? me.data : res.data));
        renderAuthNav();
        await loadFavorites();
        closeAuthModal();
        loginForm.reset();
        if (appState.activeDetailKey) openDetailByKey(appState.activeDetailKey);
        return;
      } catch (_) {
        appState.backendOnline = false;
        const localUsers = getLocalUsersDB();
        const found = localUsers.find(
          u =>
            (u.username === username || u.email === username) &&
            window.LiujiaoHash.verifyPassword(password, u.password_hash)
        );
        if (!found) {
          loginMsg.textContent = '帳號或密碼錯誤（若尚未註冊，請點上方「建立帳號」）。';
          return;
        }
        appState.user = {
          id: found.id,
          username: found.username,
          email: found.email || '',
          display_name: found.display_name || found.username,
          role: found.role || 'user',
          mode: 'local'
        };
        localStorage.setItem(LS_USER_KEY, JSON.stringify(appState.user));
        renderAuthNav();
        await loadFavorites();
        closeAuthModal();
        loginForm.reset();
        if (appState.activeDetailKey) openDetailByKey(appState.activeDetailKey);
      }
    });

    // 註冊（一律雜湊儲存密碼）
    registerForm.addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(registerForm);
      const username = String(fd.get('username') || '').trim();
      const email = String(fd.get('email') || '').trim();
      const display_name = String(fd.get('display_name') || '').trim() || username;
      const password = String(fd.get('password') || '');
      registerMsg.textContent = '建立帳號中...';

      try {
        const res = await apiProxy('auth/register', {
          method: 'POST',
          body: { username, email, display_name, password }
        });
        appState.backendOnline = true;
        if (!res.ok) {
          registerMsg.textContent = res.data.error || '註冊失敗';
          return;
        }
        appState.user = Object.assign({ mode: 'server', email, role: 'user' }, res.data);
        renderAuthNav();
        await loadFavorites();
        closeAuthModal();
        registerForm.reset();
        if (appState.activeDetailKey) openDetailByKey(appState.activeDetailKey);
        return;
      } catch (_) {
        appState.backendOnline = false;
        const localUsers = getLocalUsersDB();
        if (localUsers.some(u => u.username === username || u.email === email)) {
          registerMsg.textContent = '此帳號或 Email 已被註冊';
          return;
        }
        const created = {
          id: Date.now(),
          username,
          email,
          display_name,
          role: 'user',
          password_hash: window.LiujiaoHash.hashPassword(password),
          created_at: new Date().toISOString()
        };
        localUsers.push(created);
        saveLocalUsersDB(localUsers);
        appState.user = { id: created.id, username, email, display_name, role: 'user', mode: 'local' };
        localStorage.setItem(LS_USER_KEY, JSON.stringify(appState.user));
        renderAuthNav();
        await loadFavorites();
        closeAuthModal();
        registerForm.reset();
        if (appState.activeDetailKey) openDetailByKey(appState.activeDetailKey);
      }
    });

    // 忘記密碼 Step 1：寄送 Gmail 驗證碼
    forgotSendForm.addEventListener('submit', async e => {
      e.preventDefault();
      const email = String(document.getElementById('forgot-email-input').value || '').trim();
      appState.forgotEmail = email;
      forgotSendMsg.textContent = '寄送驗證碼中...';
      forgotResetMsg.textContent = '';

      try {
        const res = await apiProxy('auth/forgot-password', { method: 'POST', body: { email } });
        appState.backendOnline = true;
        if (!res.ok) {
          forgotSendMsg.textContent = res.data.error || '寄送失敗';
          return;
        }
        if (res.data.demo_mode && res.data.demo_code) {
          forgotSendMsg.textContent = `${res.data.message}（測試驗證碼：${res.data.demo_code}）`;
        } else {
          forgotSendMsg.textContent = res.data.message || `驗證碼已寄送至 ${email}。`;
        }
        forgotResetForm.hidden = false;
        return;
      } catch (_) {
        // 本機離線模式模擬 Gmail 驗證碼（驗證碼同樣以雜湊儲存）
        const localUsers = getLocalUsersDB();
        const found = localUsers.find(u => u.email === email);
        if (!found) {
          forgotSendMsg.textContent = '查無此 Email 註冊的帳號。';
          return;
        }
        const code = String(Math.floor(100000 + Math.random() * 900000));
        const record = {
          email: email.toLowerCase(),
          code_hash: window.LiujiaoHash.sha256(`${email.toLowerCase()}:${code}`),
          expires_at: Date.now() + 10 * 60 * 1000
        };
        try { localStorage.setItem(LS_RESET_KEY, JSON.stringify(record)); } catch (__) {}
        forgotSendMsg.textContent = `目前為離線模式（未連到後端 Gmail SMTP），本機測試驗證碼為：${code}（10 分鐘內有效）。`;
        forgotResetForm.hidden = false;
      }
    });

    // 忘記密碼 Step 2：驗證碼核對並重設為雜湊新密碼
    forgotResetForm.addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(forgotResetForm);
      const code = String(fd.get('code') || '').trim();
      const new_password = String(fd.get('new_password') || '');
      const confirm_password = String(fd.get('confirm_password') || '');

      if (new_password !== confirm_password) {
        forgotResetMsg.textContent = '兩次輸入的新密碼不一致。';
        return;
      }
      forgotResetMsg.textContent = '驗證並更新密碼中...';

      try {
        const res = await apiProxy('auth/reset-password', {
          method: 'POST',
          body: { email: appState.forgotEmail, code, new_password }
        });
        appState.backendOnline = true;
        if (!res.ok) {
          forgotResetMsg.textContent = res.data.error || '驗證失敗';
          return;
        }
        forgotResetForm.reset();
        forgotSendForm.reset();
        showAuthView('login');
        loginMsg.textContent = res.data.message || '密碼已成功重設，請使用新密碼登入。';
        return;
      } catch (_) {
        let record = null;
        try { record = JSON.parse(localStorage.getItem(LS_RESET_KEY) || 'null'); } catch (__) {}
        const emailLower = appState.forgotEmail.toLowerCase();
        const expectedHash = window.LiujiaoHash.sha256(`${emailLower}:${code}`);
        if (!record || record.email !== emailLower || record.code_hash !== expectedHash || Date.now() > record.expires_at) {
          forgotResetMsg.textContent = '驗證碼錯誤或已過期，請重新申請。';
          return;
        }
        const localUsers = getLocalUsersDB();
        const target = localUsers.find(u => u.email.toLowerCase() === emailLower);
        if (!target) {
          forgotResetMsg.textContent = '找不到對應帳號。';
          return;
        }
        target.password_hash = window.LiujiaoHash.hashPassword(new_password);
        delete target.password;
        saveLocalUsersDB(localUsers);
        try { localStorage.removeItem(LS_RESET_KEY); } catch (__) {}
        forgotResetForm.reset();
        forgotSendForm.reset();
        showAuthView('login');
        loginMsg.textContent = '密碼已透過驗證碼成功重設（雜湊儲存），請用新密碼登入。';
      }
    });

    const routeBtn = document.getElementById('favorites-route-btn');
    if (routeBtn) routeBtn.addEventListener('click', openGoogleMapsDrivingRoute);
  }

  /* =========================================================
     4. 景點美食幸運輪盤
     ========================================================= */
  const WHEEL_PALETTE = [
    { bg: '#5C3D2E', text: '#F7F4EE' },
    { bg: '#E5B54B', text: '#2C2623' },
    { bg: '#38302C', text: '#F7F4EE' },
    { bg: '#B47B2B', text: '#F7F4EE' },
    { bg: '#7A7067', text: '#F7F4EE' },
    { bg: '#F7F4EE', text: '#2C2623' }
  ];

  function drawFoodWheel() {
    const canvas = document.getElementById('food-wheel-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const items = appState.wheelRestaurants;
    const size = canvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 14;

    ctx.clearRect(0, 0, size, size);
    if (!items.length) return;

    const sliceAngle = (Math.PI * 2) / items.length;
    const isDense = items.length >= 8;
    const fontSize = isDense ? 13 : 15;
    const maxChars = isDense ? 7 : 9;

    ctx.beginPath();
    ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
    ctx.fillStyle = '#E5B54B';
    ctx.fill();

    items.forEach((item, i) => {
      const start = appState.wheelRotation + i * sliceAngle;
      const end = start + sliceAngle;
      const color = WHEEL_PALETTE[i % WHEEL_PALETTE.length];

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, start, end);
      ctx.closePath();
      ctx.fillStyle = color.bg;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#2C2623';
      ctx.stroke();

      // 修正左側切片文字顛倒問題：90°～270° 自動翻轉 180° 並改用 left 對齊
      const midAngle = start + sliceAngle / 2;
      const normAngle = ((midAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const isLeftHalf = normAngle > Math.PI / 2 && normAngle < (Math.PI * 3) / 2;

      const label = item.name.length > maxChars
        ? `${item.name.slice(0, maxChars - 1)}…`
        : item.name;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(isLeftHalf ? midAngle + Math.PI : midAngle);
      ctx.textAlign = isLeftHalf ? 'left' : 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color.text;
      ctx.font = `700 ${fontSize}px "Noto Serif TC", sans-serif`;
      ctx.fillText(label, isLeftHalf ? -(radius - 20) : (radius - 20), 0);
      ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.fillStyle = '#2C2623';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#E5B54B';
    ctx.stroke();

    const mode = appState.wheelMode || 'restaurant';
    const centerText = mode === 'restaurant' ? '吃什麼' : '去哪裡';
    ctx.fillStyle = '#F7F4EE';
    ctx.font = '700 15px "Noto Serif TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(centerText, cx, cy);
  }

  function updateWheelItemsByMode(mode) {
    appState.wheelMode = mode || 'restaurant';
    const catalog = getCatalog();
    if (appState.wheelMode === 'all') {
      appState.wheelRestaurants = catalog.attractions.concat(catalog.restaurants);
    } else if (appState.wheelMode === 'attraction') {
      appState.wheelRestaurants = catalog.attractions;
    } else {
      appState.wheelRestaurants = catalog.restaurants;
    }

    const resultCard = document.getElementById('wheel-result-card');
    if (resultCard) resultCard.hidden = true;

    const spinBtn = document.getElementById('wheel-spin-btn');
    if (spinBtn) spinBtn.disabled = appState.wheelRestaurants.length < 2 || appState.wheelSpinning;

    drawFoodWheel();
  }

  function spinFoodWheel() {
    if (appState.wheelSpinning || appState.wheelRestaurants.length < 2) return;
    const spinBtn = document.getElementById('wheel-spin-btn');
    const resultCard = document.getElementById('wheel-result-card');
    if (resultCard) resultCard.hidden = true;

    appState.wheelSpinning = true;
    if (spinBtn) spinBtn.disabled = true;

    const startRot = appState.wheelRotation;
    const extraSpins = Math.PI * 2 * (5 + Math.random() * 3);
    const randomOffset = Math.random() * Math.PI * 2;
    const targetRot = startRot + extraSpins + randomOffset;
    const duration = 3500;
    const startTime = performance.now();

    function animate(now) {
      const elapsed = now - startTime;
      const t = Math.min(elapsed / duration, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      appState.wheelRotation = startRot + (targetRot - startRot) * ease;
      drawFoodWheel();

      if (t < 1) {
        requestAnimationFrame(animate);
      } else {
        appState.wheelSpinning = false;
        if (spinBtn) spinBtn.disabled = false;
        showWheelWinner();
      }
    }

    requestAnimationFrame(animate);
  }

  function showWheelWinner() {
    const items = appState.wheelRestaurants;
    if (!items.length) return;

    const sliceAngle = (Math.PI * 2) / items.length;
    const normalized = (((-Math.PI / 2 - appState.wheelRotation) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const winIdx = Math.floor(normalized / sliceAngle) % items.length;
    const winner = items[winIdx];
    appState.wheelWinner = winner;

    const card = document.getElementById('wheel-result-card');
    const nameEl = document.getElementById('wheel-result-name');
    const reviewEl = document.getElementById('wheel-result-review');
    const favBtn = document.getElementById('wheel-fav-btn');
    const navLink = document.getElementById('wheel-nav-link');

    if (nameEl) nameEl.textContent = `${winner.name}（★ ${winner.rating || '4.5'}）`;
    if (reviewEl) {
      const text = winner.itemType === 'restaurant' ? winner.team_review : (winner.signature || winner.team_review);
      reviewEl.textContent = text || '';
    }
    if (navLink) navLink.href = winner.map_url || '#';
    if (favBtn) {
      const saved = isFavorite(winner.itemType, winner.id, winner.name);
      favBtn.textContent = saved ? '已收藏' : '加入最愛';
    }
    if (card) {
      card.hidden = false;
      card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  function initFoodWheel() {
    const canvasEl = document.getElementById('food-wheel-canvas');
    const spinBtn = document.getElementById('wheel-spin-btn');
    const retryBtn = document.getElementById('wheel-retry-btn');
    const favBtn = document.getElementById('wheel-fav-btn');
    const modePills = document.querySelectorAll('[data-wheel-mode]');
    if (!canvasEl) return;

    const catalog = getCatalog();
    if (!catalog.attractions.length && !catalog.restaurants.length) return;

    appState.wheelMode = appState.wheelMode || 'restaurant';
    updateWheelItemsByMode(appState.wheelMode);

    if (!canvasEl.dataset.bound) {
      canvasEl.dataset.bound = '1';
      canvasEl.style.cursor = 'pointer';
      canvasEl.setAttribute('role', 'button');
      canvasEl.setAttribute('aria-label', '點一下轉動輪盤');
      canvasEl.addEventListener('click', spinFoodWheel);

      modePills.forEach(pill => {
        pill.addEventListener('click', () => {
          if (appState.wheelSpinning) return;
          modePills.forEach(p => p.classList.remove('is-active'));
          pill.classList.add('is-active');
          updateWheelItemsByMode(pill.getAttribute('data-wheel-mode') || 'restaurant');
        });
      });

      if (spinBtn) spinBtn.addEventListener('click', spinFoodWheel);
      if (retryBtn) retryBtn.addEventListener('click', spinFoodWheel);
      if (favBtn) {
        favBtn.addEventListener('click', () => {
          if (appState.wheelWinner) {
            toggleFavoriteByKey(appState.wheelWinner.uniqueKey);
            const saved = isFavorite(
              appState.wheelWinner.itemType,
              appState.wheelWinner.id,
              appState.wheelWinner.name
            );
            favBtn.textContent = saved ? '已收藏' : '加入最愛';
          }
        });
      }
    }
  }

  /* =========================================================
     5. 留言系統（支援 MariaDB + 本機備援、本人編輯顯示 edited、本人或管理員刪除）
     ========================================================= */
  function getLocalCommentsAll() {
    try {
      const list = JSON.parse(localStorage.getItem(LS_COMMENTS_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalCommentsAll(list) {
    try {
      localStorage.setItem(LS_COMMENTS_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  async function fetchCommentsForTarget(targetKey) {
    if (appState.backendOnline) {
      try {
        const res = await apiProxy('comments', { query: { target_key: targetKey } });
        if (res.ok && Array.isArray(res.data)) {
          return res.data;
        }
      } catch (_) {}
    }
    return getLocalCommentsAll().filter(c => c.target_key === targetKey);
  }

  async function countMyComments() {
    if (!appState.user) return 0;
    if (appState.backendOnline && appState.user.mode === 'server') {
      try {
        const res = await apiProxy('comments');
        if (res.ok && Array.isArray(res.data)) {
          return res.data.filter(c => Number(c.user_id) === Number(appState.user.id)).length;
        }
      } catch (_) {}
    }
    return getLocalCommentsAll().filter(
      c => c.author_username === appState.user.username || String(c.user_id) === String(appState.user.id)
    ).length;
  }

  async function createComment(item, content) {
    if (!appState.user) return;
    if (appState.backendOnline && appState.user.mode === 'server') {
      const res = await apiProxy('comments', {
        method: 'POST',
        body: { target_key: item.uniqueKey, target_name: item.name, content }
      });
      if (!res.ok) throw new Error(res.data.error || '留言失敗');
      return;
    }

    const list = getLocalCommentsAll();
    list.unshift({
      id: Date.now(),
      target_key: item.uniqueKey,
      target_name: item.name,
      user_id: appState.user.id,
      author_username: appState.user.username,
      author_name: appState.user.display_name || appState.user.username,
      content,
      is_edited: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    });
    saveLocalCommentsAll(list);
  }

  async function editComment(commentId, nextContent) {
    if (!appState.user) return;
    if (appState.backendOnline && appState.user.mode === 'server') {
      const res = await apiProxy(`comments/${commentId}`, {
        method: 'PUT',
        body: { content: nextContent }
      });
      if (!res.ok) throw new Error(res.data.error || '編輯失敗');
      return;
    }

    const list = getLocalCommentsAll();
    const target = list.find(c => String(c.id) === String(commentId));
    if (!target) throw new Error('找不到這則留言');
    const isOwner =
      String(target.user_id) === String(appState.user.id) ||
      target.author_username === appState.user.username;
    if (!isOwner) throw new Error('只能編輯自己的留言');
    target.content = nextContent;
    target.is_edited = 1;
    target.updated_at = new Date().toISOString();
    saveLocalCommentsAll(list);
  }

  async function deleteComment(commentId) {
    if (!appState.user) return;
    if (appState.backendOnline && appState.user.mode === 'server') {
      const res = await apiProxy(`comments/${commentId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(res.data.error || '刪除失敗');
      return;
    }

    const list = getLocalCommentsAll();
    const idx = list.findIndex(c => String(c.id) === String(commentId));
    if (idx < 0) throw new Error('找不到這則留言');
    const target = list[idx];
    const isOwner =
      String(target.user_id) === String(appState.user.id) ||
      target.author_username === appState.user.username;
    const isAdmin = appState.user.role === 'admin';
    if (!isOwner && !isAdmin) throw new Error('權限不足');
    list.splice(idx, 1);
    saveLocalCommentsAll(list);
  }

  function isCommentOwner(comment) {
    if (!appState.user) return false;
    if (comment.user_id && appState.user.id && String(comment.user_id) === String(appState.user.id)) return true;
    if (comment.author_username && appState.user.username && comment.author_username === appState.user.username) return true;
    return false;
  }

  async function openDetailByKey(uniqueKey) {
    const item = findItemByKey(uniqueKey);
    const overlay = document.getElementById('detail-modal-overlay');
    const body = document.getElementById('detail-modal-body');
    if (!item || !overlay || !body) return;

    appState.activeDetailKey = uniqueKey;
    const isRestaurant = item.itemType === 'restaurant';
    const saved = isFavorite(item.itemType, item.id, item.name);
    const comments = await fetchCommentsForTarget(uniqueKey);
    const isAdmin = Boolean(appState.user && appState.user.role === 'admin');

    const commentsHTML = comments.length
      ? comments
          .map(c => {
            const owner = isCommentOwner(c);
            const canDelete = owner || isAdmin;
            const editedTag = Number(c.is_edited) ? '<span class="comment-edited-tag">(edited)</span>' : '';
            const isEditing = String(appState.editingCommentId) === String(c.id);

            const actionsHTML =
              owner || canDelete
                ? `<span class="comment-actions">
                    ${owner && !isEditing ? `<button type="button" class="comment-action-btn" data-comment-edit="${escapeHTML(c.id)}">編輯</button>` : ''}
                    ${canDelete ? `<button type="button" class="comment-action-btn" data-comment-delete="${escapeHTML(c.id)}">${owner ? '刪除' : '刪除（管理員）'}</button>` : ''}
                  </span>`
                : '';

            const bodyHTML = isEditing
              ? `<form class="comment-edit-form" data-comment-save-form="${escapeHTML(c.id)}">
                   <textarea required maxlength="500">${escapeHTML(c.content)}</textarea>
                   <div class="comment-edit-btns">
                     <button type="button" class="fav-remove-btn" data-comment-cancel>取消</button>
                     <button type="submit" class="tf-detail-btn" style="margin-left:0;">儲存編輯</button>
                   </div>
                 </form>`
              : `<div>${escapeHTML(c.content)}</div>`;

            return `
              <div class="detail-comment-item">
                <div class="detail-comment-meta">
                  <span>
                    <strong>${escapeHTML(c.author_name || c.author || '旅人')}</strong>
                    ・ ${escapeHTML(formatDateTime(c.created_at || c.time))}
                    ${editedTag}
                  </span>
                  ${actionsHTML}
                </div>
                ${bodyHTML}
              </div>
            `;
          })
          .join('')
      : '<div class="detail-comment-item">目前還沒有留言，成為第一位分享心得的旅人吧。</div>';

    const commentComposerHTML = appState.user
      ? `<form class="detail-comment-form" id="detail-comment-form">
           <input type="text" id="detail-comment-input" required maxlength="500" placeholder="以「${escapeHTML(appState.user.display_name || appState.user.username)}」身分留言...">
           <button type="submit" class="wheel-primary-btn">送出留言</button>
         </form>`
      : `<div class="comment-login-prompt">
           <span>請先登入會員即可發表留言，並隨時編輯或刪除自己的留言。</span>
           <button type="button" class="tf-detail-btn" id="detail-login-trigger" style="margin-left:0;">登入 / 註冊</button>
         </div>`;

    body.innerHTML = `
      <div class="detail-head">
        <span class="detail-kicker">${isRestaurant ? '在地美食詳情' : '觀光景點詳情'}</span>
        <h2 id="detail-modal-title">${escapeHTML(item.name)}</h2>
        <div class="tf-tags">
          <span class="tf-badge">★ ${escapeHTML(item.rating || '4.5')}</span>
          <span class="tf-badge">${escapeHTML(item.category)}</span>
          <span class="tf-badge">${escapeHTML(item.price_info)}</span>
        </div>
      </div>

      <div class="detail-meta-grid">
        <div><strong>地址：</strong>${escapeHTML(item.address || item.city)}</div>
        <div><strong>營業時間：</strong>${escapeHTML(item.hours)}</div>
        <div><strong>聯絡電話：</strong>${escapeHTML(item.phone)}</div>
        <div><strong>推薦停車：</strong>${escapeHTML(item.parking_name)}</div>
      </div>

      <div class="detail-block">
        <h4>自駕停車動線建議</h4>
        <p>${escapeHTML(item.parking_tip)}</p>
      </div>

      <div class="detail-block">
        <h4>${isRestaurant ? '店家介紹與歷史背景' : '景點介紹與文化背景'}</h4>
        <p>${escapeHTML(item.description)}</p>
      </div>

      <div class="detail-block">
        <h4>團隊實訪真實評價 ＆ 必推重點</h4>
        <p><strong>招牌／亮點：</strong>${escapeHTML(item.signature)}</p>
        <p style="margin-top: 6px;">${escapeHTML(item.team_review)}</p>
      </div>

      <div class="detail-block">
        <h4>Google Maps 旅人精選感受</h4>
        <div class="detail-quotes">
          ${item.google_quotes.map(q => `<div class="detail-quote-item">${escapeHTML(q)}</div>`).join('')}
        </div>
      </div>

      <div class="tf-card-actions" style="margin: 18px 0;">
        <a href="${escapeHTML(item.map_url)}" target="_blank" rel="noopener noreferrer" class="tf-action-link">
          開啟 Google Maps 位置
        </a>
        <a href="${escapeHTML(item.parking_map_url)}" target="_blank" rel="noopener noreferrer" class="tf-action-link">
          導航至附近停車點
        </a>
        <button type="button" class="tf-detail-btn" id="detail-fav-btn">
          ${saved ? '已在我的最愛' : '加入我的最愛'}
        </button>
      </div>

      <div class="detail-block">
        <h4>旅人留言交流（${comments.length}）</h4>
        <div class="detail-comments-list" id="detail-comments-list">${commentsHTML}</div>
        ${commentComposerHTML}
      </div>
    `;

    const favBtn = document.getElementById('detail-fav-btn');
    if (favBtn) {
      favBtn.addEventListener('click', async () => {
        await toggleFavoriteByKey(uniqueKey);
        const nowSaved = isFavorite(item.itemType, item.id, item.name);
        favBtn.textContent = nowSaved ? '已在我的最愛' : '加入我的最愛';
      });
    }

    const loginTrigger = document.getElementById('detail-login-trigger');
    if (loginTrigger) {
      loginTrigger.addEventListener('click', openAuthModal);
    }

    const commentForm = document.getElementById('detail-comment-form');
    if (commentForm) {
      commentForm.addEventListener('submit', async e => {
        e.preventDefault();
        const input = document.getElementById('detail-comment-input');
        const val = input ? input.value.trim() : '';
        if (!val) return;
        try {
          await createComment(item, val);
          appState.editingCommentId = null;
          openDetailByKey(uniqueKey);
        } catch (err) {
          window.alert(err.message || '發表留言失敗');
        }
      });
    }

    body.querySelectorAll('[data-comment-edit]').forEach(btn => {
      btn.addEventListener('click', () => {
        appState.editingCommentId = btn.getAttribute('data-comment-edit');
        openDetailByKey(uniqueKey);
      });
    });

    body.querySelectorAll('[data-comment-cancel]').forEach(btn => {
      btn.addEventListener('click', () => {
        appState.editingCommentId = null;
        openDetailByKey(uniqueKey);
      });
    });

    body.querySelectorAll('[data-comment-save-form]').forEach(form => {
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const cid = form.getAttribute('data-comment-save-form');
        const ta = form.querySelector('textarea');
        const nextContent = ta ? ta.value.trim() : '';
        if (!nextContent) return;
        try {
          await editComment(cid, nextContent);
          appState.editingCommentId = null;
          openDetailByKey(uniqueKey);
        } catch (err) {
          window.alert(err.message || '編輯留言失敗');
        }
      });
    });

    body.querySelectorAll('[data-comment-delete]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const cid = btn.getAttribute('data-comment-delete');
        if (!window.confirm('確定要刪除這則留言嗎？')) return;
        try {
          await deleteComment(cid);
          if (String(appState.editingCommentId) === String(cid)) {
            appState.editingCommentId = null;
          }
          openDetailByKey(uniqueKey);
        } catch (err) {
          window.alert(err.message || '刪除留言失敗');
        }
      });
    });

    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
  }

  function closeDetailModal() {
    const overlay = document.getElementById('detail-modal-overlay');
    if (!overlay) return;
    appState.activeDetailKey = null;
    appState.editingCommentId = null;
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
  }

  function initDetailModal() {
    const overlay = document.getElementById('detail-modal-overlay');
    const closeBtn = document.getElementById('detail-modal-close');
    if (!overlay) return;
    if (closeBtn) closeBtn.addEventListener('click', closeDetailModal);
    overlay.addEventListener('click', e => {
      if (e.target === overlay) closeDetailModal();
    });
  }

  /* =========================================================
     初始化對外介面
     ========================================================= */
  window.LiujiaoApp = {
    isFavorite,
    getFavorites: () => appState.favorites.slice(),
    toggleFavoriteByKey,
    openDetailByKey,
    openAuthModal,
    openAccountModal
  };

  function initMobileDropdowns() {
    const wrappers = Array.from(document.querySelectorAll('.dropdown-wrapper'));
    if (!wrappers.length) return;

    function closeAll(except) {
      wrappers.forEach(w => {
        if (w !== except) w.classList.remove('is-open');
      });
    }

    wrappers.forEach(wrapper => {
      const trigger = wrapper.querySelector('button');
      if (!trigger) return;
      trigger.addEventListener('click', e => {
        e.stopPropagation();
        const willOpen = !wrapper.classList.contains('is-open');
        closeAll(wrapper);
        wrapper.classList.toggle('is-open', willOpen);
      });
      wrapper.querySelectorAll('.dropdown-menu a').forEach(link => {
        link.addEventListener('click', () => wrapper.classList.remove('is-open'));
      });
    });

    document.addEventListener('click', () => closeAll(null));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeAll(null);
    });
  }

  function initSmoothAnchorPills() {
    document.querySelectorAll('[data-scroll-target]').forEach(link => {
      link.addEventListener('click', e => {
        const selector = link.getAttribute('data-scroll-target');
        const target = selector ? document.querySelector(selector) : null;
        if (!target) return;
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (history.replaceState) history.replaceState(null, '', selector);
      });
    });
  }

  function initMobileBottomNav() {
    if (document.getElementById('mobile-tab-bar')) return;
    const path = (window.location.pathname || '').split('/').pop() || 'index.html';
    const isPage = name => path === name || (name === 'index.html' && (path === '' || path === '/'));

    const bar = document.createElement('nav');
    bar.id = 'mobile-tab-bar';
    bar.className = 'mobile-tab-bar';
    bar.setAttribute('aria-label', '手機底部主導覽');

    const count = appState.favorites.length;
    bar.innerHTML = `
      <a href="index.html" class="mobile-tab-item ${isPage('index.html') ? 'is-active' : ''}" ${isPage('index.html') ? 'aria-current="page"' : ''}>
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/></svg>
        <span>首頁</span>
      </a>
      <a href="spots.html" class="mobile-tab-item ${isPage('spots.html') ? 'is-active' : ''}" ${isPage('spots.html') ? 'aria-current="page"' : ''}>
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg>
        <span>景點</span>
      </a>
      <a href="wheel.html" class="mobile-tab-item ${isPage('wheel.html') ? 'is-active' : ''}" ${isPage('wheel.html') ? 'aria-current="page"' : ''}>
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/><circle cx="12" cy="12" r="2.3"/></svg>
        <span>輪盤</span>
      </a>
      <a href="trip.html" class="mobile-tab-item ${isPage('trip.html') ? 'is-active' : ''}" ${isPage('trip.html') ? 'aria-current="page"' : ''}>
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7-4.4-8.8-8.5C1.9 9 3.6 5.5 7.2 5.5c2 0 3.5 1.1 4.8 2.8 1.3-1.7 2.8-2.8 4.8-2.8 3.6 0 5.3 3.5 4 6.5-1.8 4.1-8.8 8.5-8.8 8.5z"/></svg>
        <span class="mobile-tab-badge" id="mobile-tab-fav-count" ${count === 0 ? 'hidden' : ''}>${count}</span>
        <span>行程</span>
      </a>
      <a href="more.html" class="mobile-tab-item ${isPage('more.html') ? 'is-active' : ''}" ${isPage('more.html') ? 'aria-current="page"' : ''}>
        <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/></svg>
        <span>更多</span>
      </a>
    `;
    document.body.appendChild(bar);
  }

  function initTripMobileTabs() {
    const toggle = document.getElementById('fav-mobile-view-toggle');
    const split = document.getElementById('fav-split-layout');
    if (!toggle || !split) return;

    toggle.querySelectorAll('[data-fav-mobile-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-fav-mobile-tab') || 'list';
        split.setAttribute('data-mobile-tab', tab);
        toggle.querySelectorAll('[data-fav-mobile-tab]').forEach(b => {
          b.classList.toggle('is-active', b === btn);
        });
      });
    });
  }

  function boot() {
    initMobileBottomNav();
    initTripMobileTabs();
    initMobileDropdowns();
    initSmoothAnchorPills();
    initHeroCarousel();
    initAuthModal();
    initAccountModal();
    initDetailModal();
    initAuthAndFavorites();

    if (window.LIUJIAO_CATALOG && window.LIUJIAO_CATALOG.attractions.length) {
      initFoodWheel();
      renderFavoritesSection();
    }

    document.addEventListener('liujiao:data-ready', () => {
      initFoodWheel();
      syncFavoritesUI();
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        closeDetailModal();
        closeAuthModal();
        closeAccountModal();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
