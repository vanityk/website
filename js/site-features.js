// js/site-features.js
// 全站互動功能：首頁輪播、景點美食幸運輪盤、會員登入／註冊／帳號管理、我的最愛與留言板
(function () {
  const LS_USER_KEY = 'liujiao_demo_user';
  const LS_USERS_DB_KEY = 'liujiao_demo_users_db';
  const LS_FAVS_PREFIX = 'liujiao_favs_';
  const LS_COMMENTS_KEY = 'liujiao_comments_v1';

  const appState = {
    user: null,          // { id, username, email, display_name, mode: 'server' | 'local' }
    backendOnline: false,
    favorites: [],       // [{ uniqueKey, itemType, id, name, note }]
    wheelRestaurants: [],
    wheelRotation: 0,
    wheelSpinning: false,
    wheelWinner: null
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
    try {
      return JSON.parse(localStorage.getItem(LS_USERS_DB_KEY) || '[]');
    } catch (_) {
      return [];
    }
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
      timer = setInterval(() => goTo(current + 1), 5000);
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
     2. 會員登入／登出／帳號管理 ＆ 我的最愛
     ========================================================= */
  async function apiProxy(endpoint, options = {}) {
    const res = await fetch(`api/proxy.php?endpoint=${encodeURIComponent(endpoint)}`, {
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
    try {
      const me = await apiProxy('auth/me');
      appState.backendOnline = true;
      if (me.ok && me.data && me.data.id) {
        appState.user = Object.assign({ mode: 'server' }, me.data);
      }
    } catch (_) {
      appState.backendOnline = false;
      try {
        const cached = localStorage.getItem(LS_USER_KEY);
        if (cached) appState.user = JSON.parse(cached);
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

    renderFavoritesSection();

    if (window.LIUJIAO_CATALOG && typeof window.LIUJIAO_CATALOG.refreshCards === 'function') {
      window.LIUJIAO_CATALOG.refreshCards();
    }
  }

  function renderFavoritesSection() {
    const listEl = document.getElementById('favorites-list');
    const routeBtn = document.getElementById('favorites-route-btn');
    const hintEl = document.getElementById('favorites-mode-hint');
    if (!listEl) return;

    if (hintEl) {
      if (appState.user) {
        const modeText = appState.user.mode === 'server' ? '已同步 MariaDB 會員資料庫' : '已於本機瀏覽器儲存';
        hintEl.textContent = `你好，${appState.user.display_name || appState.user.username}！你的收藏清單${modeText}，可加備註並一鍵開啟 Google Maps 自駕路線。`;
      } else {
        hintEl.textContent = '目前為訪客收藏模式（登入後可綁定專屬帳號），收藏喜歡的景點與餐廳即可一鍵規劃自駕動線。';
      }
    }

    if (!appState.favorites.length) {
      listEl.innerHTML = `
        <div class="favorites-empty">
          目前還沒有收藏任何景點或美食。<br>
          到上方「六腳的目的地」點擊卡片上的 <strong>收藏</strong>，就能在這裡建立專屬自駕行程表。
        </div>
      `;
      if (routeBtn) routeBtn.disabled = true;
      return;
    }

    if (routeBtn) routeBtn.disabled = false;

    listEl.innerHTML = appState.favorites
      .map(fav => {
        const full = findItemByKey(fav.uniqueKey) || findItemByTypeAndIdOrName(fav.itemType, fav.id, fav.name);
        const typeLabel = fav.itemType === 'attraction' ? '觀光景點' : '在地美食';
        const parking = full ? full.parking_name : '附近停車區';
        const mapUrl = full ? full.map_url : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fav.name + ' 嘉義縣六腳鄉')}`;
        const parkingUrl = full ? full.parking_map_url : mapUrl;

        return `
          <article class="fav-item-card">
            <div class="fav-item-head">
              <h3>${escapeHTML(fav.name)}</h3>
              <span class="fav-type-pill">${typeLabel}</span>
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
        `;
      })
      .join('');

    listEl.querySelectorAll('[data-fav-remove]').forEach(btn => {
      btn.addEventListener('click', () => toggleFavoriteByKey(btn.getAttribute('data-fav-remove')));
    });

    listEl.querySelectorAll('[data-fav-note]').forEach(input => {
      input.addEventListener('change', () => updateFavoriteNote(input.getAttribute('data-fav-note'), input.value));
    });
  }

  function openGoogleMapsDrivingRoute() {
    if (!appState.favorites.length) return;
    const places = appState.favorites.map(fav => {
      const full = findItemByKey(fav.uniqueKey);
      return `${fav.name} ${full && full.address ? full.address : '嘉義縣六腳鄉'}`.trim();
    });

    let url = '';
    if (places.length === 1) {
      url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(places[0])}&travelmode=driving`;
    } else {
      const destination = places[places.length - 1];
      const waypoints = places.slice(0, -1).join('|');
      url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&waypoints=${encodeURIComponent(waypoints)}&travelmode=driving`;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  function renderAuthNav() {
    const slot = document.getElementById('auth-nav-slot');
    if (!slot) return;

    if (appState.user) {
      const displayName = escapeHTML(appState.user.display_name || appState.user.username);
      slot.innerHTML = `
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

  function countMyComments() {
    if (!appState.user) return 0;
    const names = new Set([appState.user.display_name, appState.user.username].filter(Boolean));
    const map = getCommentsMap();
    let count = 0;
    Object.values(map).forEach(arr => {
      if (!Array.isArray(arr)) return;
      arr.forEach(c => {
        if (names.has(c.author)) count += 1;
      });
    });
    return count;
  }

  function openAccountModal() {
    if (!appState.user) {
      openAuthModal();
      return;
    }
    const overlay = document.getElementById('account-modal-overlay');
    if (!overlay) return;

    const u = appState.user;
    const modeLabel = u.mode === 'server' ? '已連線至 MariaDB 會員資料庫' : '本機瀏覽器帳號模式';
    document.getElementById('account-status-line').textContent = `帳號狀態：${modeLabel}`;
    document.getElementById('account-username-display').value = u.username || '';
    document.getElementById('account-display-name').value = u.display_name || u.username || '';
    document.getElementById('account-email').value = u.email || '';

    const attrCount = appState.favorites.filter(f => f.itemType === 'attraction').length;
    const restCount = appState.favorites.filter(f => f.itemType === 'restaurant').length;
    document.getElementById('stat-fav-attractions').textContent = String(attrCount);
    document.getElementById('stat-fav-restaurants').textContent = String(restCount);
    document.getElementById('stat-comments').textContent = String(countMyComments());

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

      // 本機帳號模式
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

    // 變更密碼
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
          passwordMsg.textContent = '密碼已成功更新。';
          return;
        } catch (_) {
          passwordMsg.textContent = '無法連線至伺服器，密碼未變更。';
          return;
        }
      }

      // 本機帳號模式
      const users = getLocalUsersDB();
      const target = users.find(u => u.username === appState.user.username);
      if (!target || target.password !== current_password) {
        passwordMsg.textContent = '目前密碼輸入不正確。';
        return;
      }
      target.password = new_password;
      saveLocalUsersDB(users);
      passwordForm.reset();
      passwordMsg.textContent = '密碼已成功更新。';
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

      // 本機帳號模式
      const users = getLocalUsersDB();
      const idx = users.findIndex(u => u.username === appState.user.username);
      if (idx < 0 || users[idx].password !== password) {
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
    const loginMsg = document.getElementById('login-msg');
    const registerMsg = document.getElementById('register-msg');

    if (closeBtn) closeBtn.addEventListener('click', closeAuthModal);
    overlay.addEventListener('click', e => {
      if (e.target === overlay) closeAuthModal();
    });

    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        const mode = tab.getAttribute('data-auth-tab');
        tabs.forEach(t => t.classList.toggle('is-active', t === tab));
        loginForm.hidden = mode !== 'login';
        registerForm.hidden = mode !== 'register';
        loginMsg.textContent = '';
        registerMsg.textContent = '';
      });
    });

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
        // 補拉完整 email 等資訊
        const me = await apiProxy('auth/me').catch(() => null);
        appState.user = Object.assign({ mode: 'server' }, (me && me.ok ? me.data : res.data));
        renderAuthNav();
        await loadFavorites();
        closeAuthModal();
        loginForm.reset();
        return;
      } catch (_) {
        appState.backendOnline = false;
        const localUsers = getLocalUsersDB();
        const found = localUsers.find(
          u => (u.username === username || u.email === username) && u.password === password
        );
        if (!found) {
          loginMsg.textContent = '找不到此本機帳號（若尚未註冊，請先點上方「建立帳號」）。';
          return;
        }
        appState.user = {
          id: found.id,
          username: found.username,
          email: found.email || '',
          display_name: found.display_name || found.username,
          mode: 'local'
        };
        localStorage.setItem(LS_USER_KEY, JSON.stringify(appState.user));
        renderAuthNav();
        await loadFavorites();
        closeAuthModal();
        loginForm.reset();
      }
    });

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
        appState.user = Object.assign({ mode: 'server', email }, res.data);
        renderAuthNav();
        await loadFavorites();
        closeAuthModal();
        registerForm.reset();
        return;
      } catch (_) {
        appState.backendOnline = false;
        const localUsers = getLocalUsersDB();
        if (localUsers.some(u => u.username === username || u.email === email)) {
          registerMsg.textContent = '此帳號或 Email 已被註冊';
          return;
        }
        const created = { id: Date.now(), username, email, display_name, password };
        localUsers.push(created);
        saveLocalUsersDB(localUsers);
        appState.user = { id: created.id, username, email, display_name, mode: 'local' };
        localStorage.setItem(LS_USER_KEY, JSON.stringify(appState.user));
        renderAuthNav();
        await loadFavorites();
        closeAuthModal();
        registerForm.reset();
      }
    });

    const routeBtn = document.getElementById('favorites-route-btn');
    if (routeBtn) routeBtn.addEventListener('click', openGoogleMapsDrivingRoute);
  }

  /* =========================================================
     3. 景點美食幸運輪盤（選擇景點 → 附近美食轉盤 → 再玩一次 / 就決定是你了）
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

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + sliceAngle / 2);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = color.text;
      ctx.font = '700 16px "Noto Serif TC", sans-serif';
      const label = item.name.length > 9 ? `${item.name.slice(0, 8)}…` : item.name;
      ctx.fillText(label, radius - 22, 0);
      ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#2C2623';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#E5B54B';
    ctx.stroke();

    ctx.fillStyle = '#F7F4EE';
    ctx.font = '700 14px "Noto Serif TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('吃什麼', cx, cy);
  }

  function updateWheelNearbyList(spotName) {
    const listEl = document.getElementById('wheel-nearby-list');
    if (!listEl) return;

    const restaurants = getCatalog().restaurants;
    appState.wheelRestaurants = restaurants;

    listEl.innerHTML = restaurants
      .map(r => {
        const dist = (r.distances && r.distances[spotName]) || '車程約 5-8 分鐘';
        return `
          <li>
            <span>${escapeHTML(r.name)}</span>
            <span class="wheel-nearby-dist">${escapeHTML(dist)}</span>
          </li>
        `;
      })
      .join('');

    drawFoodWheel();
  }

  function spinFoodWheel() {
    if (appState.wheelSpinning || !appState.wheelRestaurants.length) return;
    const spinBtn = document.getElementById('wheel-spin-btn');
    const resultCard = document.getElementById('wheel-result-card');
    if (resultCard) resultCard.hidden = true;

    appState.wheelSpinning = true;
    if (spinBtn) spinBtn.disabled = true;

    const startRot = appState.wheelRotation;
    const extraSpins = Math.PI * 2 * (5 + Math.random() * 3);
    const randomOffset = Math.random() * Math.PI * 2;
    const targetRot = startRot + extraSpins + randomOffset;
    const duration = 3800;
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

    const selectEl = document.getElementById('wheel-spot-select');
    const spotName = selectEl ? selectEl.value : '';
    const dist = (winner.distances && winner.distances[spotName]) || '車程約 5 分鐘';

    const card = document.getElementById('wheel-result-card');
    document.getElementById('wheel-result-name').textContent = `${winner.name}（★ ${winner.rating || '4.5'}）`;
    document.getElementById('wheel-result-meta').textContent = `從「${spotName}」出發 ${dist} ｜ ${winner.cuisine_type || '在地美食'} ｜ ${winner.price_range || '$1-200'}`;
    document.getElementById('wheel-result-review').textContent = `團隊推薦：${winner.team_review}`;
    card.hidden = false;
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function initFoodWheel() {
    const selectEl = document.getElementById('wheel-spot-select');
    const spinBtn = document.getElementById('wheel-spin-btn');
    const retryBtn = document.getElementById('wheel-retry-btn');
    const acceptBtn = document.getElementById('wheel-accept-btn');
    if (!selectEl) return;

    const attractions = getCatalog().attractions;
    if (!attractions.length) return;

    selectEl.innerHTML = attractions
      .map(a => `<option value="${escapeHTML(a.name)}">${escapeHTML(a.name)}</option>`)
      .join('');

    updateWheelNearbyList(selectEl.value);

    if (!selectEl.dataset.bound) {
      selectEl.dataset.bound = '1';
      selectEl.addEventListener('change', () => updateWheelNearbyList(selectEl.value));
      if (spinBtn) spinBtn.addEventListener('click', spinFoodWheel);
      if (retryBtn) retryBtn.addEventListener('click', spinFoodWheel);
      if (acceptBtn) {
        acceptBtn.addEventListener('click', () => {
          if (appState.wheelWinner) {
            openDetailByKey(appState.wheelWinner.uniqueKey);
          }
        });
      }
    }
  }

  /* =========================================================
     4. 景點／餐廳詳細資訊彈窗 ＋ 旅人留言互動區
     ========================================================= */
  function getCommentsMap() {
    try {
      return JSON.parse(localStorage.getItem(LS_COMMENTS_KEY) || '{}');
    } catch (_) {
      return {};
    }
  }

  function getItemComments(uniqueKey, item) {
    const map = getCommentsMap();
    if (Array.isArray(map[uniqueKey]) && map[uniqueKey].length) {
      return map[uniqueKey];
    }
    return [
      {
        author: '嘉大資管旅人',
        time: '2026/12/20',
        text: `實際騎車來過「${item.name}」，照著網站的停車建議停非常順利。`
      }
    ];
  }

  function addItemComment(uniqueKey, item, text) {
    const map = getCommentsMap();
    const list = getItemComments(uniqueKey, item).slice();
    const author = appState.user ? (appState.user.display_name || appState.user.username) : '自駕旅人';
    const now = new Date();
    const time = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
    list.unshift({ author, time, text });
    map[uniqueKey] = list;
    try { localStorage.setItem(LS_COMMENTS_KEY, JSON.stringify(map)); } catch (_) {}
  }

  function openDetailByKey(uniqueKey) {
    const item = findItemByKey(uniqueKey);
    const overlay = document.getElementById('detail-modal-overlay');
    const body = document.getElementById('detail-modal-body');
    if (!item || !overlay || !body) return;

    const isRestaurant = item.itemType === 'restaurant';
    const saved = isFavorite(item.itemType, item.id, item.name);
    const comments = getItemComments(uniqueKey, item);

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
        <div class="detail-comments-list" id="detail-comments-list">
          ${comments
            .map(
              c => `
                <div class="detail-comment-item">
                  <div class="detail-comment-meta"><strong>${escapeHTML(c.author)}</strong> ・ ${escapeHTML(c.time)}</div>
                  <div>${escapeHTML(c.text)}</div>
                </div>
              `
            )
            .join('')}
        </div>
        <form class="detail-comment-form" id="detail-comment-form">
          <input type="text" id="detail-comment-input" required maxlength="160" placeholder="分享你的停車心得、推薦餐點或旅遊感想...">
          <button type="submit" class="wheel-primary-btn">送出留言</button>
        </form>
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

    const commentForm = document.getElementById('detail-comment-form');
    if (commentForm) {
      commentForm.addEventListener('submit', e => {
        e.preventDefault();
        const input = document.getElementById('detail-comment-input');
        const val = input ? input.value.trim() : '';
        if (!val) return;
        addItemComment(uniqueKey, item, val);
        openDetailByKey(uniqueKey);
      });
    }

    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
  }

  function closeDetailModal() {
    const overlay = document.getElementById('detail-modal-overlay');
    if (!overlay) return;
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
    toggleFavoriteByKey,
    openDetailByKey,
    openAuthModal,
    openAccountModal
  };

  function boot() {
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
