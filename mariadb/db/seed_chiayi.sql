-- =============================================================
-- 嘉義六腳鄉（蒜頭）景點與美食資料
-- 可重複執行：同名資料不存在就新增，之後一律以下方 UPDATE 的內容為準
-- 地址、評分、價位來源：Google 地圖
-- =============================================================
SET NAMES utf8mb4;
USE travel_food;

-- ---------- 景點：新增（已存在則略過） ----------
INSERT INTO attractions (name)
SELECT '蒜頭糖廠－蔗埕文化園區' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM attractions WHERE name = '蒜頭糖廠－蔗埕文化園區');

INSERT INTO attractions (name)
SELECT '用九柑仔店' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM attractions WHERE name = '用九柑仔店');

INSERT INTO attractions (name)
SELECT '蒜頭生態公園' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM attractions WHERE name = '蒜頭生態公園');

-- ---------- 景點：更新完整資料 ----------
UPDATE attractions SET
  city = '嘉義縣六腳鄉',
  address = '嘉義縣六腳鄉工廠村1號',
  description = '坐落在1906年糖廠遺址上的文化園區，設有歷史博物館與庭園，可搭乘五分車、參觀糖業文物館，並販售冰淇淋。園區免費入園，五分車／體驗設施另計。',
  rating = 4.0
WHERE name = '蒜頭糖廠－蔗埕文化園區';

UPDATE attractions SET
  city = '嘉義縣六腳鄉',
  address = '嘉義縣六腳鄉潭墘村90號',
  description = '《用九柑仔店》為阮光民的漫畫，以家鄉阿公開的柑仔店為原型，改編影集的拍攝場景位於嘉義縣六腳鄉。',
  rating = 4.4
WHERE name = '用九柑仔店';

UPDATE attractions SET
  city = '嘉義縣六腳鄉',
  address = '嘉義縣六腳鄉蒜頭村（近蒜頭糖廠蔗埕文化園區，確切門牌待補）',
  description = '位於嘉義縣六腳鄉的公園，24小時開放，狗狗友善。',
  rating = 4.0
WHERE name = '蒜頭生態公園';

-- ---------- 美食：新增（已存在則略過） ----------
INSERT INTO restaurants (name)
SELECT '木精靈傳統豆花/粉圓' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM restaurants WHERE name = '木精靈傳統豆花/粉圓');

INSERT INTO restaurants (name)
SELECT '春葵 書 咖啡' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM restaurants WHERE name = '春葵 書 咖啡');

-- ---------- 美食：更新完整資料 ----------
UPDATE restaurants SET
  city = '嘉義縣六腳鄉',
  address = '嘉義縣六腳鄉蒜頭村南宮路32號',
  cuisine_type = '豆花/粉圓',
  price_range = '$1-200',
  description = '甜品餐廳，主打傳統豆花與粉圓。提供內用與外帶，不提供外送。',
  rating = 4.4
WHERE name = '木精靈傳統豆花/粉圓';

UPDATE restaurants SET
  city = '嘉義縣六腳鄉',
  address = '嘉義縣六腳鄉蒜頭村南宮路428號（原140號）',
  cuisine_type = '藝廊咖啡廳',
  price_range = '$1-200',
  description = '由舊米廠老屋再生的藝廊咖啡廳，2023年3月下旬開幕。提供內用與外帶，不提供外送。',
  rating = 4.9
WHERE name = '春葵 書 咖啡';
