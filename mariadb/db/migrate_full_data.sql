-- =============================================================
-- 六腳：時光慢行 — MariaDB 欄位擴充與完整 9 筆資料同步腳本
-- 可安全重複執行：不會清空或刪除任何既有資料！
-- 執行方式（在 Linux 主機終端機）：
--   mariadb -u root -p < /var/www/html/website/mariadb/db/migrate_full_data.sql
-- =============================================================
SET NAMES utf8mb4;
USE travel_food;

-- 1. 安全擴充 attractions 欄位（已存在則自動略過）
ALTER TABLE attractions
  ADD COLUMN IF NOT EXISTS category     VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS price_info   VARCHAR(150) NULL,
  ADD COLUMN IF NOT EXISTS hours        VARCHAR(150) NULL,
  ADD COLUMN IF NOT EXISTS phone        VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS parking_name VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS parking_tip  TEXT NULL,
  ADD COLUMN IF NOT EXISTS parking_lat  VARCHAR(40) NULL,
  ADD COLUMN IF NOT EXISTS parking_lng  VARCHAR(40) NULL,
  ADD COLUMN IF NOT EXISTS team_review  TEXT NULL,
  ADD COLUMN IF NOT EXISTS signature    VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS image        VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS visited      TINYINT(1) NOT NULL DEFAULT 1;

-- 2. 安全擴充 restaurants 欄位（已存在則自動略過）
ALTER TABLE restaurants
  ADD COLUMN IF NOT EXISTS hours        VARCHAR(150) NULL,
  ADD COLUMN IF NOT EXISTS phone        VARCHAR(100) NULL,
  ADD COLUMN IF NOT EXISTS parking_name VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS parking_tip  TEXT NULL,
  ADD COLUMN IF NOT EXISTS parking_lat  VARCHAR(40) NULL,
  ADD COLUMN IF NOT EXISTS parking_lng  VARCHAR(40) NULL,
  ADD COLUMN IF NOT EXISTS team_review  TEXT NULL,
  ADD COLUMN IF NOT EXISTS signature    VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS image        VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS visited      TINYINT(1) NOT NULL DEFAULT 1;

-- 3. 修正日文漢字（若資料庫內仍是舊名稱）
UPDATE restaurants
SET name = '木精靈傳統豆花/粉圓'
WHERE name = '木精霊傳統豆花/粉圓';

-- 4. 補齊原本僅存在於前端 JS 的 4 筆景點／美食（已存在則略過）
INSERT INTO attractions (name)
SELECT '朴子溪黃花風鈴木步道' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM attractions WHERE name = '朴子溪黃花風鈴木步道');

INSERT INTO restaurants (name)
SELECT '新寶珍蒜頭餅' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM restaurants WHERE name = '新寶珍蒜頭餅');

INSERT INTO restaurants (name)
SELECT '蒜頭糖廠台糖冰品部' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM restaurants WHERE name = '蒜頭糖廠台糖冰品部');

INSERT INTO restaurants (name)
SELECT '蒜頭市場古早味麵攤' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM restaurants WHERE name = '蒜頭市場古早味麵攤');

-- 5. 補齊 4 筆景點完整資料（含停車、短評、營業時間、圖片）
UPDATE attractions SET
  city = '嘉義縣六腳鄉',
  address = '嘉義縣六腳鄉工廠村1號',
  description = '坐落在1906年糖廠遺址上的文化園區，設有歷史博物館與庭園，可搭乘五分車、參觀糖業文物館，並販售冰淇淋。園區免費入園，五分車／體驗設施另計。',
  rating = 4.0,
  category = '歷史文化',
  price_info = '園區免費入園，五分車／體驗設施另計',
  hours = '每日 08:00 - 17:00',
  phone = '05-380-0735',
  parking_name = '蒜頭糖廠蔗埕文化園區大型免費停車場',
  parking_tip = '園區入口旁即有超大汽機車停車場，開車或騎車都非常方便，步行 1 分鐘進園區。',
  team_review = '木造車站跟舊宿舍很好拍，有空可以搭五分車繞一圈，離開前記得順手買支紅豆酵母冰。',
  signature = '五分車鐵道體驗、百年木造車站、紅豆酵母冰',
  image = 'pic_assest/六腳鄉/spots/attraction-suantou-sugar.jpg'
WHERE name = '蒜頭糖廠－蔗埕文化園區';

