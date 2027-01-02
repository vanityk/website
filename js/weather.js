// js/weather.js
(function () {
  const API_ENDPOINT = 'api/weather.php';

  const HERO_ICONS = {
    sun: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M4.5 12H2M22 12h-2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/></svg>`,
    cloud: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.5 19H7a4 4 0 0 1-.8-7.9A5.5 5.5 0 0 1 17 9.5a3.5 3.5 0 0 1 .5 9.5z"/></svg>`,
    rain: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 15.5H7a3.8 3.8 0 0 1-.6-7.5A5.2 5.2 0 0 1 16.5 6.8a3.2 3.2 0 0 1 .5 8.7z"/><path d="M8.5 19l-1 2M12.5 19l-1 2M16.5 19l-1 2"/></svg>`
  };

  function pickHeroWeatherIcon(desc) {
    const d = String(desc || '');
    if (/雨|雷/.test(d)) return HERO_ICONS.rain;
    if (/晴/.test(d) && !/陰/.test(d)) return HERO_ICONS.sun;
    return HERO_ICONS.cloud;
  }

  function updateHeroWeatherPill(forecastList) {
    const pillText = document.getElementById('hero-weather-text');
    const pillIcon = document.getElementById('hero-weather-icon');
    if (!pillText) return;

    const today = Array.isArray(forecastList) && forecastList.length ? forecastList[0] : null;
    if (!today) {
      pillText.textContent = '六腳即時 · 查看天氣';
      return;
    }

    const minT = Number(today.min_t);
    const maxT = Number(today.max_t);
    let tempStr = '';
    if (!isNaN(minT) && !isNaN(maxT)) {
      tempStr = `${Math.round((minT + maxT) / 2)}°C`;
    } else if (today.max_t) {
      tempStr = `${today.max_t}°C`;
    }
    const desc = (today.desc || '多雲').trim();
    pillText.textContent = `六腳即時 · ${tempStr ? tempStr + ' ' : ''}${desc}`;
    if (pillIcon) pillIcon.innerHTML = pickHeroWeatherIcon(desc);
  }

  function initWeatherWidget() {
    const mountPoint = document.getElementById('weather-app');
    const heroPill = document.getElementById('hero-weather-pill');
    if (!mountPoint && !heroPill) return;

    let rowContainer = null;
    if (mountPoint) {
      mountPoint.innerHTML = `
        <div class="weather-card-container">
          <div class="weather-header">
            <h3 class="weather-title">六腳鄉未來一週天氣預報</h3>
            <span class="weather-hint">點選卡片橫向展開詳細預報</span>
          </div>
          <div class="weather-cards-row" id="weather-cards-row">
            <div style="padding: 20px; width: 100%; text-align: center; opacity: 0.75;">氣象資料讀取中...</div>
          </div>
        </div>
      `;
      rowContainer = document.getElementById('weather-cards-row');
    }

    fetch(API_ENDPOINT)
      .then(res => {
        if (!res.ok) throw new Error('API 請求失敗');
        return res.json();
      })
      .then(data => {
        if (data.status === 'success' && Array.isArray(data.forecast) && data.forecast.length > 0) {
          updateHeroWeatherPill(data.forecast);
          if (rowContainer) renderHorizontalCards(rowContainer, data.forecast);
        } else {
          updateHeroWeatherPill([]);
          if (rowContainer) rowContainer.innerHTML = `<div style="padding: 20px; width: 100%; text-align: center;">暫無氣象預報資料</div>`;
        }
      })
      .catch(err => {
        console.error('Weather load error:', err);
        updateHeroWeatherPill([]);
        if (rowContainer) rowContainer.innerHTML = `<div class="weather-error-msg" style="padding: 20px; width: 100%; text-align: center; color: #E8C088;">目前暫時無法取得氣象資料，請稍後再試或檢查網路連線。</div>`;
      });
  }

  const ICONS = {
    drop: `<svg class="weather-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8c-3.8 5-6.5 8.5-6.5 12a6.5 6.5 0 0 0 13 0c0-3.5-2.7-7-6.5-12z"/></svg>`,
    sun: `<svg class="weather-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M4.5 12H2M22 12h-2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/></svg>`,
    comfort: `<svg class="weather-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.2 4.2 0 0 0 7 0M9.5 10h.01M14.5 10h.01"/></svg>`,
    wind: `<svg class="weather-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h11a2.5 2.5 0 1 0-2.5-2.5M3 12h15a2.5 2.5 0 1 1-2.5 2.5M3 16h8a2 2 0 1 1-2 2"/></svg>`
  };

  function formatRain(raw) {
    if (raw === null || raw === undefined) return null;
    const cleaned = String(raw).trim();
    if (!cleaned || cleaned === '-' || cleaned === '--' || cleaned === '-%' || cleaned === '--%') {
      return null;
    }
    const numOnly = cleaned.replace(/%$/, '').trim();
    if (numOnly === '' || isNaN(Number(numOnly))) {
      return null;
    }
    return `${numOnly}%`;
  }

  function formatUvi(raw) {
    if (raw === null || raw === undefined) return '暫無資料';
    const cleaned = String(raw).trim();
    if (!cleaned || cleaned === '-' || cleaned === '--' || cleaned === '一般') {
      return '暫無資料';
    }
    const num = Number(cleaned);
    if (!isNaN(num) && cleaned !== '') {
      let level = '低量級';
      if (num >= 11) level = '危險級';
      else if (num >= 8) level = '過量級';
      else if (num >= 6) level = '高量級';
      else if (num >= 3) level = '中量級';
      return `${num}（${level}）`;
    }
    if (cleaned === '普通') return '中量級';
    return cleaned;
  }

  function renderHorizontalCards(container, list) {
    container.innerHTML = '';

    list.forEach((day, index) => {
      const card = document.createElement('div');
      card.className = 'weather-day-card';
      card.id = `day-card-${index}`;
      const displayDate = (day.date || '--').replace('-', '/');
      const rainText = formatRain(day.rain);
      const uviText = formatUvi(day.uvi);
      const summaryRainHTML = rainText
        ? `<span class="rain-tag weather-meta-line">${ICONS.drop}${rainText}</span>`
        : '';
      const detailRainHTML = rainText
        ? `<span class="detail-item-val rain-tag weather-meta-line">${ICONS.drop}${rainText}</span>`
        : `<span class="detail-item-val weather-muted">暫無資料</span>`;

      card.innerHTML = `
        <!-- 左側：簡易垂直概況 -->
        <div class="card-summary">
          <span class="card-date">${displayDate}</span>
          <span class="card-desc">${day.desc || '多雲'}</span>
          <span class="card-temp">${day.min_t}° ~ ${day.max_t}°</span>
          ${summaryRainHTML}
        </div>

        <!-- 右側：橫向展開詳細視圖 -->
        <div class="card-details">
          <div class="detail-items-grid">
            <div class="detail-item-col">
              <span class="detail-item-label">紫外線</span>
              <span class="detail-item-val weather-meta-line">${ICONS.sun}${uviText}</span>
            </div>
            <div class="detail-item-col">
              <span class="detail-item-label">舒適度</span>
              <span class="detail-item-val weather-meta-line">${ICONS.comfort}${day.comfort || '舒適'}</span>
            </div>
            <div class="detail-item-col">
              <span class="detail-item-label">風速</span>
              <span class="detail-item-val weather-meta-line">${ICONS.wind}${day.wind || '微風'}</span>
            </div>
            <div class="detail-item-col">
              <span class="detail-item-label">降雨率</span>
              ${detailRainHTML}
            </div>
          </div>
          <p class="detail-narrative">${day.full_desc || '全日氣候穩定，外出請隨時留意早晚溫差。'}</p>
          <button type="button" class="btn-collapse-card">收起</button>
        </div>
      `;

      // 點擊卡片本體：切換展開狀態
      card.addEventListener('click', () => {
        if (!card.classList.contains('is-expanded')) {
          // 先把其他已經展開的收合回去
          document.querySelectorAll('.weather-day-card.is-expanded').forEach(c => {
            c.classList.remove('is-expanded');
          });
          card.classList.add('is-expanded');

          // 自動平滑滾動到視野中
          card.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
      });

      // 關鍵修復：收合按鈕
      const collapseBtn = card.querySelector('.btn-collapse-card');
      collapseBtn.addEventListener('click', (e) => {
        e.stopPropagation(); // 阻止事件向上冒泡到 card，避免卡片又被重新打開
        card.classList.remove('is-expanded');
      });

      container.appendChild(card);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWeatherWidget);
  } else {
    initWeatherWidget();
  }
})();