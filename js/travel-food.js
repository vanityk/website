const API_HOST = window.location.hostname || 'localhost';
const API_BASE =
  window.location.port === '3000'
    ? '/api'
    : `http://${API_HOST}:3000/api`;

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

  let attractions = [];
  let restaurants = [];
  let attractionsFailed = false;
  let restaurantsFailed = false;

  try {
    const proxyData = await fetchViaPhpProxy();
    attractions = Array.isArray(proxyData.attractions) ? proxyData.attractions : [];
    restaurants = Array.isArray(proxyData.restaurants) ? proxyData.restaurants : [];
    attractionsFailed = Boolean(proxyData.attractions_error);
    restaurantsFailed = Boolean(proxyData.restaurants_error);
  } catch (proxyErr) {
    console.warn('改用直接連線後端 API：', proxyErr.message);
    const [attractionsResult, restaurantsResult] = await Promise.allSettled([
      fetchList('attractions'),
      fetchList('restaurants'),
    ]);

    attractionsFailed = attractionsResult.status === 'rejected';
    restaurantsFailed = restaurantsResult.status === 'rejected';
    attractions = attractionsFailed ? [] : attractionsResult.value;
    restaurants = restaurantsFailed ? [] : restaurantsResult.value;

    if (attractionsFailed) {
      console.error('載入景點失敗：', attractionsResult.reason);
    }
    if (restaurantsFailed) {
      console.error('載入美食失敗：', restaurantsResult.reason);
    }
  }

  const attractionsStatus = attractionsFailed
    ? '景點資料載入失敗（請確認後端伺服器已啟動）'
    : attractions.length
      ? ''
      : '目前無景點資料';

  const restaurantsStatus = restaurantsFailed
    ? '美食資料載入失敗（請確認後端伺服器已啟動）'
    : restaurants.length
      ? ''
      : '目前無美食資料';

  mount.innerHTML = `
    <section id="spot2">
      ${renderSection('精選景點', attractions, false, attractionsStatus)}
      ${renderSection('在地美食', restaurants, true, restaurantsStatus)}
    </section>
  `;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initTravelFoodApp);
} else {
  initTravelFoodApp();
}