UPDATE attractions SET
  city = '嘉義縣六腳鄉',
  address = '嘉義縣六腳鄉潭墘村90號',
  description = '《用九柑仔店》為阮光民的漫畫，以家鄉阿公開的柑仔店為原型，改編影集的拍攝場景位於嘉義縣六腳鄉。',
  rating = 4.4,
  category = '影劇地標',
  price_info = '免費參觀',
  hours = '每日 09:00 - 17:30（週一視店家公告）',
  phone = '05-380-3672',
  parking_name = '潭墘村慶和宮前廣場免費停車區',
  parking_tip = '柑仔店巷口較窄，建議汽機車停在慶和宮廟前廣場（免費），步行約 2 分鐘即可抵達。',
  team_review = '劇裡的柑仔店現場看真的很有懷舊感，裡面能買古早味零食和汽水，旁邊紅磚巷也順便拍個照。',
  signature = '古早味抽抽樂零食、懷舊柑仔店布景、老街紅磚巷',
  image = 'pic_assest/六腳鄉/spots/attraction-yongjiu-grocery.jpg'
WHERE name = '用九柑仔店';

UPDATE attractions SET
  city = '嘉義縣六腳鄉',
  address = '嘉義縣六腳鄉蒜頭村（近蒜頭糖廠蔗埕文化園區，確切門牌待補）',
  description = '位於嘉義縣六腳鄉的寬闊生態公園，24小時開放且狗狗友善，適合午後自駕順遊散步。',
  rating = 4.0,
  category = '自然休憩',
  price_info = '免費開放',
  hours = '24 小時開放',
  phone = '05-380-1121（六腳鄉公所）',
  parking_name = '蒜頭生態公園周邊路邊停車區',
  parking_tip = '公園外圍道路寬敞好停，汽機車可直接臨停於園區外圍白線區域，零距離入場。',
  team_review = '下午過來風蠻涼的，步道平緩乾淨，吃完老街小吃過來散個步消化一下剛好。',
  signature = '黃昏散步步道、大片草地野餐、寵物友善空間',
  image = 'pic_assest/六腳鄉/spots/attraction-suantou-eco-park.jpg'
WHERE name = '蒜頭生態公園';

UPDATE attractions SET
  city = '嘉義縣六腳鄉',
  address = '嘉義縣六腳鄉朴子溪防汛道路',
  description = '季節限定黃金花海與苦楝花隧道，平坦開闊適合拍照打卡與自行車騎行。',
  rating = 4.6,
  category = '季節秘境',
  price_info = '免費參觀',
  hours = '24 小時開放（建議 3 月花季造訪）',
  phone = '05-380-1121（六腳鄉公所）',
  parking_name = '朴子溪防汛道路入口停靠區',
  parking_tip = '堤防防汛道路外圍設有多處避車彎可停放汽機車，建議停在入口處再步行賞花避免會車。',
  team_review = '三月花開的時候整排黃色很亮眼，沿著堤防騎車吹風很舒服，平日早上人少比較好拍。',
  signature = '春季黃金風鈴木隧道、苦楝花大道、自行車騎行',
  image = 'pic_assest/六腳鄉/spots/attraction-suantou-park.jpg'
WHERE name = '朴子溪黃花風鈴木步道';

-- 6. 補齊 5 筆美食完整資料（含停車、短評、營業時間、圖片）
UPDATE restaurants SET
  city = '嘉義縣六腳鄉',
  address = '嘉義縣六腳鄉蒜頭村南宮路32號',
  cuisine_type = '豆花/甜品',
  price_range = '$1-200',
  description = '在地人氣甜品店，主打綿密傳統豆花與手作粉圓。提供內用與外帶，不提供外送。',
  rating = 4.4,
  hours = '週二至週日 10:30 - 18:30（週一公休）',
  phone = '05-380-2218',
  parking_name = '蒜頭南宮路路側與蒜頭國小周邊停車位',
  parking_tip = '店門口可停放數台機車；開車族建議停在鄰近蒜頭國小周邊路邊白線，步行約 2 分鐘。',
  team_review = '豆花蠻綿密，粉圓 Q 又不會太甜，糖水也順口。逛完糖廠過來吃一碗剛好解熱。',
  signature = '綜合粉圓豆花、黑糖珍珠豆花、古早味花生豆花',
  image = 'pic_assest/六腳鄉/spots/food-mujingling-tofu.jpg'
WHERE name = '木精靈傳統豆花/粉圓';

