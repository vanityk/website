(() => {
  // 若未來部署上線或改 Port，只需改這裡即可
  const API_BASE = 'http://localhost:3000/api';

  document.addEventListener('DOMContentLoaded', () => {
    const root = document.getElementById('travel-food-app');
    if (!root) return;

    // 1. 建立模組骨架（id="spot2" 剛好對應你導覽列的 Destinations 錨點）
    root.innerHTML = `
      <div id="spot2">
        <section class="tf-section">
          <h2 class="tf-title">漫遊景點</h2>
          <div id="tf-attractions-grid" class="tf-grid">
            <p class="tf-status">正在翻開旅遊手札...</p>
          </div>
        </section>

        <section class="tf-section">
          <h2 class="tf-title">在地風味</h2>
          <div id="tf-restaurants-grid" class="tf-grid">
            <p class="tf-status">正在尋找在地美味...</p>
          </div>
        </section>
      </div>
    `;

    // 2. 載入資料
    loadAttractions();
    loadRestaurants();
  });

  async function loadAttractions() {
    const grid = document.getElementById('tf-attractions-grid');
    try {
      const res = await fetch(`${API_BASE}/attractions`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const list = Array.isArray(json) ? json : (json.data || []);

      if (list.length === 0) {
        grid.innerHTML = '<p class="tf-status">目前尚無景點紀錄。</p>';
        return;
      }

      grid.innerHTML = list.map(item => `
        <article class="tf-card">
          <div>
            <div class="tf-card-header">
              <h3>${escapeHTML(item.name)}</h3>
              <span class="tf-rating">★ ${item.rating ?? '0.0'}</span>
            </div>
            <div class="tf-tags">
              ${item.city ? `<span class="tf-badge">${escapeHTML(item.city)}</span>` : ''}
            </div>
            <p class="tf-address">📍 ${escapeHTML(item.address || '地址待補')}</p>
            <p class="tf-desc">${escapeHTML(item.description || '')}</p>
          </div>
        </article>
      `).join('');
    } catch (err) {
      console.error('景點載入失敗:', err);
      grid.innerHTML = `<p class="tf-status">無法取得景點資料（請確認 Node.js 伺服器已啟動）：${err.message}</p>`;
    }
  }

  async function loadRestaurants() {
    const grid = document.getElementById('tf-restaurants-grid');
    try {
      const res = await fetch(`${API_BASE}/restaurants`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const list = Array.isArray(json) ? json : (json.data || []);

      if (list.length === 0) {
        grid.innerHTML = '<p class="tf-status">目前尚無美食店家紀錄。</p>';
        return;
      }

      grid.innerHTML = list.map(item => `
        <article class="tf-card">
          <div>
            <div class="tf-card-header">
              <h3>${escapeHTML(item.name)}</h3>
              <span class="tf-rating">★ ${item.rating ?? '0.0'}</span>
            </div>
            <div class="tf-tags">
              ${item.city ? `<span class="tf-badge">${escapeHTML(item.city)}</span>` : ''}
              ${item.cuisine_type ? `<span class="tf-badge">${escapeHTML(item.cuisine_type)}</span>` : ''}
              ${item.price_range ? `<span class="tf-badge">${escapeHTML(item.price_range)}</span>` : ''}
            </div>
            <p class="tf-address">📍 ${escapeHTML(item.address || '地址待補')}</p>
            <p class="tf-desc">${escapeHTML(item.description || '')}</p>
          </div>
        </article>
      `).join('');
    } catch (err) {
      console.error('美食載入失敗:', err);
      grid.innerHTML = `<p class="tf-status">無法取得美食資料（請確認 Node.js 伺服器已啟動）：${err.message}</p>`;
    }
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
})();