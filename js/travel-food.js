const API_URL = '/db/data.json'; // 替換為實際後端 API 或 JSON 路徑

function escapeHTML(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildCard(item, isRestaurant) {
  const name = escapeHTML(item.name);
  const rating = item.rating ? `★ ${escapeHTML(item.rating)}` : '';
  const address = escapeHTML(item.address || item.city || '');
  const desc = escapeHTML(item.description || '');

  const badges = [];
  if (item.city) badges.push(item.city);
  if (isRestaurant) {
    if (item.cuisine_type) badges.push(item.cuisine_type);
    if (item.price_range) badges.push(item.price_range);
  }

  const badgesHTML = badges
    .map(b => `<span class="tf-badge">${escapeHTML(b)}</span>`)
    .join('');

  const mapQuery = encodeURIComponent(`${item.name} ${item.address || ''}`.trim());
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;

  return `
    <article class="tf-card">
      <div>
        <div class="tf-card-header">
          <h3>${name}</h3>
          ${rating ? `<span class="tf-rating">${rating}</span>` : ''}
        </div>
        <div class="tf-tags">${badgesHTML}</div>
        <p class="tf-address">
          <a href="${mapUrl}" target="_blank" rel="noopener noreferrer" style="color: inherit; text-decoration: none;">
            📍 ${address}
          </a>
        </p>
      </div>
      <p class="tf-desc">${desc}</p>
    </article>
  `;
}

function renderSection(title, items, isRestaurant, statusText = '') {
  const cardsHTML = Array.isArray(items) && items.length > 0
    ? items.map(item => buildCard(item, isRestaurant)).join('')
    : '';

  const statusHTML = statusText
    ? `<p class="tf-status">${escapeHTML(statusText)}</p>`
    : '';

  return `
    <div class="tf-section">
      <h2 class="tf-title">${escapeHTML(title)}</h2>
      ${statusHTML}
      <div class="tf-grid">${cardsHTML}</div>
    </div>
  `;
}

async function initTravelFoodApp() {
  const mount = document.getElementById('travel-food-app');
  if (!mount) return;

  // 初始載入狀態
  mount.innerHTML = `
    <section id="spot2">
      ${renderSection('精選景點', [], false, '資料載入中...')}
      ${renderSection('在地美食', [], true, '資料載入中...')}
    </section>
  `;

  try {
    const res = await fetch(API_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    const attractions = data.attractions || [];
    const restaurants = data.restaurants || [];

    mount.innerHTML = `
      <section id="spot2">
        ${renderSection('精選景點', attractions, false, attractions.length ? '' : '目前無景點資料')}
        ${renderSection('在地美食', restaurants, true, restaurants.length ? '' : '目前無美食資料')}
      </section>
    `;
  } catch (err) {
    console.error('載入景點與美食失敗：', err);
    mount.innerHTML = `
      <section id="spot2">
        ${renderSection('精選景點', [], false, '景點資料載入失敗')}
        ${renderSection('在地美食', [], true, '美食資料載入失敗')}
      </section>
    `;
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initTravelFoodApp);
} else {
  initTravelFoodApp();
}