UPDATE restaurants SET
  city = '嘉義縣六腳鄉',
  address = '嘉義縣六腳鄉蒜頭村南宮路428號（原140號）',
  cuisine_type = '藝廊咖啡廳',
  price_range = '$1-200',
  description = '由舊米廠老屋再生的藝廊咖啡廳，保留歷史木構與紅磚牆，結合閱讀、選物與精品咖啡。',
  rating = 4.9,
  hours = '週三至週日 10:00 - 18:00（週一、二公休）',
  phone = '05-380-1567',
  parking_name = '春葵書咖啡斜對面空地與南宮路白線區',
  parking_tip = '老屋旁與南宮路寬敞路段均可輕鬆停放汽機車，對自駕大學生非常友善。',
  team_review = '舊米廠改建的咖啡廳，挑高空間和採光都不錯，咖啡跟甜點蠻穩的，很適合坐一下午。',
  signature = '手沖單品咖啡、老屋特調拿鐵、當日限定手作巴斯克',
  image = 'pic_assest/六腳鄉/spots/food-chunkui-cafe.jpg'
WHERE name = '春葵 書 咖啡';

UPDATE restaurants SET
  city = '嘉義縣六腳鄉',
  address = '嘉義縣六腳鄉蒜頭村中正路75號',
  cuisine_type = '老店糕餅/伴手禮',
  price_range = '$80-200',
  description = '蒜頭老街百年傳統手藝餅舖，招牌蒜頭餅與黑糖糕深受在地人與遊客喜愛。',
  rating = 4.5,
  hours = '每日 08:30 - 19:30',
  phone = '05-380-2215',
  parking_name = '蒜頭老街（中正路）與蒜頭配天宮周邊停車區',
  parking_tip = '機車可直接停店門口；開車建議停靠蒜頭老街外圍或廟宇空地，步行 2 分鐘買伴手禮。',
  team_review = '來蒜頭村常順手買的伴手禮，皮酥、蒜香夠味但不嗆，鹹甜剛剛好，分給室友很快就被拿完。',
  signature = '招牌古早味蒜頭餅、傳統黑糖糕、手工花生酥',
  image = 'pic_assest/六腳鄉/spots/food-xinbaozhen-cake.jpg'
WHERE name = '新寶珍蒜頭餅';

UPDATE restaurants SET
  city = '嘉義縣六腳鄉',
  address = '嘉義縣六腳鄉工廠村1號（蔗埕文化園區內）',
  cuisine_type = '冰品/點心',
  price_range = '$20-100',
  description = '糖廠直營經典冰品部，販售紅豆酵母冰、花生冰棒等多款銅板價消暑冰品。',
  rating = 4.3,
  hours = '每日 09:00 - 17:30',
  phone = '05-380-0735',
  parking_name = '蒜頭糖廠園區內免費大型停車場',
  parking_tip = '就在糖廠停車場旁，停好車走路 1 分鐘直接買冰吹冷氣，超適合當自駕中繼站。',
  team_review = '就在糖廠停車場旁邊，價格便宜又消暑，夏天騎車過來停完車就可以先買一支。',
  signature = '紅豆酵母冰淇淋、花生脆餅冰棒、鮮奶冰淇淋',
  image = 'pic_assest/六腳鄉/spots/food-suantou-ice.jpg'
WHERE name = '蒜頭糖廠台糖冰品部';

UPDATE restaurants SET
  city = '嘉義縣六腳鄉',
  address = '嘉義縣六腳鄉蒜頭村市場巷內',
  cuisine_type = '在地小吃',
  price_range = '$50-150',
  description = '隱身於蒜頭早市的平價傳統麵店，招牌油蔥乾意麵與湯品是自駕出發前的飽足首選。',
  rating = 4.5,
  hours = '每日 06:30 - 13:30（賣完為止）',
  phone = '依現場公告',
  parking_name = '蒜頭市場周邊路邊白線與公有停車空間',
  parking_tip = '市場巷弄清晨人車較多，建議停在市場外圍道路旁再步行 2 分鐘進入用餐。',
  team_review = '在地人常吃的早午餐，乾意麵油蔥很香，配一碗豬血湯跟小菜，一百塊內就能吃很飽。',
  signature = '古早味油蔥乾意麵、現切滷味拼盤、綜合豬血湯',
  image = 'pic_assest/六腳鄉/spots/food-market-noodle.jpg'
WHERE name = '蒜頭市場古早味麵攤';
