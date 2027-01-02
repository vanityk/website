// js/admin.js
// 管理員後台：管理全站會員帳號（暱稱、Email、角色、雜湊重設密碼、刪除）與全站留言（檢視 edited、刪除）
(function () {
  const LS_USER_KEY = 'liujiao_demo_user';
  const LS_USERS_DB_KEY = 'liujiao_demo_users_db';
  const LS_COMMENTS_KEY = 'liujiao_comments_v2';
  const LS_FAVS_PREFIX = 'liujiao_favs_';

  const state = {
    backendOnline: false,
    currentUser: null,
    users: [],
    comments: [],
    restaurants: [],
    attractions: [],
    placeFilter: 'all',
    placeQuery: '',
    activeTab: 'users',
    userQuery: '',
    commentQuery: ''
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

  async function apiProxy(endpoint, options = {}) {
    const res = await fetch(`api/proxy.php?endpoint=${encodeURIComponent(endpoint)}`, {
      method: options.method || 'GET',
      headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
      credentials: 'same-origin',
      cache: 'no-store'
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) throw new Error('PROXY_UNAVAILABLE');
    const data = await res.json();
    if (res.status === 502) throw new Error('BACKEND_OFFLINE');
    return { ok: res.ok, status: res.status, data };
  }

  function getLocalUsersDB() {
    let raw = [];
    try { raw = JSON.parse(localStorage.getItem(LS_USERS_DB_KEY) || '[]'); } catch (_) {}
    const { users, changed } = window.LiujiaoHash.normalizeAndSeedLocalUsers(raw);
    if (changed) saveLocalUsersDB(users);
    return users;
  }

  function saveLocalUsersDB(users) {
    try { localStorage.setItem(LS_USERS_DB_KEY, JSON.stringify(users)); } catch (_) {}
  }

  function getLocalCommentsAll() {
    try {
      const list = JSON.parse(localStorage.getItem(LS_COMMENTS_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalCommentsAll(list) {
    try { localStorage.setItem(LS_COMMENTS_KEY, JSON.stringify(list)); } catch (_) {}
  }

  function showLoginView(message) {
    document.getElementById('admin-login-section').hidden = false;
    document.getElementById('admin-dashboard').hidden = true;
    document.getElementById('admin-logout-btn').hidden = true;
    if (message) {
      document.getElementById('admin-login-msg').textContent = message;
    }
  }

  function showDashboardView() {
    document.getElementById('admin-login-section').hidden = true;
    document.getElementById('admin-dashboard').hidden = false;
    document.getElementById('admin-logout-btn').hidden = false;

    const u = state.currentUser;
    const modeLabel = u.mode === 'server' ? 'MariaDB 伺服器資料庫模式' : '本機瀏覽器備援模式';
    document.getElementById('admin-status-bar').textContent =
      `目前登入管理員：${u.display_name || u.username}（${u.username}） ｜ ${modeLabel}`;
  }

  async function checkSession() {
    getLocalUsersDB();
    try {
      const me = await apiProxy('auth/me');
      state.backendOnline = true;
      if (me.ok && me.data && me.data.role === 'admin') {
        state.currentUser = Object.assign({ mode: 'server' }, me.data);
        showDashboardView();
        await loadAdminData();
        return;
      }
      if (me.ok && me.data && me.data.role !== 'admin') {
        showLoginView('目前登入的帳號不是管理員，請改用管理員帳號登入。');
        return;
      }
      showLoginView();
      return;
    } catch (_) {
      state.backendOnline = false;
      try {
        const cached = JSON.parse(localStorage.getItem(LS_USER_KEY) || 'null');
        if (cached && cached.role === 'admin') {
          const found = getLocalUsersDB().find(u => u.username === cached.username && u.role === 'admin');
          if (found) {
            state.currentUser = {
              id: found.id,
              username: found.username,
              email: found.email,
              display_name: found.display_name,
              role: 'admin',
              mode: 'local'
            };
            showDashboardView();
            await loadAdminData();
            return;
          }
        }
      } catch (__) {}
      showLoginView();
    }
  }

  async function loadAdminData() {
    if (state.backendOnline && state.currentUser && state.currentUser.mode === 'server') {
      try {
        const [uRes, cRes] = await Promise.all([
          apiProxy('admin/users'),
          apiProxy('admin/comments')
        ]);
        if (!uRes.ok || !cRes.ok) {
          showLoginView('權限驗證失敗，請重新登入管理員帳號。');
          return;
        }
        state.users = Array.isArray(uRes.data) ? uRes.data : [];
        state.comments = Array.isArray(cRes.data) ? cRes.data : [];
        renderDashboard();
        return;
      } catch (_) {
        state.backendOnline = false;
      }
    }

    const localUsers = getLocalUsersDB();
    const localComments = getLocalCommentsAll();
    state.users = localUsers.map(u => ({
      id: u.id,
      username: u.username,
      email: u.email,
      display_name: u.display_name,
      role: u.role || 'user',
      created_at: u.created_at,
      comment_count: localComments.filter(c => c.author_username === u.username || String(c.user_id) === String(u.id)).length,
      favorite_count: (() => {
        try {
          const f = JSON.parse(localStorage.getItem(`${LS_FAVS_PREFIX}${u.username}`) || '[]');
          return Array.isArray(f) ? f.length : 0;
        } catch (_) {
          return 0;
        }
      })()
    }));
    state.comments = localComments;
    renderDashboard();
  }

  function renderDashboard() {
    document.getElementById('kpi-total-users').textContent = String(state.users.length);
    document.getElementById('kpi-total-admins').textContent = String(state.users.filter(u => u.role === 'admin').length);
    document.getElementById('kpi-total-comments').textContent = String(state.comments.length);
    document.getElementById('kpi-edited-comments').textContent = String(state.comments.filter(c => Number(c.is_edited)).length);

    renderUsersList();
    renderCommentsList();
  }

  function renderUsersList() {
    const container = document.getElementById('admin-users-list');
    const q = state.userQuery.trim().toLowerCase();
    const filtered = state.users.filter(u => {
      if (!q) return true;
      return [u.username, u.display_name, u.email, u.role]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });

    if (!filtered.length) {
      container.innerHTML = '<div class="admin-empty">查無符合條件的會員帳號。</div>';
      return;
    }

    container.innerHTML = filtered
      .map(u => {
        const isSelf = state.currentUser && String(u.id) === String(state.currentUser.id);
        const roleLabel = u.role === 'admin' ? '管理員' : '一般會員';
        return `
          <article class="admin-row-card">
            <div class="admin-row-info">
              <div class="admin-row-title-line">
                <h3>${escapeHTML(u.display_name || u.username)}</h3>
                <span class="admin-role-badge ${u.role === 'admin' ? 'is-admin' : ''}">${roleLabel}</span>
                ${isSelf ? '<span class="admin-role-badge">目前登入中</span>' : ''}
              </div>
              <p class="admin-row-meta">
                帳號：${escapeHTML(u.username)} ｜ Email：${escapeHTML(u.email || '未填寫')}
              </p>
              <p class="admin-row-meta">
                留言數：${Number(u.comment_count || 0)} ｜ 收藏數：${Number(u.favorite_count || 0)} ｜ 建立時間：${escapeHTML(formatDateTime(u.created_at) || '—')}
              </p>
            </div>
            <div class="admin-row-actions">
              <button type="button" class="tf-action-link" data-edit-user="${escapeHTML(u.id)}">編輯 / 改權限</button>
              ${!isSelf ? `<button type="button" class="fav-remove-btn" data-delete-user="${escapeHTML(u.id)}">刪除帳號</button>` : ''}
            </div>
          </article>
        `;
      })
      .join('');

    container.querySelectorAll('[data-edit-user]').forEach(btn => {
      btn.addEventListener('click', () => openEditUserModal(btn.getAttribute('data-edit-user')));
    });
    container.querySelectorAll('[data-delete-user]').forEach(btn => {
      btn.addEventListener('click', () => handleDeleteUser(btn.getAttribute('data-delete-user')));
    });
  }

  function renderCommentsList() {
    const container = document.getElementById('admin-comments-list');
    const q = state.commentQuery.trim().toLowerCase();
    const filtered = state.comments.filter(c => {
      if (!q) return true;
      return [c.target_name, c.author_name, c.author_username, c.content]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });

    if (!filtered.length) {
      container.innerHTML = '<div class="admin-empty">目前沒有符合條件的留言。</div>';
      return;
    }

    container.innerHTML = filtered
      .map(c => {
        const editedBadge = Number(c.is_edited) ? '<span class="comment-edited-tag">(edited)</span>' : '';
        return `
          <article class="admin-row-card">
            <div class="admin-row-info">
              <div class="admin-row-title-line">
                <h3>${escapeHTML(c.target_name || c.target_key)}</h3>
                <span class="admin-role-badge">${escapeHTML(c.author_name || '旅人')}${c.author_username ? ` (${escapeHTML(c.author_username)})` : ''}</span>
              </div>
              <p class="admin-row-meta">
                發表時間：${escapeHTML(formatDateTime(c.created_at))}${editedBadge}
              </p>
              <p class="admin-comment-body">${escapeHTML(c.content)}</p>
            </div>
            <div class="admin-row-actions">
              <button type="button" class="fav-remove-btn" data-delete-comment="${escapeHTML(c.id)}">刪除留言</button>
            </div>
          </article>
        `;
      })
      .join('');

    container.querySelectorAll('[data-delete-comment]').forEach(btn => {
      btn.addEventListener('click', () => handleDeleteComment(btn.getAttribute('data-delete-comment')));
    });
  }

  function openEditUserModal(userId) {
    const user = state.users.find(u => String(u.id) === String(userId));
    if (!user) return;
    document.getElementById('edit-user-id').value = user.id;
    document.getElementById('edit-user-display').value = user.display_name || user.username;
    document.getElementById('edit-user-email').value = user.email || '';
    document.getElementById('edit-user-role').value = user.role === 'admin' ? 'admin' : 'user';
    document.getElementById('edit-user-password').value = '';
    document.getElementById('admin-edit-user-sub').textContent = `帳號名稱：${user.username}`;
    document.getElementById('admin-edit-user-msg').textContent = '';

    const overlay = document.getElementById('admin-edit-user-overlay');
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
  }

  function closeEditUserModal() {
    const overlay = document.getElementById('admin-edit-user-overlay');
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
  }

  async function handleDeleteUser(userId) {
    const target = state.users.find(u => String(u.id) === String(userId));
    if (!target) return;
    if (!window.confirm(`確定要刪除帳號「${target.username}」嗎？此動作無法復原。`)) return;

    if (state.backendOnline && state.currentUser.mode === 'server') {
      const res = await apiProxy(`admin/users/${userId}`, { method: 'DELETE' });
      if (!res.ok) {
        window.alert(res.data.error || '刪除失敗');
        return;
      }
      await loadAdminData();
      return;
    }

    const list = getLocalUsersDB().filter(u => String(u.id) !== String(userId));
    saveLocalUsersDB(list);
    try { localStorage.removeItem(`${LS_FAVS_PREFIX}${target.username}`); } catch (_) {}
    await loadAdminData();
  }

  async function handleDeleteComment(commentId) {
    if (!window.confirm('確定要刪除這則留言嗎？')) return;

    if (state.backendOnline && state.currentUser.mode === 'server') {
      const res = await apiProxy(`admin/comments/${commentId}`, { method: 'DELETE' });
      if (!res.ok) {
        window.alert(res.data.error || '刪除留言失敗');
        return;
      }
      await loadAdminData();
      return;
    }

    const list = getLocalCommentsAll().filter(c => String(c.id) !== String(commentId));
    saveLocalCommentsAll(list);
    await loadAdminData();
  }

  function bindEvents() {
    // 管理員登入表單
    const loginForm = document.getElementById('admin-login-form');
    const loginMsg = document.getElementById('admin-login-msg');
    loginForm.addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(loginForm);
      const username = String(fd.get('username') || '').trim();
      const password = String(fd.get('password') || '');
      loginMsg.textContent = '驗證管理員身分中...';

      try {
        const res = await apiProxy('auth/login', { method: 'POST', body: { username, password } });
        state.backendOnline = true;
        if (!res.ok) {
          loginMsg.textContent = res.data.error || '帳號或密碼錯誤';
          return;
        }
        if (res.data.role !== 'admin') {
          loginMsg.textContent = '此帳號沒有管理員權限。';
          return;
        }
        state.currentUser = Object.assign({ mode: 'server' }, res.data);
        loginForm.reset();
        loginMsg.textContent = '';
        showDashboardView();
        await loadAdminData();
        return;
      } catch (_) {
        state.backendOnline = false;
        const found = getLocalUsersDB().find(
          u =>
            (u.username === username || u.email === username) &&
            window.LiujiaoHash.verifyPassword(password, u.password_hash)
        );
        if (!found) {
          loginMsg.textContent = '帳號或密碼錯誤。';
          return;
        }
        if (found.role !== 'admin') {
          loginMsg.textContent = '此帳號不是管理員。';
          return;
        }
        state.currentUser = {
          id: found.id,
          username: found.username,
          email: found.email,
          display_name: found.display_name,
          role: 'admin',
          mode: 'local'
        };
        localStorage.setItem(LS_USER_KEY, JSON.stringify(state.currentUser));
        loginForm.reset();
        loginMsg.textContent = '';
        showDashboardView();
        await loadAdminData();
      }
    });

    // 登出
    document.getElementById('admin-logout-btn').addEventListener('click', async () => {
      if (state.backendOnline && state.currentUser && state.currentUser.mode === 'server') {
        try { await apiProxy('auth/logout', { method: 'POST' }); } catch (_) {}
      }
      state.currentUser = null;
      try { localStorage.removeItem(LS_USER_KEY); } catch (_) {}
      showLoginView('已登出管理員後台。');
    });

    // 分頁切換
    document.querySelectorAll('[data-admin-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-admin-tab');
        state.activeTab = tab;
        document.querySelectorAll('[data-admin-tab]').forEach(b => b.classList.toggle('is-active', b === btn));
        document.getElementById('admin-users-panel').hidden = tab !== 'users';
        document.getElementById('admin-comments-panel').hidden = tab !== 'comments';
        document.getElementById('admin-places-panel').hidden = tab !== 'places';
        if (tab === 'places') {
          loadPlacesData();
        }
      });
    });

    // 景點管理篩選 / 搜尋 / 新增按鈕
    document.querySelectorAll('[data-place-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.placeFilter = btn.getAttribute('data-place-filter') || 'all';
        document.querySelectorAll('[data-place-filter]').forEach(b => b.classList.toggle('is-active', b === btn));
        renderUnifiedPlacesList();
      });
    });

    const placeSearch = document.getElementById('admin-place-search');
    if (placeSearch) {
      placeSearch.addEventListener('input', e => {
        state.placeQuery = e.target.value;
        renderUnifiedPlacesList();
      });
    }

    const addPlaceBtn = document.getElementById('admin-add-place-btn');
    if (addPlaceBtn) {
      addPlaceBtn.addEventListener('click', () => openCreatePlaceModal());
    }

    const placeTypeSelect = document.getElementById('edit-place-type');
    if (placeTypeSelect) {
      placeTypeSelect.addEventListener('change', () => {
        const isRest = placeTypeSelect.value === 'restaurant';
        document.getElementById('edit-place-cuisine-wrap').hidden = !isRest;
        document.getElementById('edit-place-price-wrap').hidden = !isRest;
      });
    }

    // 新增／編輯餐廳或景點彈窗
    const placeOverlay = document.getElementById('admin-edit-place-overlay');
    const placeClose = document.getElementById('admin-edit-place-close');
    if (placeClose) placeClose.addEventListener('click', closeEditPlaceModal);
    if (placeOverlay) {
      placeOverlay.addEventListener('click', e => {
        if (e.target === placeOverlay) closeEditPlaceModal();
      });
    }

    const placeForm = document.getElementById('admin-edit-place-form');
    if (placeForm) {
      placeForm.addEventListener('submit', async e => {
        e.preventDefault();
        const mode = document.getElementById('edit-place-mode').value || 'edit';
        const type = document.getElementById('edit-place-type').value;
        const id = document.getElementById('edit-place-id').value;
        const uniqueKey = document.getElementById('edit-place-key').value;
        const source = document.getElementById('edit-place-source').value;
        const name = document.getElementById('edit-place-name').value.trim();
        const city = document.getElementById('edit-place-city').value.trim();
        const cuisine_type = document.getElementById('edit-place-cuisine').value.trim();
        const price_range = document.getElementById('edit-place-price').value.trim();
        const address = document.getElementById('edit-place-address').value.trim();
        const rating = parseFloat(document.getElementById('edit-place-rating').value) || 0;
        const description = document.getElementById('edit-place-desc').value.trim();
        const parking_name = document.getElementById('edit-place-parking').value.trim();
        const reviewText = document.getElementById('edit-place-review').value.trim();
        const hours = document.getElementById('edit-place-hours').value.trim();
        const phone = document.getElementById('edit-place-phone').value.trim();
        const visited = document.getElementById('edit-place-visited').value === '1' ? 1 : 0;
        const msgEl = document.getElementById('admin-edit-place-msg');

        if (!name) {
          msgEl.textContent = '名稱不可為空。';
          return;
        }
        msgEl.textContent = '儲存中...';

        let savedDb = false;
        const payload = type === 'restaurant'
          ? {
              name,
              city,
              address,
              cuisine_type,
              price_range,
              description,
              rating,
              hours,
              phone,
              parking_name,
              team_review: reviewText,
              visited
            }
          : {
              name,
              city,
              address,
              description,
              rating,
              hours,
              phone,
              parking_name,
              signature: reviewText,
              visited
            };

        if (mode === 'create') {
          if (!state.backendOnline || !state.currentUser || state.currentUser.mode !== 'server') {
            msgEl.textContent = '目前無法連線至 MariaDB 後端，請確認後端服務已啟動且以管理員登入。';
            return;
          }
          try {
            const endpoint = type === 'restaurant' ? 'restaurants' : 'attractions';
            const res = await apiProxy(endpoint, { method: 'POST', body: payload });
            if (!res.ok) {
              msgEl.textContent = (res.data && res.data.error) || `新增失敗（HTTP ${res.status}）`;
              return;
            }
            closeEditPlaceModal();
            const statusMsg = document.getElementById('admin-places-msg');
            if (statusMsg) statusMsg.textContent = `已新增「${name}」至 MariaDB 資料庫！`;
            await loadPlacesData();
            return;
          } catch (_) {
            msgEl.textContent = '無法連線至後端資料庫伺服器，請確認後端已啟動。';
            return;
          }
        }

        if (source === 'db' && state.backendOnline && state.currentUser && state.currentUser.mode === 'server') {
          try {
            const endpoint = type === 'restaurant' ? `restaurants/${id}` : `attractions/${id}`;
            const res = await apiProxy(endpoint, { method: 'PUT', body: payload });
            if (!res.ok) {
              msgEl.textContent = (res.data && res.data.error) || `資料庫儲存失敗（HTTP ${res.status}）`;
              return;
            }
            savedDb = true;
          } catch (_) {
            msgEl.textContent = '無法連線至後端資料庫伺服器，請確認後端已啟動。';
            return;
          }
        }

        if (savedDb) {
          if (window.LIUJIAO_DATA && typeof window.LIUJIAO_DATA.clearOverride === 'function') {
            window.LIUJIAO_DATA.clearOverride(uniqueKey);
          }
        } else {
          // 後端離線或尚在前端補充清單時，先存入本機覆寫層
          const overridePatch = {
            name,
            city,
            address,
            description,
            rating: String(rating),
            parking_name,
            hours,
            phone,
            visited
          };
          if (type === 'restaurant') {
            overridePatch.cuisine_type = cuisine_type;
            overridePatch.price_range = price_range;
            overridePatch.team_review = reviewText;
          } else {
            overridePatch.signature = reviewText;
          }
          if (window.LIUJIAO_DATA && typeof window.LIUJIAO_DATA.saveOverride === 'function') {
            window.LIUJIAO_DATA.saveOverride(uniqueKey, overridePatch);
          }
        }

        closeEditPlaceModal();
        const statusMsg = document.getElementById('admin-places-msg');
        if (statusMsg) {
          statusMsg.textContent = savedDb
            ? `已儲存「${name}」至 MariaDB 資料庫（所有訪客立即同步）。`
            : `已儲存「${name}」至前端覆寫層（本機瀏覽器生效）。`;
        }
        await loadPlacesData();
      });
    }

    const resetOverrideBtn = document.getElementById('edit-place-reset-btn');
    if (resetOverrideBtn) {
      resetOverrideBtn.addEventListener('click', async () => {
        const uniqueKey = document.getElementById('edit-place-key').value;
        const name = document.getElementById('edit-place-name').value;
        if (window.LIUJIAO_DATA && typeof window.LIUJIAO_DATA.clearOverride === 'function') {
          window.LIUJIAO_DATA.clearOverride(uniqueKey);
        }
        closeEditPlaceModal();
        const statusMsg = document.getElementById('admin-places-msg');
        if (statusMsg) statusMsg.textContent = `已清除「${name}」的前端覆寫，恢復預設資料。`;
        await loadPlacesData();
      });
    }

    document.getElementById('admin-refresh-btn').addEventListener('click', loadAdminData);
    document.getElementById('admin-user-search').addEventListener('input', e => {
      state.userQuery = e.target.value;
      renderUsersList();
    });
    document.getElementById('admin-comment-search').addEventListener('input', e => {
      state.commentQuery = e.target.value;
      renderCommentsList();
    });

    // 編輯會員彈窗
    const editOverlay = document.getElementById('admin-edit-user-overlay');
    document.getElementById('admin-edit-user-close').addEventListener('click', closeEditUserModal);
    editOverlay.addEventListener('click', e => {
      if (e.target === editOverlay) closeEditUserModal();
    });

    document.getElementById('admin-edit-user-form').addEventListener('submit', async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const id = String(fd.get('id'));
      const display_name = String(fd.get('display_name') || '').trim();
      const email = String(fd.get('email') || '').trim();
      const role = fd.get('role') === 'admin' ? 'admin' : 'user';
      const new_password = String(fd.get('new_password') || '').trim();
      const msgEl = document.getElementById('admin-edit-user-msg');
      msgEl.textContent = '儲存中...';

      if (state.backendOnline && state.currentUser.mode === 'server') {
        const res = await apiProxy(`admin/users/${id}`, {
          method: 'PUT',
          body: { display_name, email, role, new_password }
        });
        if (!res.ok) {
          msgEl.textContent = res.data.error || '更新失敗';
          return;
        }
        closeEditUserModal();
        await loadAdminData();
        return;
      }

      const list = getLocalUsersDB();
      if (String(id) === String(state.currentUser.id) && role !== 'admin') {
        msgEl.textContent = '不可移除目前登入管理員自己的權限。';
        return;
      }
      if (list.some(u => String(u.id) !== String(id) && u.email === email)) {
        msgEl.textContent = '此 Email 已被其他帳號使用。';
        return;
      }
      const target = list.find(u => String(u.id) === String(id));
      if (!target) {
        msgEl.textContent = '找不到此帳號。';
        return;
      }
      target.display_name = display_name;
      target.email = email;
      target.role = role;
      if (new_password) {
        target.password_hash = window.LiujiaoHash.hashPassword(new_password);
        delete target.password;
      }
      saveLocalUsersDB(list);
      closeEditUserModal();
      await loadAdminData();
    });
  }

  async function loadPlacesData() {
    const listEl = document.getElementById('admin-places-list');
    if (!listEl) return;

    let dbRestaurants = [];
    let dbAttractions = [];

    if (state.backendOnline) {
      try {
        const [rRes, aRes] = await Promise.all([
          apiProxy('restaurants'),
          apiProxy('attractions')
        ]);
        dbRestaurants = Array.isArray(rRes.data) ? rRes.data : [];
        dbAttractions = Array.isArray(aRes.data) ? aRes.data : [];
      } catch (_) {}
    }

    const helper = window.LIUJIAO_DATA;
    if (helper && typeof helper.mergeWithCurated === 'function') {
      state.restaurants = helper.mergeWithCurated(dbRestaurants, helper.CURATED_RESTAURANTS, 'restaurant');
      state.attractions = helper.mergeWithCurated(dbAttractions, helper.CURATED_ATTRACTIONS, 'attraction');
    } else {
      state.restaurants = dbRestaurants.map(x => Object.assign({}, x, { itemType: 'restaurant', uniqueKey: `restaurant:${x.id}`, source: 'db' }));
      state.attractions = dbAttractions.map(x => Object.assign({}, x, { itemType: 'attraction', uniqueKey: `attraction:${x.id}`, source: 'db' }));
    }

    renderUnifiedPlacesList();
  }

  function renderUnifiedPlacesList() {
    const container = document.getElementById('admin-places-list');
    if (!container) return;

    const kw = (state.placeQuery || '').trim().toLowerCase();
    let list = state.attractions.concat(state.restaurants);

    if (state.placeFilter !== 'all') {
      list = list.filter(x => x.itemType === state.placeFilter);
    }
    if (kw) {
      list = list.filter(x => [x.name, x.address, x.city, x.cuisine_type, x.category, x.description]
        .filter(Boolean).join(' ').toLowerCase().includes(kw));
    }

    if (!list.length) {
      container.innerHTML = '<p class="tf-status">找不到符合條件的景點或店家。</p>';
      return;
    }

    container.innerHTML = list.map(item => {
      const isRest = item.itemType === 'restaurant';
      const typeBadge = isRest ? '在地美食' : '觀光景點';
      const sourceBadge = item.source === 'db' ? 'MariaDB' : '前端補充';
      const visitBadge = item.visited === false ? '口袋名單' : '團隊實訪';
      const ovBadge = item.hasOverride ? ' · 已覆寫' : '';
      const meta = isRest
        ? [item.city, item.cuisine_type, item.price_range].filter(Boolean).join(' · ')
        : [item.category || item.city].filter(Boolean).join(' · ');
      const snippet = isRest ? item.team_review : item.signature;
      const canDelete = item.source === 'db' && state.backendOnline;

      return `
        <div class="admin-row-card">
          <div class="admin-row-main">
            <div class="admin-row-title">
              <strong>${escapeHTML(item.name)}</strong>
              <span class="admin-role-badge">${typeBadge}</span>
              <span class="admin-role-badge">${visitBadge}</span>
              <span class="admin-role-badge">★ ${escapeHTML(item.rating ?? '0.0')}</span>
              <span class="admin-role-badge ${item.source === 'db' ? 'is-admin' : ''}">${sourceBadge}${ovBadge}</span>
            </div>
            <p class="admin-row-meta">${escapeHTML(meta || '未分類')} ｜ ${escapeHTML(item.address || '未填寫地址')}</p>
            <p class="admin-row-meta">停車：${escapeHTML(item.parking_name || '未填寫')} ｜ ${escapeHTML(snippet || '')}</p>
          </div>
          <div class="admin-row-actions">
            <button type="button" class="tf-action-link" data-edit-place="${escapeHTML(item.uniqueKey)}">編輯</button>
            ${canDelete ? `<button type="button" class="fav-remove-btn" data-delete-place="${escapeHTML(item.uniqueKey)}">刪除</button>` : ''}
          </div>
        </div>
      `;
    }).join('');

    container.querySelectorAll('[data-edit-place]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-edit-place');
        const all = state.attractions.concat(state.restaurants);
        const found = all.find(x => x.uniqueKey === key);
        if (found) openEditPlaceModal(found, found.itemType);
      });
    });

    container.querySelectorAll('[data-delete-place]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const key = btn.getAttribute('data-delete-place');
        const all = state.attractions.concat(state.restaurants);
        const found = all.find(x => x.uniqueKey === key);
        if (!found) return;
        if (!confirm(`確定要從 MariaDB 永久刪除「${found.name}」嗎？此動作無法復原。`)) return;

        const statusMsg = document.getElementById('admin-places-msg');
        try {
          const endpoint = found.itemType === 'restaurant' ? `restaurants/${found.id}` : `attractions/${found.id}`;
          const res = await apiProxy(endpoint, { method: 'DELETE' });
          if (!res.ok) {
            if (statusMsg) statusMsg.textContent = (res.data && res.data.error) || '刪除失敗';
            return;
          }
          if (window.LIUJIAO_DATA && typeof window.LIUJIAO_DATA.clearOverride === 'function') {
            window.LIUJIAO_DATA.clearOverride(found.uniqueKey);
          }
          if (statusMsg) statusMsg.textContent = `已刪除「${found.name}」。`;
          await loadPlacesData();
        } catch (_) {
          if (statusMsg) statusMsg.textContent = '無法連線至後端資料庫伺服器，刪除失敗。';
        }
      });
    });
  }

  function openCreatePlaceModal() {
    document.getElementById('edit-place-mode').value = 'create';
    document.getElementById('edit-place-type').disabled = false;
    document.getElementById('edit-place-type').value = state.placeFilter === 'attraction' ? 'attraction' : 'restaurant';
    document.getElementById('edit-place-id').value = '';
    document.getElementById('edit-place-key').value = '';
    document.getElementById('edit-place-source').value = 'db';
    document.getElementById('edit-place-name').value = '';
    document.getElementById('edit-place-city').value = '嘉義縣六腳鄉';
    document.getElementById('edit-place-cuisine').value = '';
    document.getElementById('edit-place-price').value = '';
    document.getElementById('edit-place-address').value = '';
    document.getElementById('edit-place-rating').value = '4.5';
    document.getElementById('edit-place-desc').value = '';
    document.getElementById('edit-place-parking').value = '';
    document.getElementById('edit-place-review').value = '';
    document.getElementById('edit-place-hours').value = '';
    document.getElementById('edit-place-phone').value = '';
    document.getElementById('edit-place-visited').value = '1';

    const isRest = document.getElementById('edit-place-type').value === 'restaurant';
    document.getElementById('edit-place-cuisine-wrap').hidden = !isRest;
    document.getElementById('edit-place-price-wrap').hidden = !isRest;
    document.getElementById('admin-edit-place-title').textContent = '新增景點／店家';
    document.getElementById('admin-edit-place-sub').textContent = '儲存後將直接寫入 MariaDB 資料庫';
    document.getElementById('admin-edit-place-msg').textContent = '';
    const resetBtn = document.getElementById('edit-place-reset-btn');
    if (resetBtn) resetBtn.hidden = true;

    const overlay = document.getElementById('admin-edit-place-overlay');
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
  }

  function openEditPlaceModal(item, type) {
    document.getElementById('edit-place-mode').value = 'edit';
    document.getElementById('edit-place-type').disabled = true;
    document.getElementById('edit-place-type').value = type;
    document.getElementById('edit-place-id').value = item.id;
    document.getElementById('edit-place-key').value = item.uniqueKey;
    document.getElementById('edit-place-source').value = item.source || 'curated';
    document.getElementById('edit-place-name').value = item.name || '';
    document.getElementById('edit-place-city').value = item.city || '';
    document.getElementById('edit-place-cuisine').value = item.cuisine_type || '';
    document.getElementById('edit-place-price').value = item.price_range || '';
    document.getElementById('edit-place-address').value = item.address || '';
    document.getElementById('edit-place-rating').value = item.rating ?? '';
    document.getElementById('edit-place-desc').value = item.description || '';
    document.getElementById('edit-place-parking').value = item.parking_name || '';
    document.getElementById('edit-place-review').value = (type === 'restaurant' ? item.team_review : item.signature) || '';
    document.getElementById('edit-place-hours').value = item.hours || '';
    document.getElementById('edit-place-phone').value = item.phone || '';
    document.getElementById('edit-place-visited').value = item.visited === false ? '0' : '1';
    document.getElementById('edit-place-cuisine-wrap').hidden = type !== 'restaurant';
    document.getElementById('edit-place-price-wrap').hidden = type !== 'restaurant';
    document.getElementById('admin-edit-place-title').textContent = type === 'restaurant' ? '編輯餐廳資料' : '編輯景點資料';
    const srcLabel = item.source === 'db' ? '來源：MariaDB 資料庫（含 JS 擴充欄位）' : '來源：前端 JS 補充清單';
    document.getElementById('admin-edit-place-sub').textContent = `${srcLabel} ｜ 編號 #${item.id}`;
    document.getElementById('admin-edit-place-msg').textContent = '';

    const resetBtn = document.getElementById('edit-place-reset-btn');
    if (resetBtn) resetBtn.hidden = !item.hasOverride;

    const overlay = document.getElementById('admin-edit-place-overlay');
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
  }

  function closeEditPlaceModal() {
    const overlay = document.getElementById('admin-edit-place-overlay');
    if (!overlay) return;
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    checkSession();
  });
})();
