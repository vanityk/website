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

  function buildCard(item) {
    const isRestaurant = item.itemType === 'restaurant';
    const name = escapeHTML(item.name);
    const rating = item.rating ? `★ ${escapeHTML(item.rating)}` : '';
    const address = escapeHTML(item.address || item.city || '');
    const desc = escapeHTML(item.description || '');
    const saved = isFavorite(item);

    const badges = [];
    if (item.city) badges.push(item.city);
    if (isRestaurant) {
      if (item.cuisine_type) badges.push(item.cuisine_type);
      if (item.price_range) badges.push(item.price_range);
    } else {
      if (item.category) badges.push(item.category);
      if (item.price_info) badges.push(item.price_info.split('（')[0]);
    }

    const badgesHTML = badges
      .map(b => `<span class="tf-badge">${escapeHTML(b)}</span>`)
      .join('');

    const reviewLabel = isRestaurant ? '團隊實訪評價：' : '推薦亮點：';
    const reviewText = isRestaurant ? item.team_review : item.signature;

    return `
      <article class="tf-card" data-item-key="${escapeHTML(item.uniqueKey)}">
        <div>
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

          <div class="tf-tags">${badgesHTML}</div>

          <p class="tf-address">
            <a href="${escapeHTML(item.map_url)}" target="_blank" rel="noopener noreferrer" style="color: inherit; text-decoration: none;">
              地址：${address}
            </a>
          </p>

          <p class="tf-desc">${desc}</p>

          <div class="tf-parking-box">
            <strong>自駕停車：</strong>${escapeHTML(item.parking_name)}
          </div>

          <p class="tf-review-snippet">
            <strong>${reviewLabel}</strong>${escapeHTML(reviewText)}
          </p>
        </div>

        <div class="tf-card-actions">
          <a href="${escapeHTML(item.map_url)}" target="_blank" rel="noopener noreferrer" class="tf-action-link" title="開啟 Google 地圖導航">
            ${isRestaurant ? '店家位置' : '景點導航'}
          </a>
          <a href="${escapeHTML(item.parking_map_url)}" target="_blank" rel="noopener noreferrer" class="tf-action-link" title="開啟附近停車位置">
            停車位置
          </a>
          <button type="button" class="tf-detail-btn" data-open-detail="${escapeHTML(item.uniqueKey)}">
            查看詳細
          </button>
        </div>
      </article>
    `;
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

  function renderSection(title, items) {
    const cardsHTML = items.length
      ? items.map(buildCard).join('')
      : '<p class="tf-status">找不到符合篩選條件的地點，試試看切換分類或清空搜尋字詞。</p>';

    return `
      <div class="tf-section">
        <h2 class="tf-title">${escapeHTML(title)}（${items.length}）</h2>
        <div class="tf-grid">${cardsHTML}</div>
      </div>
    `;
  }

  let isComposing = false;

  function ensureShell(mount) {
    if (mount.querySelector('#tf-results-container')) return;

    mount.innerHTML = `
      <section id="spot2">
        <h2 class="section-heading">六腳的目的地</h2>
        <p class="section-sub">整合自駕停車資訊、Google Maps 一鍵導航與團隊親自探訪評價，讓你週末騎車開車都順路。</p>

        <div class="tf-filter-bar" role="region" aria-label="景點與美食篩選面板">
          <div class="tf-filter-tabs">
            <button type="button" class="tf-filter-tab" data-filter-type="all">全部</button>
            <button type="button" class="tf-filter-tab" data-filter-type="attraction">觀光景點</button>
            <button type="button" class="tf-filter-tab" data-filter-type="restaurant">在地美食</button>
          </div>

          <div class="tf-filter-inputs">
            <input
              type="search"
              id="tf-search-input"
              class="tf-search-input"
              placeholder="搜尋景點、美食、花生、咖啡..."
              value="${escapeHTML(state.keyword)}"
              aria-label="搜尋關鍵字"
            >
            <select id="tf-sort-select" class="tf-sort-select" aria-label="排序方式">
              <option value="default">預設推薦排序</option>
              <option value="rating">評分由高到低</option>
            </select>
          </div>
        </div>

        <div id="tf-results-container"></div>
      </section>
    `;

    mount.querySelectorAll('[data-filter-type]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.filterType = btn.getAttribute('data-filter-type') || 'all';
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
        state.keyword = e.target.value;
        renderResults();
      });
      searchInput.addEventListener('input', e => {
        if (isComposing || e.isComposing) return;
        state.keyword = e.target.value;
        renderResults();
      });
    }

    const sortSelect = mount.querySelector('#tf-sort-select');
    if (sortSelect) {
      sortSelect.addEventListener('change', e => {
        state.sortBy = e.target.value;
        renderResults();
      });
    }
  }

  function renderResults() {
    const resultsEl = document.getElementById('tf-results-container');
    if (!resultsEl) return;

    const filteredAttractions = filterAndSort(state.attractions);
    const filteredRestaurants = filterAndSort(state.restaurants);

    const sectionsHTML = [];
    if (state.filterType === 'all' || state.filterType === 'attraction') {
      sectionsHTML.push(renderSection('精選觀光景點', filteredAttractions));
    }
    if (state.filterType === 'all' || state.filterType === 'restaurant') {
      sectionsHTML.push(renderSection('在地美食與老屋咖啡', filteredRestaurants));
    }

    resultsEl.innerHTML = sectionsHTML.join('');
    bindCardEvents(resultsEl);
  }

  function renderApp() {
    const mount = document.getElementById('travel-food-app');
    if (!mount) return;

    ensureShell(mount);

    mount.querySelectorAll('[data-filter-type]').forEach(btn => {
      btn.classList.toggle('is-active', btn.getAttribute('data-filter-type') === state.filterType);
    });

    const sortSelect = mount.querySelector('#tf-sort-select');
    if (sortSelect) sortSelect.value = state.sortBy;

    renderResults();
  }

  function bindCardEvents(container) {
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
    if (!mount) return;

    mount.innerHTML = `
      <section id="spot2">
        <h2 class="section-heading">六腳的目的地</h2>
        <p class="tf-status">景點與美食資料載入中...</p>
      </section>
    `;

    await loadAllData();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTravelFoodApp);
  } else {
    initTravelFoodApp();
  }
})();
