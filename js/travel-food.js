// js/travel-food.js
(function () {
  const API_HOST = window.location.hostname || 'localhost';
  const API_BASE =
    window.location.port === '3000'
      ? '/api'
      : `http://${API_HOST}:3000/api`;

  const state = {
    attractions: [],
    restaurants: [],
    viewMode: 'chooser', // 'chooser' | 'list'
    activeMode: 'all', // 'food-route' | 'photo-route' | 'all'
    mapTab: 'svg',
    selectedKey: '',
    filterType: 'all', // 'all' | 'attraction' | 'restaurant'
    keyword: '',
    sortBy: 'default', // 'default' | 'rating'
    sourceLabel: ''
  };

  async function fetchViaPhpProxy() {
    const res = await fetch('api/travel-food.php', { cache: 'no-store' });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.includes('application/json')) {
      throw new Error(`Proxy unavailable (${res.status})`);
    }
    const data = await res.json();
    if (!data || (!Array.isArray(data.attractions) && !Array.isArray(data.restaurants))) {
      throw new Error('Invalid proxy payload');
    }
    return data;
  }

  async function fetchList(endpoint) {
    const res = await fetch(`${API_BASE}/${endpoint}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return Array.isArray(data) ? data : (data.data || []);
  }

  async function fetchLocalJsonFallback() {
    const res = await fetch('db/data.json', { cache: 'no-store' });
    if (!res.ok) throw new Error(`Local JSON unavailable (${res.status})`);
    return res.json();
  }

  function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function isFavorite(item) {
    if (window.LiujiaoApp && typeof window.LiujiaoApp.isFavorite === 'function') {
      return window.LiujiaoApp.isFavorite(item.itemType, item.id, item.name);
    }
    return false;
  }

  function getRoutes() {
    return (window.LIUJIAO_DATA && Array.isArray(window.LIUJIAO_DATA.ROUTES))
      ? window.LIUJIAO_DATA.ROUTES
      : [];
  }

  function getAllItems() {
    return state.attractions.concat(state.restaurants);
  }

  function findItemByName(name) {
    const target = String(name || '').trim();
    return getAllItems().find(it => it.name === target) || null;
  }

  function filterAndSort(list) {
    const kw = state.keyword.trim().toLowerCase();
    let result = list.filter(item => {
      if (!kw) return true;
      const haystack = [
        item.name,
        item.address,
        item.description,
        item.cuisine_type,
        item.category,
        item.signature,
        item.parking_name
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(kw);
    });

    if (state.sortBy === 'rating') {
      result = result.slice().sort((a, b) => (parseFloat(b.rating) || 0) - (parseFloat(a.rating) || 0));
    }
    return result;
  }

  function getDisplayedEntries() {
    const route = getRoutes().find(r => r.id === state.activeMode);
    if (route) {
      const entries = [];
      route.stops.forEach((stop, idx) => {
        const item = findItemByName(stop.name);
        if (item) {
          entries.push({
            item,
            stepNumber: idx + 1,
            transit: stop.transit || ''
          });
        }
      });
      return entries;
    }

    let list = [];
    if (state.filterType === 'attraction') {
      list = state.attractions;
    } else if (state.filterType === 'restaurant') {
      list = state.restaurants;
    } else {
      list = getAllItems();
    }
    return filterAndSort(list).map((item, idx) => ({
      item,
      stepNumber: idx + 1,
      transit: ''
    }));
  }

  function buildGoogleEmbedUrl(item) {
    if (!item) {
      return 'https://maps.google.com/maps?q=%E5%98%89%E7%BE%A9%E7%B8%A3%E5%85%AD%E8%85%B3%E9%84%89&t=&z=14&ie=UTF8&iwloc=&output=embed';
    }
    const addr = String(item.address || item.city || '嘉義縣六腳鄉')
      .replace(/（[^）]*）/g, '')
      .replace(/\([^)]*\)/g, '')
      .trim();
    return `https://maps.google.com/maps?q=${encodeURIComponent(addr)}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
  }

  function buildSvgMap(entries, isRouteMode) {
    const coords = entries.map(e => e.item.map_pos || { x: 200, y: 160 });
    const pathD = coords.length > 1
      ? coords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
      : '';

    const routeLineHTML = isRouteMode && pathD
      ? `<path d="${pathD}" fill="none" stroke="#5C3D2E" stroke-width="3" stroke-dasharray="7 6" stroke-linecap="round" stroke-linejoin="round" opacity="0.72" />`
      : '';

    const pinsHTML = entries.map(entry => {
      const { item, stepNumber } = entry;
      const p = item.map_pos || { x: 200, y: 160 };
      const isSelected = item.uniqueKey === state.selectedKey;
      const pinColor = item.itemType === 'restaurant' ? '#B47B2B' : '#5C3D2E';
      const label = item.name.length > 7 ? item.name.slice(0, 7) + '…' : item.name;
      const labelY = p.y > 240 ? p.y - 22 : p.y + 28;
      return `
        <g class="tf-map-pin ${isSelected ? 'is-active' : ''}" data-pin-key="${escapeHTML(item.uniqueKey)}" transform="translate(${p.x}, ${p.y})" role="button" tabindex="0" aria-label="${escapeHTML(item.name)}">
          <circle class="tf-pin-halo" r="18" fill="${pinColor}" opacity="0.16" />
          <circle class="tf-pin-dot" r="13" fill="${isSelected ? '#E5B54B' : pinColor}" stroke="#FAF8F5" stroke-width="2.5" />
          <text class="tf-pin-num" text-anchor="middle" dominant-baseline="central" fill="${isSelected ? '#332C27' : '#FAF8F5'}" font-size="11" font-weight="700">${stepNumber}</text>
          <text class="tf-pin-label" x="0" y="${labelY - p.y}" text-anchor="middle" fill="#332C27" font-size="11" font-weight="600">${escapeHTML(label)}</text>
        </g>
      `;
    }).join('');

    return `
      <svg class="tf-svg-map" viewBox="0 0 400 320" role="img" aria-label="六腳景點與美食互動路線圖">
        <!-- 淡色背景與朴子溪示意線 -->
        <rect width="400" height="320" rx="14" fill="#FAF8F5" />
        <path d="M 10 92 Q 110 42 210 74 T 390 52" fill="none" stroke="#C9D3C0" stroke-width="18" stroke-linecap="round" opacity="0.65" />
        <text x="292" y="54" fill="#68735E" font-size="10" letter-spacing="1">朴子溪</text>
        <!-- 主要鄉道示意線 -->
        <path d="M 24 176 L 376 196" fill="none" stroke="#E6DFD3" stroke-width="6" stroke-linecap="round" />
        <path d="M 192 26 L 166 298" fill="none" stroke="#E6DFD3" stroke-width="6" stroke-linecap="round" />
        <text x="316" y="191" fill="#8A7F76" font-size="9">南宮路</text>
        <!-- 路線虛線 -->
        ${routeLineHTML}
        <!-- 站點圖釘 -->
        ${pinsHTML}
      </svg>
    `;
  }

  function buildFocusCard(item) {
    if (!item) {
      return '<div class="tf-map-focus"><p class="tf-map-focus-empty">點選圖釘或左側清單查看地點資訊。</p></div>';
    }
    return `
      <div class="tf-map-focus" id="tf-map-focus">
        <div class="tf-map-focus-info">
          <h3 class="tf-map-focus-title">${escapeHTML(item.name)}</h3>
          <p class="tf-map-focus-addr">停車：${escapeHTML(item.parking_name || item.address || '')}</p>
        </div>
        <a href="${escapeHTML(item.map_url)}" target="_blank" rel="noopener noreferrer" class="tf-focus-nav-btn">
          Google 導航 ↗
        </a>
      </div>
    `;
  }

  function buildCard(entry, isRouteMode) {
    const { item, stepNumber } = entry;
    const isRestaurant = item.itemType === 'restaurant';
    const name = escapeHTML(item.name);
    const rating = item.rating ? `★ ${escapeHTML(item.rating)}` : '';
    const saved = isFavorite(item);
    const isSelected = item.uniqueKey === state.selectedKey;

    const badges = [];
    if (isRestaurant) {
      if (item.cuisine_type) badges.push(item.cuisine_type);
      if (item.price_range) badges.push(item.price_range);
    } else {
      if (item.category) badges.push(item.category);
      if (item.price_info) badges.push(item.price_info.split(/[（，]/)[0]);
    }

    const badgesHTML = badges
      .slice(0, 2)
      .map(b => `<span class="tf-badge">${escapeHTML(b)}</span>`)
      .join('');

    const reviewText = isRestaurant ? item.team_review : item.signature;
    const imageSrc = escapeHTML(item.image || 'pic_assest/六腳鄉/第一張.jpg');
    const parkingShort = escapeHTML(item.parking_name || '周邊路邊停車');

    return `
      <div class="tf-timeline-row ${isRouteMode ? 'has-rail' : ''}">
        ${isRouteMode ? `
          <div class="tf-timeline-rail" aria-hidden="true">
            <span class="tf-timeline-dot ${isSelected ? 'is-active' : ''}">${stepNumber}</span>
          </div>
        ` : ''}
        <article class="tf-card tf-card-compact ${isSelected ? 'is-selected' : ''}" data-item-key="${escapeHTML(item.uniqueKey)}">
          <div class="tf-card-media">
            <img src="${imageSrc}" alt="${name}" loading="lazy">
          </div>
          <div class="tf-card-body">
            <div class="tf-card-header">
              <h3>${name}</h3>
              <div class="tf-card-top-right">
                ${rating ? `<span class="tf-rating">${rating}</span>` : ''}
                <button
                  type="button"
                  class="tf-fav-btn ${saved ? 'is-saved' : ''}"
                  data-fav-toggle="${escapeHTML(item.uniqueKey)}"
                  aria-label="${saved ? '取消收藏' : '加入我的最愛'}"
                >${saved ? '已收藏' : '收藏'}</button>
              </div>
            </div>

            <div class="tf-compact-meta">
              <span class="tf-compact-badges">${badgesHTML}</span>
              <span class="tf-compact-parking" title="${parkingShort}">停車：${parkingShort}</span>
            </div>

            <div class="tf-compact-bottom">
              <p class="tf-compact-review" title="${escapeHTML(reviewText)}">${escapeHTML(reviewText)}</p>
              <div class="tf-compact-actions">
                <a href="${escapeHTML(item.map_url)}" target="_blank" rel="noopener noreferrer" class="tf-action-link" title="開啟 Google 地圖純地址導航">導航</a>
                <button type="button" class="tf-detail-btn" data-open-detail="${escapeHTML(item.uniqueKey)}">詳細</button>
              </div>
            </div>
          </div>
        </article>
      </div>
    `;
  }

  let isComposing = false;

  function ensureShell(mount) {
    if (mount.querySelector('#tf-split-layout')) return;

    const routes = getRoutes();
    const routeButtonsHTML = routes.map(r => `
      <button type="button" class="tf-route-btn" data-route-mode="${escapeHTML(r.id)}">
        ${escapeHTML(r.shortLabel || r.label)}
      </button>
    `).join('');

    mount.innerHTML = `
      <section id="spot2">
        <div id="tf-chooser-view" class="tf-chooser-view">
          <h2 class="section-heading">今天想先逛哪一邊？</h2>
          <p class="section-sub">先挑一個分類，下面直接切換成清單和路線圖。</p>
          <div class="tf-chooser-grid">
            <button type="button" class="tf-chooser-card" data-choose-type="attraction">
              <img src="pic_assest/六腳鄉/slides/製糖廠.jpg" alt="觀光景點代表圖" class="tf-chooser-bg">
              <div class="tf-chooser-overlay">
                <span class="tf-chooser-count" id="tf-count-attraction">4 個地點</span>
                <h3>觀光景點</h3>
                <p>糖廠、用九柑仔店、生態公園與黃花風鈴木步道</p>
              </div>
            </button>

            <button type="button" class="tf-chooser-card" data-choose-type="restaurant">
              <img src="pic_assest/六腳鄉/第一張.jpg" alt="在地美食代表圖" class="tf-chooser-bg">
              <div class="tf-chooser-overlay">
                <span class="tf-chooser-count" id="tf-count-restaurant">5 間店家</span>
                <h3>在地美食</h3>
                <p>傳統豆花、老屋咖啡、蒜頭餅、冰品與市場麵攤</p>
              </div>
            </button>
          </div>
        </div>

        <div id="tf-list-view" class="tf-list-view" hidden>
          <div class="tf-view-nav">
            <button type="button" class="tf-back-btn" id="tf-back-chooser-btn">← 重新選擇</button>
            <div class="tf-quick-switch">
              <button type="button" class="tf-quick-btn" data-quick-type="attraction">看景點</button>
              <button type="button" class="tf-quick-btn" data-quick-type="restaurant">看美食</button>
              <button type="button" class="tf-quick-btn" data-quick-type="all">看全部</button>
            </div>
          </div>

          <h2 class="section-heading">景點與美食地圖</h2>
          <p class="section-sub">左邊挑路線滑清單，右邊對照地圖位置，點卡片或圖釘會同步高亮。</p>

          <div id="tf-split-layout" class="tf-split-layout">
            <div class="tf-list-col-wrap">
              <div class="tf-list-controls">
                <div class="tf-route-bar" role="tablist" aria-label="推薦路線切換">
                  ${routeButtonsHTML}
                  <button type="button" class="tf-route-btn" data-route-mode="all">全部地點</button>
                </div>

                <p id="tf-route-summary" class="tf-route-summary"></p>

                <div id="tf-filter-bar" class="tf-filter-bar is-compact" role="region" aria-label="景點與美食篩選面板">
                  <div class="tf-filter-tabs">
                    <button type="button" class="tf-filter-tab" data-filter-type="all">全部</button>
                    <button type="button" class="tf-filter-tab" data-filter-type="attraction">景點</button>
                    <button type="button" class="tf-filter-tab" data-filter-type="restaurant">美食</button>
                  </div>
                  <div class="tf-filter-inputs">
                    <input
                      type="search"
                      id="tf-search-input"
                      class="tf-search-input"
                      placeholder="搜尋名稱、花生、咖啡..."
                      value="${escapeHTML(state.keyword)}"
                      aria-label="搜尋關鍵字"
                    >
                    <select id="tf-sort-select" class="tf-sort-select" aria-label="排序方式">
                      <option value="default">預設</option>
                      <option value="rating">評分高低</option>
                    </select>
                  </div>
                </div>
              </div>

              <div id="tf-list-col" class="tf-list-col"></div>
            </div>

            <aside class="tf-map-col" aria-label="互動路線地圖">
              <div class="tf-map-panel">
                <div class="tf-map-heading">SVG 互動路線圖</div>
                <div id="tf-map-stage" class="tf-map-stage"></div>
                <div id="tf-map-focus-slot"></div>
              </div>
            </aside>
          </div>
        </div>
      </section>
    `;

    mount.querySelectorAll('[data-choose-type]').forEach(card => {
      card.addEventListener('click', () => {
        const type = card.getAttribute('data-choose-type') || 'all';
        state.viewMode = 'list';
        state.activeMode = 'all';
        state.filterType = type;
        state.keyword = '';
        state.selectedKey = '';
        const searchEl = mount.querySelector('#tf-search-input');
        if (searchEl) searchEl.value = '';
        renderApp();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    const backBtn = mount.querySelector('#tf-back-chooser-btn');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        state.viewMode = 'chooser';
        renderApp();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    mount.querySelectorAll('[data-quick-type]').forEach(btn => {
      btn.addEventListener('click', () => {
        const type = btn.getAttribute('data-quick-type') || 'all';
        state.activeMode = 'all';
        state.filterType = type;
        state.selectedKey = '';
        renderApp();
      });
    });

    mount.querySelectorAll('[data-route-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.activeMode = btn.getAttribute('data-route-mode') || 'food-route';
        state.selectedKey = '';
        renderApp();
      });
    });

    mount.querySelectorAll('[data-filter-type]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextType = btn.getAttribute('data-filter-type') || 'all';
        if (state.activeMode !== 'all') {
          state.activeMode = 'all';
        }
        state.filterType = nextType;
        state.selectedKey = '';
        renderApp();
      });
    });

    const searchInput = mount.querySelector('#tf-search-input');
    if (searchInput) {
      searchInput.addEventListener('compositionstart', () => {
        isComposing = true;
      });
      searchInput.addEventListener('compositionend', e => {
        isComposing = false;
        if (state.activeMode !== 'all' && e.target.value.trim()) {
          state.activeMode = 'all';
        }
        state.keyword = e.target.value;
        renderApp();
      });
      searchInput.addEventListener('input', e => {
        if (isComposing || e.isComposing) return;
        if (state.activeMode !== 'all' && e.target.value.trim()) {
          state.activeMode = 'all';
        }
        state.keyword = e.target.value;
        renderApp();
      });
    }

    const sortSelect = mount.querySelector('#tf-sort-select');
    if (sortSelect) {
      sortSelect.addEventListener('change', e => {
        state.sortBy = e.target.value;
        renderContent();
      });
    }
  }

  function highlightSelection(key, scrollCardIntoView) {
    if (!key) return;
    state.selectedKey = key;

    document.querySelectorAll('.tf-map-pin').forEach(pin => {
      const active = pin.getAttribute('data-pin-key') === key;
      pin.classList.toggle('is-active', active);
      const num = pin.querySelector('.tf-pin-num');
      if (num) num.setAttribute('fill', active ? '#332C27' : '#FAF8F5');
      const dot = pin.querySelector('.tf-pin-dot');
      if (dot) {
        if (active) {
          dot.setAttribute('fill', '#E5B54B');
        } else {
          const item = getAllItems().find(i => i.uniqueKey === pin.getAttribute('data-pin-key'));
          dot.setAttribute('fill', item && item.itemType === 'restaurant' ? '#B47B2B' : '#5C3D2E');
        }
      }
    });

    let matchedCard = null;
    document.querySelectorAll('.tf-card').forEach(card => {
      const active = card.getAttribute('data-item-key') === key;
      card.classList.toggle('is-selected', active);
      const dot = card.closest('.tf-timeline-row')?.querySelector('.tf-timeline-dot');
      if (dot) dot.classList.toggle('is-active', active);
      if (active) matchedCard = card;
    });

    const selectedItem = getAllItems().find(i => i.uniqueKey === key) || null;
    const focusSlot = document.getElementById('tf-map-focus-slot');
    if (focusSlot) focusSlot.innerHTML = buildFocusCard(selectedItem);

    if (scrollCardIntoView && matchedCard) {
      matchedCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function updateMapPanel(entries) {
    const isRouteMode = state.activeMode !== 'all';
    const stage = document.getElementById('tf-map-stage');
    const focusSlot = document.getElementById('tf-map-focus-slot');
    if (!stage || !focusSlot) return;

    const selectedItem = entries.find(e => e.item.uniqueKey === state.selectedKey)?.item || entries[0]?.item || null;
    if (selectedItem) state.selectedKey = selectedItem.uniqueKey;

    stage.innerHTML = buildSvgMap(entries, isRouteMode);
    stage.querySelectorAll('[data-pin-key]').forEach(pin => {
      const activate = () => highlightSelection(pin.getAttribute('data-pin-key'), true);
      pin.addEventListener('click', activate);
      pin.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      });
    });

    focusSlot.innerHTML = buildFocusCard(selectedItem);
  }

  function renderContent() {
    const listCol = document.getElementById('tf-list-col');
    if (!listCol) return;

    const entries = getDisplayedEntries();
    const isRouteMode = state.activeMode !== 'all';

    if (!entries.some(e => e.item.uniqueKey === state.selectedKey)) {
      state.selectedKey = entries[0] ? entries[0].item.uniqueKey : '';
    }

    updateMapPanel(entries);

    if (!entries.length) {
      listCol.innerHTML = '<p class="tf-status">找不到符合條件的地點，可以換個關鍵字或切換分類看看。</p>';
      return;
    }

    listCol.innerHTML = `<div class="tf-list-stack">${entries.map(e => buildCard(e, isRouteMode)).join('')}</div>`;
    bindCardEvents(listCol);
  }

  function renderApp() {
    const mount = document.getElementById('travel-food-app');
    if (!mount) return;

    ensureShell(mount);

    const attrCountEl = mount.querySelector('#tf-count-attraction');
    const restCountEl = mount.querySelector('#tf-count-restaurant');
    if (attrCountEl) attrCountEl.textContent = `${state.attractions.length} 個地點`;
    if (restCountEl) restCountEl.textContent = `${state.restaurants.length} 間店家`;

    const chooserView = mount.querySelector('#tf-chooser-view');
    const listView = mount.querySelector('#tf-list-view');
    const isChooser = state.viewMode === 'chooser';
    if (chooserView) chooserView.hidden = !isChooser;
    if (listView) listView.hidden = isChooser;
    if (isChooser) return;

    mount.querySelectorAll('[data-quick-type]').forEach(btn => {
      const match = state.activeMode === 'all' && btn.getAttribute('data-quick-type') === state.filterType;
      btn.classList.toggle('is-active', match);
    });

    const route = getRoutes().find(r => r.id === state.activeMode);
    mount.querySelectorAll('[data-route-mode]').forEach(btn => {
      btn.classList.toggle('is-active', btn.getAttribute('data-route-mode') === state.activeMode);
    });

    const summaryEl = mount.querySelector('#tf-route-summary');
    if (summaryEl) {
      if (route) {
        summaryEl.textContent = route.summary;
        summaryEl.hidden = false;
      } else {
        summaryEl.textContent = `目前共顯示 ${getDisplayedEntries().length} 個地點，可依類型篩選或評分排序。`;
        summaryEl.hidden = false;
      }
    }

    const filterBar = mount.querySelector('#tf-filter-bar');
    if (filterBar) {
      filterBar.hidden = false;
    }

    mount.querySelectorAll('[data-filter-type]').forEach(btn => {
      btn.classList.toggle('is-active', btn.getAttribute('data-filter-type') === state.filterType);
    });

    const sortSelect = mount.querySelector('#tf-sort-select');
    if (sortSelect) sortSelect.value = state.sortBy;

    renderContent();
  }

  function bindCardEvents(container) {
    container.querySelectorAll('.tf-card').forEach(card => {
      const key = card.getAttribute('data-item-key');
      card.addEventListener('mouseenter', () => highlightSelection(key, false));
      card.addEventListener('click', e => {
        if (e.target.closest('a, button')) return;
        highlightSelection(key, false);
      });
    });

    container.querySelectorAll('[data-open-detail]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-open-detail');
        if (window.LiujiaoApp && typeof window.LiujiaoApp.openDetailByKey === 'function') {
          window.LiujiaoApp.openDetailByKey(key);
        }
      });
    });

    container.querySelectorAll('[data-fav-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-fav-toggle');
        if (window.LiujiaoApp && typeof window.LiujiaoApp.toggleFavoriteByKey === 'function') {
          window.LiujiaoApp.toggleFavoriteByKey(key);
        }
      });
    });
  }

  async function loadAllData() {
    let dbAttractions = [];
    let dbRestaurants = [];

    try {
      const proxyData = await fetchViaPhpProxy();
      dbAttractions = Array.isArray(proxyData.attractions) ? proxyData.attractions : [];
      dbRestaurants = Array.isArray(proxyData.restaurants) ? proxyData.restaurants : [];
      state.sourceLabel = 'mariadb';
    } catch (proxyErr) {
      try {
        const [aRes, rRes] = await Promise.allSettled([
          fetchList('attractions'),
          fetchList('restaurants')
        ]);
        dbAttractions = aRes.status === 'fulfilled' ? aRes.value : [];
        dbRestaurants = rRes.status === 'fulfilled' ? rRes.value : [];
        state.sourceLabel = 'node';
      } catch (_) {
        // 繼續往下讀本機 JSON
      }

      if (!dbAttractions.length && !dbRestaurants.length) {
        try {
          const json = await fetchLocalJsonFallback();
          dbAttractions = Array.isArray(json.attractions) ? json.attractions : [];
          dbRestaurants = Array.isArray(json.restaurants) ? json.restaurants : [];
          state.sourceLabel = 'json';
        } catch (_) {
          state.sourceLabel = 'curated';
        }
      }
    }

    const helper = window.LIUJIAO_DATA;
    state.attractions = helper.mergeWithCurated(dbAttractions, helper.CURATED_ATTRACTIONS, 'attraction');
    state.restaurants = helper.mergeWithCurated(dbRestaurants, helper.CURATED_RESTAURANTS, 'restaurant');

    window.LIUJIAO_CATALOG = {
      attractions: state.attractions,
      restaurants: state.restaurants,
      all: state.attractions.concat(state.restaurants),
      refreshCards: renderApp
    };

    renderApp();
    document.dispatchEvent(new CustomEvent('liujiao:data-ready', { detail: window.LIUJIAO_CATALOG }));
  }

  async function initTravelFoodApp() {
    const mount = document.getElementById('travel-food-app');
    if (mount) {
      mount.innerHTML = `
        <section id="spot2">
          <h2 class="section-heading">景點與美食路線</h2>
          <p class="tf-status">景點與美食資料載入中...</p>
        </section>
      `;
    }

    await loadAllData();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTravelFoodApp);
  } else {
    initTravelFoodApp();
  }
})();
