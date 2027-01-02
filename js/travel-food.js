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
    mobileTab: 'list', // 'list' | 'map'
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

  // 中英文意圖／情境同義詞群組（純前端模糊搜尋用）
  const SEARCH_SYNONYMS = [
    ['正餐', '吃飯', '吃的', '鹹食', '飽', '午餐', '早餐', '早午餐', '小吃', '麵', '乾麵', '意麵', '湯', '市場', '銅板', '平價', 'noodle', 'food', 'eat', 'lunch', 'breakfast'],
    ['甜點', '下午茶', '點心', '甜食', '咖啡', '拿鐵', '飲料', '喝的', '發呆', '看書', '吹冷氣', '坐一下', '文青', '老屋', '藝廊', '書', '米廠', 'coffee', 'cafe', 'latte', 'dessert', 'tea', 'chill'],
    ['消暑', '解熱', '夏天', '好熱', '冰', '冰品', '冰棒', '冰淇淋', '豆花', '粉圓', '糖廠冰', '紅豆', 'ice', 'cold'],
    ['伴手禮', '土產', '名產', '手信', '買回家', '送禮', '餅', '糕餅', '餅舖', '蒜頭餅', '黑糖糕', '特產', '花生', 'gift', 'souvenir', 'garlic'],
    ['拍照', '打卡', '攝影', '好拍', '風景', '花', '黃花', '風鈴木', '苦楝', '季節', '懷舊', '復古', '古早味', '老街', '影集', '偶像劇', '漫畫', '取景', '柑仔店', '雜貨店', '歷史', '文化', '五分車', '鐵道', '火車', 'photo', 'drama', 'retro', 'old', 'train'],
    ['散步', '走走', '放鬆', '戶外', '踏青', '野餐', '草地', '運動', '騎車', '腳踏車', '自行車', '狗', '寵物', '毛小孩', '遛狗', '親子', '小孩', '公園', '步道', '免費', '免門票', '不用錢', '好停車', 'park', 'walk', 'bike', 'pet', 'dog', 'free']
  ];

  function expandTokenSynonyms(token) {
    const t = token.toLowerCase();
    const expanded = new Set([t]);
    SEARCH_SYNONYMS.forEach(group => {
      const hit = group.some(w => {
        const wl = w.toLowerCase();
        return t === wl || (t.length >= 2 && (t.includes(wl) || wl.includes(t)));
      });
      if (hit) {
        group.forEach(w => expanded.add(w.toLowerCase()));
      }
    });
    return Array.from(expanded);
  }

  function filterAndSort(list) {
    const rawKw = state.keyword.trim().toLowerCase();
    let scored = list.map(item => {
      if (!rawKw) return { item, score: 1, matchedTokens: 1 };

      const haystack = [
        item.name,
        item.address,
        item.description,
        item.cuisine_type,
        item.category,
        item.price_info,
        item.price_range,
        item.signature,
        item.team_review,
        item.parking_name
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const tokens = rawKw.split(/\s+/).filter(Boolean);
      let matchedTokens = 0;
      let score = 0;

      tokens.forEach(tok => {
        const directMatch = haystack.includes(tok);
        const synonyms = expandTokenSynonyms(tok);
        const synMatch = synonyms.some(s => haystack.includes(s));
        if (directMatch) {
          matchedTokens += 1;
          score += 10;
        } else if (synMatch) {
          matchedTokens += 1;
          score += 4;
        }
      });

      return { item, score, matchedTokens, totalTokens: tokens.length };
    });

    if (rawKw) {
      const tokensCount = rawKw.split(/\s+/).filter(Boolean).length;
      const allMatched = scored.filter(s => s.matchedTokens === tokensCount);
      scored = allMatched.length ? allMatched : scored.filter(s => s.matchedTokens > 0);
      scored.sort((a, b) => {
        if (b.matchedTokens !== a.matchedTokens) return b.matchedTokens - a.matchedTokens;
        if (b.score !== a.score) return b.score - a.score;
        return (parseFloat(b.item.rating) || 0) - (parseFloat(a.item.rating) || 0);
      });
    }

    let result = scored.map(s => s.item);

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
            transit: stop.transit || '',
            tip: stop.tip || ''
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
      // 個別微調標籤上下位置，避免與路名或相鄰圖釘重疊
      const putAbove = p.y > 240 || item.name.includes('木精靈') || item.name.includes('市場');
      const labelY = putAbove ? p.y - 21 : p.y + 27;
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
        <text x="336" y="189" text-anchor="middle" fill="#8A7F76" font-size="9">南宮路</text>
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
          <p class="tf-map-focus-addr">P ${escapeHTML(item.parking_name || item.address || '')}</p>
        </div>
        <a href="${escapeHTML(item.map_url)}" target="_blank" rel="noopener noreferrer" class="tf-focus-nav-btn">
          Google 導航 ↗
        </a>
        <div class="tf-focus-mobile-actions">
          <a href="${escapeHTML(item.parking_map_url || item.map_url)}" target="_blank" rel="noopener noreferrer" class="tf-focus-parking-btn">P 停車</a>
          <a href="${escapeHTML(item.map_url)}" target="_blank" rel="noopener noreferrer" class="tf-focus-go-btn">導航</a>
          <button type="button" class="tf-focus-detail-btn" data-open-detail="${escapeHTML(item.uniqueKey)}">詳細</button>
        </div>
      </div>
    `;
  }

  function buildRouteGoogleMapsUrl(entries) {
    if (!entries.length) return '#';
    const addrs = entries.map(e => {
      const raw = (e.item.address || e.item.city || e.item.name || '嘉義縣六腳鄉');
      return String(raw).replace(/（[^）]*）/g, '').replace(/\([^)]*\)/g, '').trim();
    });
    if (addrs.length === 1) {
      return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addrs[0])}&travelmode=driving`;
    }
    const origin = addrs[0];
    const destination = addrs[addrs.length - 1];
    const mid = addrs.slice(1, -1);
    const wp = mid.length ? `&waypoints=${encodeURIComponent(mid.join('|'))}` : '';
    return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}${wp}&travelmode=driving`;
  }

  function buildCard(entry, isRouteMode) {
    const { item, stepNumber, tip, transit } = entry;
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

    const visitBadge = item.visited === false
      ? '<span class="tf-badge is-wishlist">口袋名單</span>'
      : '<span class="tf-badge is-visited">團隊實訪</span>';
    const badgesHTML = [visitBadge].concat(
      badges.slice(0, 2).map(b => `<span class="tf-badge">${escapeHTML(b)}</span>`)
    ).join('');

    const reviewText = (isRouteMode && tip)
      ? tip
      : (isRestaurant ? item.team_review : item.signature);
    const imageSrc = escapeHTML(item.image || 'pic_assest/六腳鄉/spots/attraction-suantou-sugar.jpg');
    const parkingShort = escapeHTML(item.parking_name || '周邊路邊停車');

    const transitRowHTML = isRouteMode && transit
      ? `<div class="tf-transit-hint"><span>↓ ${escapeHTML(transit)}</span></div>`
      : '';

    return `
      <div class="tf-route-entry-wrap">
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
                    aria-label="${saved ? '從行程移除' : '加入行程'}"
                  >${saved ? '✓ 已加入' : '+ 加入行程'}</button>
                </div>
              </div>

              <div class="tf-compact-meta">
                <span class="tf-compact-badges">${badgesHTML}</span>
              </div>

              <div class="tf-compact-parking-row" title="${parkingShort}">
                <span class="tf-parking-badge" aria-hidden="true">P</span>
                <span class="tf-compact-parking-text">${parkingShort}</span>
              </div>

              <div class="tf-compact-bottom">
                <p class="tf-compact-review" title="${escapeHTML(reviewText)}">${escapeHTML(reviewText)}</p>
                <div class="tf-compact-actions">
                  <a href="${escapeHTML(item.parking_map_url || item.map_url)}" target="_blank" rel="noopener noreferrer" class="tf-action-link tf-parking-link" title="先導航至停車處再前往目的地">P 停車</a>
                  <a href="${escapeHTML(item.map_url)}" target="_blank" rel="noopener noreferrer" class="tf-action-link" title="開啟 Google 地圖純地址導航">導航</a>
                  <button type="button" class="tf-detail-btn" data-open-detail="${escapeHTML(item.uniqueKey)}">詳細</button>
                </div>
              </div>
            </div>
          </article>
        </div>
        ${transitRowHTML}
      </div>
    `;
  }

  let isComposing = false;

  function ensureShell(mount) {
    if (mount.querySelector('#tf-split-layout')) return;

    const routes = getRoutes();
    const chooserRoutesHTML = routes.map(r => {
      const stopCount = Array.isArray(r.stops) ? r.stops.length : 0;
      const metaParts = (r.summary || '').split('·').map(s => s.trim());
      const briefMeta = r.badge || metaParts.slice(0, 2).join(' · ') || `${stopCount} 站`;
      const coverSrc = r.cover || 'pic_assest/六腳鄉/spots/attraction-suantou-sugar.jpg';
      const previewStops = Array.isArray(r.stopsPreview) && r.stopsPreview.length
        ? r.stopsPreview
        : (r.stops || []).map(s => s.name.slice(0, 2));
      const previewHTML = previewStops
        .map((label, idx) => {
          const arrow = idx < previewStops.length - 1
            ? '<span class="tf-route-preview-arrow" aria-hidden="true">→</span>'
            : '';
          return `<span class="tf-route-preview-stop">${escapeHTML(label)}</span>${arrow}`;
        })
        .join('');

      return `
        <button type="button" class="tf-chooser-route-card" data-choose-route="${escapeHTML(r.id)}">
          <img src="${escapeHTML(coverSrc)}" alt="${escapeHTML(r.shortLabel || r.label)}代表圖" class="tf-chooser-route-bg" loading="lazy">
          <div class="tf-chooser-route-overlay">
            <span class="tf-chooser-count tf-chooser-route-badge">${escapeHTML(briefMeta)}</span>
            <span class="tf-chooser-route-title">${escapeHTML(r.shortLabel || r.label)}</span>
            <div class="tf-chooser-route-path" aria-label="站點順序">${previewHTML}</div>
            <span class="tf-chooser-route-cta">查看路線 <span class="tf-cta-arrow" aria-hidden="true">→</span></span>
          </div>
        </button>
      `;
    }).join('');

    mount.innerHTML = `
      <section id="spot2">
        <div id="tf-chooser-view" class="tf-chooser-view">
          <h2 class="section-heading">去哪裡👀</h2>
          
          <div class="tf-chooser-grid">
            <button type="button" class="tf-chooser-card" data-choose-type="attraction">
              <img src="pic_assest/六腳鄉/spots/attraction-suantou-sugar.jpg" alt="觀光景點代表圖" class="tf-chooser-bg">
              <div class="tf-chooser-overlay">
                <span class="tf-chooser-count" id="tf-count-attraction">4 個地點</span>
                <h3>觀光景點</h3>
                <p>糖廠、用九柑仔店、生態公園與黃花風鈴木步道</p>
              </div>
            </button>

            <button type="button" class="tf-chooser-card" data-choose-type="restaurant">
              <img src="pic_assest/六腳鄉/spots/food-chunkui-cafe.jpg" alt="在地美食代表圖" class="tf-chooser-bg">
              <div class="tf-chooser-overlay">
                <span class="tf-chooser-count" id="tf-count-restaurant">5 間店家</span>
                <h3>在地美食</h3>
                <p>傳統豆花、老屋咖啡、蒜頭餅、冰品與市場麵攤</p>
              </div>
            </button>
          </div>
          <br><br>
          <h2 class="section-heading">不想動腦？直接選懶人包！</h2>
          <div class="tf-chooser-routes-box">
            
            <div class="tf-chooser-routes-grid">
              ${chooserRoutesHTML}
            </div>
          </div>
        </div>

        <div id="tf-list-view" class="tf-list-view" hidden>
          <div class="tf-view-nav">
            <button type="button" class="tf-back-btn" id="tf-back-chooser-btn">← 重新選擇</button>
            <div class="tf-quick-switch" id="tf-quick-switch">
              <button type="button" class="tf-quick-btn" data-quick-type="all">看全部</button>
              <button type="button" class="tf-quick-btn" data-quick-type="attraction">看景點</button>
              <button type="button" class="tf-quick-btn" data-quick-type="restaurant">看美食</button>
            </div>
            <a id="tf-route-gmaps-btn" href="#" target="_blank" rel="noopener noreferrer" class="tf-route-gmaps-btn" hidden>一鍵開啟 Google 路線 ↗</a>
          </div>

          <h2 class="section-heading" id="tf-list-heading">景點與美食地圖</h2>
          <p class="section-sub" id="tf-list-sub">左邊滑清單，右邊對照地圖位置，點卡片或圖釘會同步高亮。</p>

          <div class="tf-top-controls" id="tf-top-controls">
            <p id="tf-route-note" class="tf-route-note" hidden></p>

            <div id="tf-filter-bar" class="tf-filter-bar is-compact" role="region" aria-label="景點與美食搜尋列">
              <div class="tf-filter-inputs is-full">
                <input
                  type="search"
                  id="tf-search-input"
                  class="tf-search-input"
                  placeholder="試試看：咖啡、想吃冰、免費、拍照、遛狗、coffee..."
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

          <div class="tf-mobile-view-toggle" id="tf-mobile-view-toggle" role="tablist" aria-label="手機檢視切換">
            <button type="button" class="tf-mobile-tab-btn is-active" data-tf-mobile-tab="list">清單</button>
            <button type="button" class="tf-mobile-tab-btn" data-tf-mobile-tab="map">地圖</button>
          </div>

          <div id="tf-split-layout" class="tf-split-layout" data-mobile-tab="list">
            <div class="tf-list-col-wrap">
              <div id="tf-list-col" class="tf-list-col"></div>
            </div>

            <aside class="tf-map-col" aria-label="互動路線地圖">
              <div class="tf-map-panel">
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

    mount.querySelectorAll('[data-choose-route]').forEach(btn => {
      btn.addEventListener('click', () => {
        const routeId = btn.getAttribute('data-choose-route') || 'lazy-route';
        state.viewMode = 'list';
        state.activeMode = routeId;
        state.filterType = 'all';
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
        state.activeMode = btn.getAttribute('data-route-mode') || 'lazy-route';
        state.filterType = 'all';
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

    const mobileToggle = mount.querySelector('#tf-mobile-view-toggle');
    const splitLayout = mount.querySelector('#tf-split-layout');
    if (mobileToggle && splitLayout) {
      mobileToggle.querySelectorAll('[data-tf-mobile-tab]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.mobileTab = btn.getAttribute('data-tf-mobile-tab') || 'list';
          splitLayout.setAttribute('data-mobile-tab', state.mobileTab);
          mobileToggle.querySelectorAll('[data-tf-mobile-tab]').forEach(b => {
            b.classList.toggle('is-active', b === btn);
          });
        });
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
    if (focusSlot) {
      focusSlot.innerHTML = buildFocusCard(selectedItem);
      bindFocusDetailBtn(focusSlot);
    }

    if (scrollCardIntoView && matchedCard && state.mobileTab !== 'map') {
      matchedCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function bindFocusDetailBtn(focusSlot) {
    if (!focusSlot) return;
    focusSlot.querySelectorAll('[data-open-detail]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-open-detail');
        if (window.LiujiaoApp && typeof window.LiujiaoApp.openDetailByKey === 'function') {
          window.LiujiaoApp.openDetailByKey(key);
        }
      });
    });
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
    bindFocusDetailBtn(focusSlot);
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
      const kw = state.keyword.trim();
      let crossHintHTML = '';
      if (kw && state.filterType !== 'all') {
        const otherType = state.filterType === 'attraction' ? 'restaurant' : 'attraction';
        const otherList = otherType === 'attraction' ? state.attractions : state.restaurants;
        const otherCount = filterAndSort(otherList).length;
        if (otherCount > 0) {
          const curLabel = state.filterType === 'attraction' ? '景點' : '美食';
          const otherLabel = otherType === 'attraction' ? '景點' : '美食';
          crossHintHTML = `
            <div class="tf-empty-search">
              <p class="tf-status">在「${curLabel}」找不到「${escapeHTML(kw)}」，但在「${otherLabel}」找到 ${otherCount} 筆結果。</p>
              <button type="button" class="tf-route-gmaps-btn" id="tf-switch-all-btn" style="border:none;cursor:pointer;">切換到全部查看</button>
              <button type="button" class="tf-clear-search-btn" id="tf-clear-search-btn">清除搜尋</button>
            </div>
          `;
        }
      }

      listCol.innerHTML = crossHintHTML || `
        <div class="tf-empty-search">
          <p class="tf-status">找不到符合「${escapeHTML(kw)}」的地點，可以換個關鍵字試試。</p>
          <button type="button" class="tf-clear-search-btn" id="tf-clear-search-btn">清除搜尋</button>
        </div>
      `;

      const switchAllBtn = document.getElementById('tf-switch-all-btn');
      if (switchAllBtn) {
        switchAllBtn.addEventListener('click', () => {
          state.activeMode = 'all';
          state.filterType = 'all';
          renderApp();
        });
      }
      const clearBtn = document.getElementById('tf-clear-search-btn');
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          state.keyword = '';
          const inputEl = document.getElementById('tf-search-input');
          if (inputEl) inputEl.value = '';
          renderApp();
        });
      }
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

    const route = getRoutes().find(r => r.id === state.activeMode);
    const isRouteView = Boolean(route);

    const quickSwitch = mount.querySelector('#tf-quick-switch');
    const gmapsBtn = mount.querySelector('#tf-route-gmaps-btn');
    const filterBar = mount.querySelector('#tf-filter-bar');
    const headingEl = mount.querySelector('#tf-list-heading');
    const subEl = mount.querySelector('#tf-list-sub');
    const noteEl = mount.querySelector('#tf-route-note');

    if (isRouteView) {
      // 狀態 A：懶人包路線模式
      if (quickSwitch) quickSwitch.hidden = true;
      if (filterBar) filterBar.hidden = true;
      if (gmapsBtn) {
        gmapsBtn.href = buildRouteGoogleMapsUrl(getDisplayedEntries());
        gmapsBtn.hidden = false;
      }
      if (headingEl) headingEl.textContent = route.label;
      if (subEl) subEl.textContent = route.summary;
      if (noteEl) {
        if (route.note) {
          noteEl.textContent = route.note;
          noteEl.hidden = false;
        } else {
          noteEl.hidden = true;
        }
      }
    } else {
      // 狀態 B：分類自由瀏覽模式
      if (quickSwitch) quickSwitch.hidden = false;
      if (filterBar) filterBar.hidden = false;
      if (gmapsBtn) gmapsBtn.hidden = true;
      if (noteEl) noteEl.hidden = true;

      const cnt = getDisplayedEntries().length;
      if (headingEl) {
        if (state.filterType === 'attraction') headingEl.textContent = '觀光景點';
        else if (state.filterType === 'restaurant') headingEl.textContent = '在地美食';
        else headingEl.textContent = '景點與美食地圖';
      }
      if (subEl) {
        if (state.filterType === 'attraction') subEl.textContent = `目前顯示 ${cnt} 個觀光景點，點卡片或圖釘會同步高亮。`;
        else if (state.filterType === 'restaurant') subEl.textContent = `目前顯示 ${cnt} 間在地美食，點卡片或圖釘會同步高亮。`;
        else subEl.textContent = `目前顯示 ${cnt} 個地點，點卡片或圖釘會同步高亮。`;
      }

      mount.querySelectorAll('[data-quick-type]').forEach(btn => {
        const match = btn.getAttribute('data-quick-type') === state.filterType;
        btn.classList.toggle('is-active', match);
      });

      const searchInputEl = mount.querySelector('#tf-search-input');
      if (searchInputEl) {
        if (state.filterType === 'attraction') {
          searchInputEl.placeholder = '試試看：拍照、免費、老街、遛狗、park...';
        } else if (state.filterType === 'restaurant') {
          searchInputEl.placeholder = '試試看：咖啡、想吃冰、豆花、伴手禮、coffee...';
        } else {
          searchInputEl.placeholder = '試試看：咖啡、想吃冰、免費、拍照、遛狗、coffee...';
        }
      }
    }

    mount.querySelectorAll('[data-filter-type]').forEach(btn => {
      btn.classList.toggle('is-active', btn.getAttribute('data-filter-type') === state.filterType);
    });

    const sortSelect = mount.querySelector('#tf-sort-select');
    if (sortSelect) sortSelect.value = state.sortBy;

    renderContent();
  }

  function ensureFloatingTripBar() {
    if (!document.getElementById('travel-food-app')) return null;
    let bar = document.getElementById('floating-trip-bar');
    if (bar) return bar;

    bar = document.createElement('div');
    bar.id = 'floating-trip-bar';
    bar.className = 'floating-trip-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', '已加入行程快捷列');
    bar.hidden = true;
    bar.innerHTML = `
      <div class="floating-trip-info">
        <span class="floating-trip-count-wrap">已加入行程：<strong id="floating-trip-count">0</strong> 個地點</span>
        <span class="floating-trip-preview" id="floating-trip-preview"></span>
      </div>
      <a href="trip.html" class="floating-trip-cta" id="floating-trip-cta">去排順序與導航 <span aria-hidden="true">→</span></a>
    `;
    document.body.appendChild(bar);
    return bar;
  }

  function pulseTarget(el) {
    if (!el) return;
    el.classList.remove('is-bump');
    // 強制重排以重播動畫
    void el.offsetWidth;
    el.classList.add('is-bump');
    setTimeout(() => el.classList.remove('is-bump'), 360);
  }

  function updateFloatingTripBar(favsList) {
    const bar = ensureFloatingTripBar();
    if (!bar) return;

    const list = Array.isArray(favsList)
      ? favsList
      : (window.LiujiaoApp && typeof window.LiujiaoApp.getFavorites === 'function'
          ? window.LiujiaoApp.getFavorites()
          : []);

    const countEl = bar.querySelector('#floating-trip-count');
    const previewEl = bar.querySelector('#floating-trip-preview');

    if (countEl) countEl.textContent = String(list.length);
    if (previewEl) {
      const names = list.slice(0, 2).map(f => f.name).filter(Boolean);
      const suffix = list.length > 2 ? ` 等 ${list.length} 站` : '';
      previewEl.textContent = names.length ? `${names.join('、')}${suffix}` : '';
    }

    if (list.length >= 1) {
      bar.hidden = false;
      requestAnimationFrame(() => bar.classList.add('is-visible'));
    } else {
      bar.classList.remove('is-visible');
      setTimeout(() => {
        if (!bar.classList.contains('is-visible')) bar.hidden = true;
      }, 260);
    }
  }

  function animateFlyToTripBar(cardEl) {
    if (!cardEl) return;
    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bar = document.getElementById('floating-trip-bar');
    const barVisible = bar && bar.classList.contains('is-visible') && !bar.hidden;
    const targetEl = barVisible
      ? (bar.querySelector('#floating-trip-count') || bar.querySelector('#floating-trip-cta') || bar)
      : document.getElementById('nav-fav-count');

    if (prefersReduced || !targetEl || typeof Element.prototype.animate !== 'function') {
      pulseTarget(targetEl);
      return;
    }

    const sourceEl = cardEl.querySelector('.tf-card-media img') || cardEl;
    const srcRect = sourceEl.getBoundingClientRect();
    const dstRect = targetEl.getBoundingClientRect();
    if (!srcRect.width || !srcRect.height) {
      pulseTarget(targetEl);
      return;
    }

    const clone = sourceEl.cloneNode(true);
    clone.classList.add('tf-fly-clone');
    clone.style.position = 'fixed';
    clone.style.left = `${srcRect.left}px`;
    clone.style.top = `${srcRect.top}px`;
    clone.style.width = `${srcRect.width}px`;
    clone.style.height = `${srcRect.height}px`;
    clone.style.margin = '0';
    clone.style.borderRadius = '10px';
    clone.style.objectFit = 'cover';
    clone.style.pointerEvents = 'none';
    clone.style.zIndex = '9999';
    clone.style.boxShadow = '0 10px 26px rgba(0, 0, 0, 0.32)';
    document.body.appendChild(clone);

    const dx = (dstRect.left + dstRect.width / 2) - (srcRect.left + srcRect.width / 2);
    const dy = (dstRect.top + dstRect.height / 2) - (srcRect.top + srcRect.height / 2);
    // 柔和拋物線弧度：視水平距離微彎，並在中段向上抬升
    const arcLift = Math.max(46, Math.min(110, Math.abs(dy) * 0.22 + 36));
    const arcX = dx >= 0 ? -Math.min(32, Math.abs(dx) * 0.08) : Math.min(32, Math.abs(dx) * 0.08);

    const anim = clone.animate(
      [
        {
          offset: 0,
          transform: 'translate(0, 0) scale(1)',
          opacity: 1,
          borderRadius: '10px',
          boxShadow: '0 6px 16px rgba(0, 0, 0, 0.22)'
        },
        {
          offset: 0.18,
          transform: 'translate(0, -10px) scale(1.08)',
          opacity: 1,
          borderRadius: '10px',
          boxShadow: '0 16px 32px rgba(0, 0, 0, 0.34)'
        },
        {
          offset: 0.48,
          transform: `translate(${dx * 0.44 + arcX}px, ${dy * 0.3 - arcLift}px) scale(0.76)`,
          opacity: 1,
          borderRadius: '18px',
          boxShadow: '0 12px 26px rgba(0, 0, 0, 0.28)'
        },
        {
          offset: 0.7,
          transform: `translate(${dx * 0.78}px, ${dy * 0.74 - 16}px) scale(0.42)`,
          opacity: 1,
          borderRadius: '32px',
          boxShadow: '0 8px 18px rgba(0, 0, 0, 0.2)'
        },
        {
          offset: 1,
          transform: `translate(${dx}px, ${dy}px) scale(0.18)`,
          opacity: 0.15,
          borderRadius: '50%',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.12)'
        }
      ],
      {
        duration: 900,
        easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
        fill: 'forwards'
      }
    );

    const cleanup = () => {
      if (clone.parentNode) clone.parentNode.removeChild(clone);
      pulseTarget(barVisible ? (bar.querySelector('#floating-trip-cta') || targetEl) : targetEl);
      if (barVisible) pulseTarget(bar.querySelector('#floating-trip-count'));
    };
    anim.onfinish = cleanup;
    anim.oncancel = cleanup;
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
        const wasSaved = btn.classList.contains('is-saved');
        const cardEl = btn.closest('.tf-card');
        if (!wasSaved && cardEl) {
          animateFlyToTripBar(cardEl);
        }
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
    ensureFloatingTripBar();
    updateFloatingTripBar();
    document.addEventListener('liujiao:favorites-changed', e => {
      updateFloatingTripBar(e.detail && e.detail.favorites);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTravelFoodApp);
  } else {
    initTravelFoodApp();
  }
})();
