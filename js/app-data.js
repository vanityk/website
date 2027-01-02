// js/app-data.js
// 補充自駕停車資訊、團隊實訪評價、營業時間、電話、Google Maps 用餐心得與輪盤距離資訊
window.LIUJIAO_DATA = (function () {
  const ENRICH_MAP = {
    '蒜頭糖廠－蔗埕文化園區': {
      category: '歷史文化',
      price_info: '園區免費入園，五分車／體驗設施另計',
      visited: true,
      image: 'pic_assest/六腳鄉/spots/attraction-suantou-sugar.jpg',
      map_pos: { x: 176, y: 152 },
      hours: '每日 08:00 - 17:00',
      phone: '05-380-0735',
      parking_name: '蒜頭糖廠蔗埕文化園區大型免費停車場',
      parking_tip: '園區入口旁即有超大汽機車停車場，開車或騎車都非常方便，步行 1 分鐘進園區。',
      parking_lat: '', // 填入停車位緯度，例如：23.480123
      parking_lng: '', // 填入停車位經度，例如：120.296456
      parking_query: '蒜頭糖廠蔗埕文化園區 停車場 嘉義縣六腳鄉',
      team_review: '木造車站跟舊宿舍很好拍，有空可以搭五分車繞一圈，離開前記得順手買支紅豆酵母冰。',
      signature: '五分車鐵道體驗、百年木造車站、紅豆酵母冰',
      google_quotes: [
        '「停車位非常充足且免費，園區保留濃厚的日式懷舊氛圍，很適合週末慢步拍照。」',
        '「五分車導覽人員幽默風趣，整個園區規劃完善，帶朋友自駕來玩很放鬆。」'
      ]
    },
    '用九柑仔店': {
      category: '影劇地標',
      price_info: '免費參觀',
      visited: true,
      image: 'pic_assest/六腳鄉/spots/attraction-yongjiu-grocery.jpg',
      map_pos: { x: 132, y: 266 },
      hours: '每日 09:00 - 17:30（週一視店家公告）',
      phone: '05-380-3672',
      parking_name: '廟前廣場可停，不要停對面人家家門前',
      parking_tip: '柑仔店巷口較窄，建議汽機車停在慶和宮廟前廣場（免費），步行約 2 分鐘即可抵達。',
      parking_lat: '',
      parking_lng: '',
      parking_query: '嘉義縣六腳鄉潭墘村慶和宮 停車場',
      team_review: '劇裡的柑仔店現場看真的很有懷舊感，裡面能買古早味零食和汽水，旁邊紅磚巷也順便拍個照。',
      signature: '古早味抽抽樂零食、懷舊柑仔店布景、老街紅磚巷',
      google_quotes: [
        '「雖然是小村落，但充滿人情味！停在附近廟口再走進來最剛好，拍照超有感覺。」',
        '「老闆很親切，復古零食種類超多，很適合跟朋友一起來重溫童年回憶。」'
      ]
    },
    '蒜頭生態公園': {
      category: '自然休憩',
      price_info: '免費開放',
      visited: true,
      image: 'pic_assest/六腳鄉/spots/attraction-suantou-eco-park.jpg',
      map_pos: { x: 112, y: 184 },
      hours: '24 小時開放',
      phone: '05-380-1121（六腳鄉公所）',
      parking_name: '路邊隨便停，不要太誇張就好',
      parking_tip: '公園外圍道路寬敞好停，汽機車可直接臨停於園區外圍白線區域，零距離入場。',
      parking_lat: '',
      parking_lng: '',
      parking_query: '蒜頭生態公園 嘉義縣六腳鄉',
      team_review: '下午過來風蠻涼的，步道平緩乾淨，吃完老街小吃過來散個步消化一下剛好。',
      signature: '黃昏散步步道、大片草地野餐、寵物友善空間',
      google_quotes: [
        '「環境清幽整潔，人潮不多，下午四點過來吹風散步非常愜意。」',
        '「附近很好停車，離蒜頭糖廠很近，順遊安排剛剛好。」'
      ]
    },
    '朴子溪黃花風鈴木步道': {
      category: '季節秘境',
      price_info: '免費參觀',
      visited: true,
      image: 'pic_assest/六腳鄉/spots/attraction-suantou-park.jpg',
      map_pos: { x: 86, y: 74 },
      hours: '24 小時開放（建議 3 月花季造訪）',
      phone: '05-380-1121（六腳鄉公所）',
      parking_name: '整條路都可以停',
      parking_tip: '堤防防汛道路外圍設有多處避車彎可停放汽機車，建議停在入口處再步行賞花避免會車。',
      parking_lat: '',
      parking_lng: '',
      parking_query: '朴子溪黃花風鈴木道 嘉義縣六腳鄉',
      team_review: '三月花開的時候整排黃色很亮眼，沿著堤防騎車吹風很舒服，平日早上人少比較好拍。',
      signature: '春季黃金風鈴木隧道、苦楝花大道、自行車騎行',
      google_quotes: [
        '「盛開時一整排金黃色非常壯觀，沿著堤防散步拍照可以待上一個小時。」',
        '「建議早點到比較好停車，附近接蒜頭糖廠或蒜頭老街吃飯很順路。」'
      ]
    },
    '木精靈傳統豆花/粉圓': {
      visited: true,
      image: 'pic_assest/六腳鄉/spots/food-mujingling-tofu.jpg',
      map_pos: { x: 296, y: 162 },
      hours: '週二至週日 10:30 - 18:30（週一公休）',
      phone: '05-380-2218',
      parking_name: '蒜頭南宮路路側與蒜頭國小周邊停車位',
      parking_tip: '店門口可停放數台機車；開車族建議停在鄰近蒜頭國小周邊路邊白線，步行約 2 分鐘。',
      parking_lat: '',
      parking_lng: '',
      parking_query: '嘉義縣六腳鄉蒜頭村南宮路32號 停車',
      team_review: '豆花蠻綿密，粉圓 Q 又不會太甜，糖水也順口。逛完糖廠過來吃一碗剛好解熱。',
      signature: '綜合粉圓豆花、黑糖珍珠豆花、古早味花生豆花',
      google_quotes: [
        '「豆花非常細緻滑嫩，粉圓煮得恰到好處，價格親民是來六腳必吃的甜品店！」',
        '「內用空間乾淨舒適，老闆親切，加六腳在地花生香氣十足。」'
      ],
      distances: {
        '蒜頭糖廠－蔗埕文化園區': '車程約 4 分鐘',
        '用九柑仔店': '車程約 8 分鐘',
        '蒜頭生態公園': '車程約 3 分鐘',
        '朴子溪黃花風鈴木步道': '車程約 7 分鐘'
      }
    },
    '春葵 書 咖啡': {
      visited: true,
      image: 'pic_assest/六腳鄉/spots/food-chunkui-cafe.jpg',
      map_pos: { x: 338, y: 214 },
      hours: '週三至週日 10:00 - 18:00（週一、二公休）',
      phone: '05-380-1567',
      parking_name: '春葵書咖啡斜對面空地與南宮路白線區',
      parking_tip: '老屋旁與南宮路寬敞路段均可輕鬆停放汽機車，對自駕大學生非常友善。',
      parking_lat: '',
      parking_lng: '',
      parking_query: '春葵 書 咖啡 嘉義縣六腳鄉',
      team_review: '舊米廠改建的咖啡廳，挑高空間和採光都不錯，咖啡跟甜點蠻穩的，很適合坐一下午。',
      signature: '手沖單品咖啡、老屋特調拿鐵、當日限定手作巴斯克',
      google_quotes: [
        '「舊米廠老屋再生太有味道了！咖啡好喝、書香氛圍迷人，完全不輸市區名店。」',
        '「4.9 顆星實至名歸，環境安靜舒服，停車也方便，是六腳最有質感的咖啡廳。」'
      ],
      distances: {
        '蒜頭糖廠－蔗埕文化園區': '車程約 5 分鐘',
        '用九柑仔店': '車程約 7 分鐘',
        '蒜頭生態公園': '車程約 4 分鐘',
        '朴子溪黃花風鈴木步道': '車程約 6 分鐘'
      }
    },
    '新寶珍蒜頭餅': {
      visited: false,
      image: 'pic_assest/六腳鄉/spots/food-xinbaozhen-cake.jpg',
      map_pos: { x: 274, y: 232 },
      hours: '每日 08:30 - 19:30',
      phone: '05-380-2215',
      parking_name: '蒜頭老街（中正路）與蒜頭配天宮周邊停車區',
      parking_tip: '機車可直接停店門口；開車建議停靠蒜頭老街外圍或廟宇空地，步行 2 分鐘買伴手禮。',
      parking_lat: '',
      parking_lng: '',
      parking_query: '新寶珍蒜頭餅 嘉義縣六腳鄉',
      team_review: '來蒜頭村常順手買的伴手禮，皮酥、蒜香夠味但不嗆，鹹甜剛剛好，分給室友很快就被拿完。',
      signature: '招牌古早味蒜頭餅、傳統黑糖糕、手工花生酥',
      google_quotes: [
        '「蒜頭餅香氣濃郁卻不會嗆口，剛出爐溫熱吃外酥內軟，價格超實在！」',
        '「在地老店品質穩定，是來蒜頭糖廠附近順路必帶的伴手禮。」'
      ],
      distances: {
        '蒜頭糖廠－蔗埕文化園區': '車程約 4 分鐘',
        '用九柑仔店': '車程約 8 分鐘',
        '蒜頭生態公園': '車程約 3 分鐘',
        '朴子溪黃花風鈴木步道': '車程約 7 分鐘'
      }
    },
    '蒜頭糖廠台糖冰品部': {
      visited: true,
      image: 'pic_assest/六腳鄉/spots/food-suantou-ice.jpg',
      map_pos: { x: 212, y: 202 },
      hours: '每日 09:00 - 17:30',
      phone: '05-380-0735',
      parking_name: '蒜頭糖廠園區內免費大型停車場',
      parking_tip: '就在糖廠停車場旁，停好車走路 1 分鐘直接買冰吹冷氣，超適合當自駕中繼站。',
      parking_lat: '',
      parking_lng: '',
      parking_query: '蒜頭糖廠冰品部 嘉義縣六腳鄉',
      team_review: '就在糖廠停車場旁邊，價格便宜又消暑，夏天騎車過來停完車就可以先買一支。',
      signature: '紅豆酵母冰淇淋、花生脆餅冰棒、鮮奶冰淇淋',
      google_quotes: [
        '「銅板價就能吃到超濃郁的台糖冰品，紅豆份量給得很大方！」',
        '「停車免費又方便，逛完蔗埕文化園區一定要來一支。」'
      ],
      distances: {
        '蒜頭糖廠－蔗埕文化園區': '步行 1 分鐘',
        '用九柑仔店': '車程約 9 分鐘',
        '蒜頭生態公園': '車程約 3 分鐘',
        '朴子溪黃花風鈴木步道': '車程約 6 分鐘'
      }
    },
    '蒜頭市場古早味麵攤': {
      visited: false,
      image: 'pic_assest/六腳鄉/spots/food-market-noodle.jpg',
      map_pos: { x: 256, y: 112 },
      hours: '每日 06:30 - 13:30（賣完為止）',
      phone: '依現場公告',
      parking_name: '蒜頭市場周邊路邊白線與公有停車空間',
      parking_tip: '市場巷弄清晨人車較多，建議停在市場外圍道路旁再步行 2 分鐘進入用餐。',
      parking_lat: '',
      parking_lng: '',
      parking_query: '嘉義縣六腳鄉蒜頭市場',
      team_review: '在地人常吃的早午餐，乾意麵油蔥很香，配一碗豬血湯跟小菜，一百塊內就能吃很飽。',
      signature: '古早味油蔥乾意麵、現切滷味拼盤、綜合豬血湯',
      google_quotes: [
        '「銅板價格大碗滿意，油蔥香氣讓人回味無窮，來六腳玩必吃在地早餐！」',
        '「份量很足、味道道地，適合大學生出發跑景點前先來墊肚子。」'
      ],
      distances: {
        '蒜頭糖廠－蔗埕文化園區': '車程約 5 分鐘',
        '用九柑仔店': '車程約 8 分鐘',
        '蒜頭生態公園': '車程約 4 分鐘',
        '朴子溪黃花風鈴木步道': '車程約 7 分鐘'
      }
    }
  };

  // 與 PDF 規劃書一致的補充精選清單（若資料庫尚無該筆資料時自動補齊）
  const CURATED_ATTRACTIONS = [
    {
      id: 4,
      name: '蒜頭糖廠－蔗埕文化園區',
      city: '嘉義縣六腳鄉',
      address: '蒜頭糖廠-蔗埕文化園區',
      description: '坐落在1906年糖廠遺址上的文化園區，設有歷史博物館與庭園，可搭乘五分車、參觀糖業文物館，並販售冰淇淋。園區免費入園，五分車／體驗設施另計。',
      rating: '4.0'
    },
    {
      id: 5,
      name: '用九柑仔店',
      city: '嘉義縣六腳鄉',
      address: '61546嘉義縣六腳鄉潭墘村90號',
      description: '《用九柑仔店》為阮光民的漫畫，以家鄉阿公開的柑仔店為原型，改編影集的拍攝場景位於嘉義縣六腳鄉。',
      rating: '4.4'
    },
    {
      id: 6,
      name: '蒜頭生態公園',
      city: '嘉義縣六腳鄉',
      address: '蒜頭生態公園 615嘉義縣六腳鄉',
      description: '位於嘉義縣六腳鄉的寬闊生態公園，24小時開放且狗狗友善，適合午後自駕順遊散步。',
      rating: '4.0'
    },
    {
      id: 101,
      name: '朴子溪黃花風鈴木步道',
      city: '嘉義縣六腳鄉',
      address: '嘉義縣六腳鄉朴子溪防汛道路',
      description: '季節限定黃金花海與苦楝花隧道，平坦開闊適合拍照打卡與自行車騎行。',
      rating: '4.6'
    }
  ];

  const CURATED_RESTAURANTS = [
    {
      id: 4,
      name: '木精靈傳統豆花/粉圓',
      city: '嘉義縣六腳鄉',
      address: '嘉義縣六腳鄉蒜頭村南宮路32號',
      cuisine_type: '豆花/甜品',
      price_range: '$1-200',
      description: '在地人氣甜品店，主打綿密傳統豆花與手作粉圓。提供內用與外帶，不提供外送。',
      rating: '4.4'
    },
    {
      id: 5,
      name: '春葵 書 咖啡',
      city: '嘉義縣六腳鄉',
      address: '嘉義縣六腳鄉蒜頭村南宮路428號（原140號）',
      cuisine_type: '藝廊咖啡廳',
      price_range: '$1-200',
      description: '由舊米廠老屋再生的藝廊咖啡廳，保留歷史木構與紅磚牆，結合閱讀、選物與精品咖啡。',
      rating: '4.9'
    },
    {
      id: 201,
      name: '新寶珍蒜頭餅',
      city: '嘉義縣六腳鄉',
      address: '嘉義縣六腳鄉蒜頭村中正路75號',
      cuisine_type: '老店糕餅/伴手禮',
      price_range: '$80-200',
      description: '蒜頭老街百年傳統手藝餅舖，招牌蒜頭餅與黑糖糕深受在地人與遊客喜愛。',
      rating: '4.5'
    },
    {
      id: 202,
      name: '蒜頭糖廠台糖冰品部',
      city: '嘉義縣六腳鄉',
      address: '嘉義縣六腳鄉工廠村1號（蔗埕文化園區內）',
      cuisine_type: '冰品/點心',
      price_range: '$20-100',
      description: '糖廠直營經典冰品部，販售紅豆酵母冰、花生冰棒等多款銅板價消暑冰品。',
      rating: '4.3'
    },
    {
      id: 203,
      name: '蒜頭市場古早味麵攤',
      city: '嘉義縣六腳鄉',
      address: '嘉義縣六腳鄉蒜頭村市場巷內',
      cuisine_type: '在地小吃',
      price_range: '$50-150',
      description: '隱身於蒜頭早市的平價傳統麵店，招牌油蔥乾意麵與湯品是自駕出發前的飽足首選。',
      rating: '4.5'
    }
  ];

  function normalizeName(name) {
    return String(name || '').trim().replace(/木精霊/g, '木精靈');
  }

  function normalizeDescription(name, desc) {
    let text = String(desc || '');
    if (name === '蒜頭糖廠－蔗埕文化園區') {
      text = text.replace(/門票約\s*350\s*元（依Google地圖顯示，實際以官方公告為準）。?/g, '園區免費入園，五分車／體驗設施另計。');
    }
    return text;
  }

  function cleanAddressForMap(addr) {
    return String(addr || '')
      .replace(/（[^）]*）/g, '')
      .replace(/\([^)]*\)/g, '')
      .trim();
  }

  function hasCoords(lat, lng) {
    return (
      lat !== undefined && lat !== null && String(lat).trim() !== '' &&
      lng !== undefined && lng !== null && String(lng).trim() !== ''
    );
  }

  const OVERRIDES_KEY = 'liujiao_admin_overrides_v1';

  function loadOverrides() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(OVERRIDES_KEY) : null;
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveOverride(key, patch) {
    const all = loadOverrides();
    all[key] = Object.assign({}, all[key] || {}, patch);
    try {
      localStorage.setItem(OVERRIDES_KEY, JSON.stringify(all));
    } catch (_) {}
    return all;
  }

  function clearOverride(key) {
    const all = loadOverrides();
    delete all[key];
    try {
      localStorage.setItem(OVERRIDES_KEY, JSON.stringify(all));
    } catch (_) {}
    return all;
  }

  function enrichItem(item, type) {
    const cleanName = normalizeName(item.name);
    const extra = ENRICH_MAP[cleanName] || {};
    const overrides = loadOverrides();
    const uniqueKey = `${type}:${item.id || cleanName}`;
    const ov = overrides[uniqueKey] || overrides[`${type}:${cleanName}`] || {};

    const finalName = ov.name !== undefined && ov.name !== '' ? ov.name : cleanName;
    const finalCity = ov.city !== undefined ? ov.city : item.city;
    let address = ov.address !== undefined && ov.address !== '' ? ov.address : (item.address || finalCity || '嘉義縣六腳鄉');
    if (finalName === '蒜頭生態公園' && (address === '嘉義縣六腳鄉' || address === '嘉義縣六腳鄉蒜頭村')) {
      address = '嘉義縣六腳鄉蒜頭村（近蒜頭糖廠蔗埕文化園區，確切門牌待補）';
    }
    const description = ov.description !== undefined && ov.description !== ''
      ? ov.description
      : normalizeDescription(finalName, item.description);

    // 目的地：只用純地址搜尋（移除括號備註），避免 Google Maps 跳出多個模糊結果
    const pureAddress = cleanAddressForMap(address) || cleanAddressForMap(finalCity) || '嘉義縣六腳鄉';
    const destPoint = extra.map_query || pureAddress;

    // 停車點：若有填入經緯度（parking_lat / parking_lng）優先用經緯度精準定位
    const parkingLat = ov.parking_lat !== undefined ? ov.parking_lat : extra.parking_lat;
    const parkingLng = ov.parking_lng !== undefined ? ov.parking_lng : extra.parking_lng;
    const parkingPoint = hasCoords(parkingLat, parkingLng)
      ? `${String(parkingLat).trim()},${String(parkingLng).trim()}`
      : (extra.parking_query || `${pureAddress} 停車場`);

    // 單點導航連結（純地址）
    const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(destPoint)}`;
    // 兩站點路線：目前位置 → 停車位（waypoint） → 目的地（destination）
    const parkingRouteUrl = `https://www.google.com/maps/dir/?api=1&waypoints=${encodeURIComponent(parkingPoint)}&destination=${encodeURIComponent(destPoint)}&travelmode=driving`;

    const resolvedImage = (item.image && !String(item.image).toLowerCase().endsWith('.svg'))
      ? item.image
      : (extra.image || item.image || 'pic_assest/六腳鄉/spots/attraction-suantou-sugar.jpg');

    return Object.assign({}, item, {
      name: finalName,
      city: finalCity,
      address,
      description,
      cuisine_type: ov.cuisine_type !== undefined ? ov.cuisine_type : item.cuisine_type,
      price_range: ov.price_range !== undefined ? ov.price_range : item.price_range,
      rating: ov.rating !== undefined && ov.rating !== '' ? String(ov.rating) : item.rating,
      image: resolvedImage,
      map_pos: extra.map_pos || { x: 200, y: 160 },
      itemType: type, // 'attraction' | 'restaurant'
      uniqueKey,
      category: ov.cuisine_type || item.category || extra.category || item.cuisine_type || (type === 'attraction' ? '觀光景點' : '在地美食'),
      price_info: ov.price_range || item.price_info || extra.price_info || item.price_range || '依現場公告',
      hours: ov.hours !== undefined && ov.hours !== '' ? ov.hours : (item.hours || extra.hours || '依店家現場公告'),
      phone: ov.phone !== undefined && ov.phone !== '' ? ov.phone : (item.phone || extra.phone || '依 Google 地圖公告'),
      parking_name: ov.parking_name !== undefined && ov.parking_name !== '' ? ov.parking_name : (item.parking_name || extra.parking_name || `${finalName} 周邊路邊停車區`),
      parking_tip: ov.parking_tip !== undefined && ov.parking_tip !== '' ? ov.parking_tip : (item.parking_tip || extra.parking_tip || '周邊道路寬敞，汽機車可依現場標線停放。'),
      parking_lat: hasCoords(parkingLat, parkingLng) ? String(parkingLat).trim() : (item.parking_lat || ''),
      parking_lng: hasCoords(parkingLat, parkingLng) ? String(parkingLng).trim() : (item.parking_lng || ''),
      map_url: mapUrl,
      parking_map_url: parkingRouteUrl,
      team_review: ov.team_review !== undefined && ov.team_review !== '' ? ov.team_review : (item.team_review || extra.team_review || '團隊精選推薦的六腳在地好去處，適合自駕順遊停留。'),
      signature: ov.signature !== undefined && ov.signature !== '' ? ov.signature : (item.signature || extra.signature || (type === 'restaurant' ? '在地招牌特色餐點' : '深度人文體驗')),
      google_quotes: extra.google_quotes || ['「環境舒適、充滿六腳在地人情味，值得專程開車來訪。」'],
      distances: extra.distances || {},
      visited: ov.visited !== undefined
        ? Boolean(ov.visited && ov.visited !== '0' && ov.visited !== 0)
        : (item.visited !== undefined && item.visited !== null
            ? Boolean(item.visited && item.visited !== '0' && item.visited !== 0)
            : extra.visited !== false),
      hasOverride: Boolean(overrides[uniqueKey] || overrides[`${type}:${cleanName}`]),
      source: item._source || 'curated'
    });
  }

  function mergeWithCurated(dbList, curatedList, type) {
    const seen = new Set();
    const merged = [];

    (Array.isArray(dbList) ? dbList : []).forEach(item => {
      if (!item || !item.name) return;
      const cleanName = normalizeName(item.name);
      seen.add(cleanName);
      merged.push(enrichItem(Object.assign({}, item, { _source: 'db' }), type));
    });

    curatedList.forEach(item => {
      const cleanName = normalizeName(item.name);
      if (!seen.has(cleanName)) {
        merged.push(enrichItem(Object.assign({}, item, { _source: 'curated' }), type));
      }
    });

    return merged;
  }

  const ROUTES = [
    {
      id: 'lazy-route',
      label: '六腳半日慢逛懶人包',
      shortLabel: '半日慢逛懶人包',
      badge: '3～4 hr · 5 站',
      cover: 'pic_assest/六腳鄉/spots/attraction-yongjiu-grocery.jpg',
      stopsPreview: ['用九', '糖廠', '豆花', '公園', '步道'],
      summary: '預估 3～4 小時 · 5 站 · 不用動腦照著走，有拍照、有冰、有豆花，最後看夕陽',
      note: '想先吃正餐的話，去糖廠前可順路彎去「蒜頭市場古早味麵攤」。',
      stops: [
        { name: '用九柑仔店', tip: '先拍懷舊雜貨店、買點古早味零食，車停旁邊廟口。', transit: '開車約 8 分鐘' },
        { name: '蒜頭糖廠－蔗埕文化園區', tip: '免費停車、逛老宿舍與五分車，順便吃一支台糖冰。', transit: '開車約 4 分鐘' },
        { name: '木精靈傳統豆花/粉圓', tip: '逛累了來吃碗豆花休息（注意營業時間 08:00–18:00，週一公休）。', transit: '開車約 3 分鐘' },
        { name: '蒜頭生態公園', tip: '傍晚涼快來草地散步放空。', transit: '開車約 6 分鐘' },
        { name: '朴子溪黃花風鈴木步道', tip: '壓軸散步吹風（3 月花季最美，非花季當兜風看夕陽）。', transit: '' }
      ]
    },
    {
      id: 'food-route',
      label: '路線一：半日老街吃貨線',
      shortLabel: '半日老街吃貨線',
      badge: '3～4 hr · 6 站',
      cover: 'pic_assest/六腳鄉/spots/food-mujingling-tofu.jpg',
      stopsPreview: ['麵攤', '糖廠', '冰品', '豆花', '咖啡', '餅舖'],
      summary: '預估 3～4 小時 · 6 站 · 適合想邊逛邊吃、不想跑太遠的人',
      stops: [
        { name: '蒜頭市場古早味麵攤', transit: '開車約 5 分鐘' },
        { name: '蒜頭糖廠－蔗埕文化園區', transit: '步行 1 分鐘' },
        { name: '蒜頭糖廠台糖冰品部', transit: '開車約 4 分鐘' },
        { name: '木精靈傳統豆花/粉圓', transit: '騎車或步行約 2 分鐘' },
        { name: '春葵 書 咖啡', transit: '開車約 3 分鐘' },
        { name: '新寶珍蒜頭餅', transit: '' }
      ]
    },
    {
      id: 'photo-route',
      label: '路線二：糖廠與拍照兜風線',
      shortLabel: '糖廠與拍照兜風線',
      badge: '2.5～3 hr · 4 站',
      cover: 'pic_assest/六腳鄉/spots/attraction-suantou-park.jpg',
      stopsPreview: ['糖廠', '用九', '步道', '公園'],
      summary: '預估 2.5～3 小時 · 4 站 · 適合週末騎車兜風、愛拍照的人',
      stops: [
        { name: '蒜頭糖廠－蔗埕文化園區', transit: '開車約 8 分鐘' },
        { name: '用九柑仔店', transit: '開車約 7 分鐘' },
        { name: '朴子溪黃花風鈴木步道', transit: '開車約 6 分鐘' },
        { name: '蒜頭生態公園', transit: '' }
      ]
    }
  ];

  return {
    CURATED_ATTRACTIONS,
    CURATED_RESTAURANTS,
    ROUTES,
    OVERRIDES_KEY,
    loadOverrides,
    saveOverride,
    clearOverride,
    enrichItem,
    mergeWithCurated
  };
})();
