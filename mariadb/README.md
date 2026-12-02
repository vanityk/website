# 旅遊景點與美食店家管理系統

一個 Node.js + MariaDB 的範例專案。可以存放「旅遊景點」和「美食店家」的資料與描述，並提供會員註冊/登入，讓每位使用者收藏自己喜歡的景點與店家。

## 架構

```
瀏覽器 (public/)  ──HTTP──▶  Express 後端 (src/)  ──SQL──▶  MariaDB (travel_food)
```

前端永遠不直接連資料庫，所有存取都經過後端 API。

## 專案結構

```
mariadb/
├── db/
│   └── schema.sql          # 建立資料庫、資料表、範例資料
├── src/
│   ├── db.js               # 資料庫連線池
│   ├── server.js           # Express 主程式
│   └── routes/
│       ├── attractions.js  # 景點 API
│       ├── restaurants.js  # 美食 API
│       ├── auth.js         # 會員註冊 / 登入 / 登出 API
│       └── favorites.js    # 個人收藏 API
├── public/                 # 前端靜態頁面
│   ├── index.html
│   ├── style.css
│   └── app.js
├── .env.example            # 環境變數範本
├── .gitignore
└── package.json
```

---

## 資料庫介紹

### 什麼是 MariaDB

MariaDB 是一個開源的關聯式資料庫（RDBMS），由 MySQL 原始團隊分支出來，指令與用法幾乎與 MySQL 相同。資料以「資料表（table）」形式儲存，由列（row）與欄（column）組成。本專案使用的資料庫名稱為 `travel_food`，採 `utf8mb4` 編碼以完整支援中文與 emoji。

### 資料表關係

本專案共有 **5 張資料表**：

| 資料表 | 用途 |
|---|---|
| `users` | 會員帳號（登入用） |
| `attractions` | 旅遊景點 |
| `restaurants` | 美食店家 |
| `user_saved_attractions` | 使用者收藏的景點（關聯表） |
| `user_saved_restaurants` | 使用者收藏的美食（關聯表） |

關係說明：

- 一位使用者可以收藏多個景點、多家店（一對多）。
- 一個景點 / 店家也可以被多位使用者收藏。
- 因此「使用者 ↔ 景點」、「使用者 ↔ 店家」都是**多對多**關係，各用一張關聯表（含兩個外鍵）來連接。

```
users ─┬─< user_saved_attractions >─ attractions
       └─< user_saved_restaurants >─ restaurants
```

---

## 資料項目介紹（資料字典）

說明每張表的欄位屬性、資料型態、主鍵（PK）與外鍵（FK）。

### 表 1：`users`（會員帳號）

| 欄位 | 說明 | 資料型態 | 鍵 | 外鍵 |
|---|---|---|---|---|
| `id` | 使用者編號，自動遞增 | INT, AUTO_INCREMENT | **PK** | — |
| `username` | 登入帳號，不可重複 | VARCHAR(50), NOT NULL, UNIQUE | 候選鍵 | — |
| `email` | 電子郵件，不可重複 | VARCHAR(255), NOT NULL, UNIQUE | 候選鍵 | — |
| `password_hash` | bcrypt 雜湊後的密碼 | VARCHAR(255), NOT NULL | — | — |
| `display_name` | 顯示名稱（暱稱） | VARCHAR(100), NULL | — | — |
| `created_at` | 建立時間 | TIMESTAMP | — | — |
| `updated_at` | 更新時間 | TIMESTAMP | — | — |

### 表 2：`attractions`（旅遊景點）

| 欄位 | 說明 | 資料型態 | 鍵 | 外鍵 |
|---|---|---|---|---|
| `id` | 景點編號，自動遞增 | INT, AUTO_INCREMENT | **PK** | — |
| `name` | 景點名稱 | VARCHAR(150), NOT NULL | — | — |
| `city` | 所在城市/地區 | VARCHAR(100), NULL | — | — |
| `address` | 地址 | VARCHAR(255), NULL | — | — |
| `description` | 景點描述 | TEXT, NULL | — | — |
| `rating` | 評分 (0.0–5.0) | DECIMAL(2,1), 預設 0.0 | — | — |
| `created_at` | 建立時間 | TIMESTAMP | — | — |
| `updated_at` | 更新時間 | TIMESTAMP | — | — |

### 表 3：`restaurants`（美食店家）

| 欄位 | 說明 | 資料型態 | 鍵 | 外鍵 |
|---|---|---|---|---|
| `id` | 店家編號，自動遞增 | INT, AUTO_INCREMENT | **PK** | — |
| `name` | 店家名稱 | VARCHAR(150), NOT NULL | — | — |
| `city` | 所在城市/地區 | VARCHAR(100), NULL | — | — |
| `address` | 地址 | VARCHAR(255), NULL | — | — |
| `cuisine_type` | 料理類型（日式、小吃…） | VARCHAR(100), NULL | — | — |
| `price_range` | 價位（$、$$、$$$） | VARCHAR(50), NULL | — | — |
| `description` | 店家描述 | TEXT, NULL | — | — |
| `rating` | 評分 (0.0–5.0) | DECIMAL(2,1), 預設 0.0 | — | — |
| `created_at` | 建立時間 | TIMESTAMP | — | — |
| `updated_at` | 更新時間 | TIMESTAMP | — | — |

### 表 4：`user_saved_attractions`（使用者收藏的景點）

| 欄位 | 說明 | 資料型態 | 鍵 | 外鍵 |
|---|---|---|---|---|
| `id` | 收藏紀錄編號 | INT, AUTO_INCREMENT | **PK** | — |
| `user_id` | 哪位使用者 | INT, NOT NULL | — | **FK → `users.id`**（ON DELETE CASCADE） |
| `attraction_id` | 哪個景點 | INT, NOT NULL | — | **FK → `attractions.id`**（ON DELETE CASCADE） |
| `note` | 使用者備註 | VARCHAR(255), NULL | — | — |
| `created_at` | 收藏時間 | TIMESTAMP | — | — |

> 複合唯一鍵 `UNIQUE(user_id, attraction_id)`：同一人不能重複收藏同一個景點。

### 表 5：`user_saved_restaurants`（使用者收藏的美食）

| 欄位 | 說明 | 資料型態 | 鍵 | 外鍵 |
|---|---|---|---|---|
| `id` | 收藏紀錄編號 | INT, AUTO_INCREMENT | **PK** | — |
| `user_id` | 哪位使用者 | INT, NOT NULL | — | **FK → `users.id`**（ON DELETE CASCADE） |
| `restaurant_id` | 哪家店 | INT, NOT NULL | — | **FK → `restaurants.id`**（ON DELETE CASCADE） |
| `note` | 使用者備註 | VARCHAR(255), NULL | — | — |
| `created_at` | 收藏時間 | TIMESTAMP | — | — |

> 複合唯一鍵 `UNIQUE(user_id, restaurant_id)`：同一人不能重複收藏同一家店。

---

## 關聯式特性運作原理（ON DELETE CASCADE 與 JOIN）

本專案用到兩個關聯式資料庫的核心機制，說明它們的邏輯與底層實作。兩者都建立在「外鍵 + 索引」之上。

### ON DELETE CASCADE

**它在做什麼**：當被參照的父資料（例如某個使用者）被刪除時，所有參照它的子資料（該使用者的收藏紀錄）會被資料庫自動一起刪除。CASCADE 即「連鎖、瀑布」之意。

對應 schema：

```sql
CONSTRAINT fk_usa_user
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
```

**父子關係**：

```
users (父表)                    user_saved_attractions (子表)
┌────┬──────────┐               ┌────┬─────────┬───────────────┐
│ id │ username │               │ id │ user_id │ attraction_id │
├────┼──────────┤               ├────┼─────────┼───────────────┤
│ 1  │ alice    │◄──────────────│ 10 │   1     │      5        │
│ 2  │ bob      │◄───────┐      │ 11 │   1     │      8        │
└────┴──────────┘        └──────│ 12 │   2     │      3        │
                                └────┴─────────┴───────────────┘
```

執行 `DELETE FROM users WHERE id = 1;`（刪掉 alice）時，資料庫會自動：

1. 找出所有 `user_id = 1` 的收藏紀錄（第 10、11 筆）
2. 把它們一起刪除
3. 最後才刪除 alice 本人

結果不會留下「屬於已不存在使用者」的孤兒資料。

**若沒設 CASCADE**：外鍵預設為 `RESTRICT`，此時刪除父資料會被擋下並報錯（`a foreign key constraint fails`），資料庫藉此保護參照完整性。外鍵的刪除行為可選：

- `RESTRICT` / `NO ACTION`：有子資料就禁止刪父資料（預設）
- `CASCADE`：連子資料一起刪（本專案採用）
- `SET NULL`：保留子資料，但把外鍵欄位設為 NULL

**底層實作**（由 InnoDB 引擎完成，每張表皆 `ENGINE=InnoDB`）：

1. 建表時，InnoDB 把外鍵關係記錄進資料字典，並自動在外鍵欄位（`user_id`）上建立索引。
2. 執行 DELETE 時，InnoDB 用該索引快速找出所有子資料列，在同一個交易內把子資料與父資料一起刪除。
3. 整個連鎖刪除具原子性（ACID 的 A）：要嘛全部成功，要嘛全部不動，不會出現刪一半的中間狀態。

> 關鍵：連鎖清理是資料庫引擎自動完成的，應用程式只下了一句 `DELETE FROM users WHERE id=1`。

### JOIN

**它在做什麼**：把分散在多張表的資料，在查詢的當下依關聯條件拼接成一張結果表。

對應 schema（來自收藏查詢）：

```sql
SELECT a.*, s.note, s.created_at AS saved_at
FROM user_saved_attractions s
JOIN attractions a ON a.id = s.attraction_id
WHERE s.user_id = ?
```

**為什麼需要 JOIN**：正規化設計下，收藏表只存 id 的對應，不存景點細節：

```
user_saved_attractions (s)              attractions (a)
┌────┬─────────┬───────────────┐        ┌────┬──────────┬────────┐
│ id │ user_id │ attraction_id │        │ id │ name     │ city   │
├────┼─────────┼───────────────┤        ├────┼──────────┼────────┤
│ 10 │   1     │      5        │        │ 5  │ 台北101  │ 台北市 │
│ 11 │   1     │      8        │        │ 8  │ 日月潭   │ 南投縣 │
└────┴─────────┴───────────────┘        └────┴──────────┴────────┘
```

JOIN 用 `ON a.id = s.attraction_id` 這個配對規則，把兩張表對起來：

```
JOIN 結果
┌─────────┬───────────────┬──────────┬────────┐
│ user_id │ attraction_id │ name     │ city   │
├─────────┼───────────────┼──────────┼────────┤
│   1     │      5        │ 台北101  │ 台北市 │
│   1     │      8        │ 日月潭   │ 南投縣 │
└─────────┴───────────────┴──────────┴────────┘
```

拿左表每一列的 `attraction_id`，去右表找 `id` 相等的列，合併成一列。

**JOIN 種類**：

- `INNER JOIN`（本專案用的，`JOIN` 預設即 inner）：只保留兩邊都配對得上的列。
- `LEFT JOIN`：保留左表所有列，右表沒配到的補 NULL（例如「列出所有使用者，沒收藏的人也要出現」）。

**底層實作**：資料庫由查詢最佳化器決定配對演算法，常見三種：

1. **Nested Loop Join（巢狀迴圈）**：像兩層迴圈，拿左表每列去右表找符合 `ON` 條件的列。因 `attractions.id` 是主鍵有索引，找對應景點是走索引直接定位，很快，本查詢多走此種。
2. **Hash Join（雜湊）**：先對一張表依 JOIN 欄位建雜湊表，再拿另一張表的值去查，適合大表且無索引。
3. **Merge Join（合併）**：兩表先依 JOIN 欄位排序，再並排掃描配對，適合資料已排序。

優化器會依資料量、索引、統計資訊挑成本最低者。索引是效能關鍵：`WHERE s.user_id = ?` 走收藏表索引篩出該使用者的收藏，`ON a.id = s.attraction_id` 走景點主鍵索引取景點，兩邊都免全表掃描。

### 兩者的共同基礎

- **ON DELETE CASCADE** 是「從父找子」：用子表 `user_id` 索引找出要連鎖刪除的資料。
- **JOIN** 是「從子找父」：用父表 `id` 主鍵索引取出對應的完整資料。

兩者都建立在外鍵關聯與索引之上，這正是關聯式資料庫的設計精髓：先用外鍵定義表間關係，資料庫便能據此自動維護完整性（CASCADE）並高效重組資料（JOIN）。

---

## 環境變數介紹

專案的設定放在 `.env` 檔（由 `.env.example` 複製而來）。各變數用途如下：

| 變數 | 說明 | 範例 |
|---|---|---|
| `DB_HOST` | 資料庫主機位址 | `localhost` |
| `DB_PORT` | 資料庫連接埠 | `3306` |
| `DB_USER` | 連線用的資料庫帳號（建議用權限受限的 `appuser`） | `appuser` |
| `DB_PASSWORD` | 上述帳號的密碼（對應 schema 中 `appuser` 的密碼） | `你的密碼` |
| `DB_NAME` | 資料庫名稱 | `travel_food` |
| `PORT` | 後端伺服器監聽的連接埠 | `3000` |
| `SESSION_SECRET` | Session 加密用的密鑰，請改成一串隨機文字 | `一串隨機字串` |

> ⚠️ `.env` 內含密碼與密鑰，已被 `.gitignore` 排除，不會被提交到 Git。

---

## 安裝與啟動步驟

### 1. 安裝 MariaDB

先確認電腦已安裝並啟動 MariaDB 服務。Windows 可從 [mariadb.org/download](https://mariadb.org/download/) 下載安裝（建議選 11.8 LTS 穩定版）。

### 2. 建立資料庫與資料表

用 root 帳號執行 schema（會建立 `travel_food` 資料庫、5 張表、`appuser` 帳號與範例資料）：

```bash
# macOS / Linux
mysql -u root -p < db/schema.sql
```

```powershell
# Windows PowerShell（mysql 不在 PATH 時用完整路徑）
Get-Content db\schema.sql | & "C:\Program Files\MariaDB 11.8\bin\mariadb.exe" -u root -p
```

> ⚠️ 請先打開 `db/schema.sql`，確認 `appuser` 的密碼是你要的。

### 3. 設定環境變數

複製範本並填入你的設定（參考上方「環境變數介紹」）：

```bash
copy .env.example .env     # Windows
# 或 cp .env.example .env   # macOS / Linux
```

打開 `.env`，把 `DB_PASSWORD` 改成步驟 2 設定的 `appuser` 密碼，並把 `SESSION_SECRET` 改成一串隨機文字。

### 4. 安裝套件

```bash
npm install
```

### 5. 啟動後端伺服器

```bash
npm start
```

看到這兩行就成功了：

```
🚀 伺服器已啟動： http://localhost:3000
✅ 已成功連上 MariaDB 資料庫
```

### 6. 打開網頁

瀏覽器開啟 <http://localhost:3000> 即可使用。右上角可註冊/登入，登入後即可收藏景點與美食。

---

## API 一覽

### 景點 / 美食

| 方法 | 路徑 | 說明 |
|---|---|---|
| GET | `/api/attractions` | 取得所有景點 |
| GET | `/api/attractions/:id` | 取得單一景點 |
| POST | `/api/attractions` | 新增景點 |
| PUT | `/api/attractions/:id` | 更新景點 |
| DELETE | `/api/attractions/:id` | 刪除景點 |
| GET | `/api/restaurants` | 取得所有店家 |
| GET | `/api/restaurants/:id` | 取得單一店家 |
| POST | `/api/restaurants` | 新增店家 |
| PUT | `/api/restaurants/:id` | 更新店家 |
| DELETE | `/api/restaurants/:id` | 刪除店家 |

### 會員（auth）

| 方法 | 路徑 | 說明 |
|---|---|---|
| POST | `/api/auth/register` | 註冊帳號 |
| POST | `/api/auth/login` | 登入 |
| POST | `/api/auth/logout` | 登出 |
| GET | `/api/auth/me` | 取得目前登入者資訊 |

### 收藏（favorites，需登入）

| 方法 | 路徑 | 說明 |
|---|---|---|
| GET | `/api/favorites/attractions` | 列出我收藏的景點 |
| POST | `/api/favorites/attractions/:attractionId` | 收藏一個景點 |
| DELETE | `/api/favorites/attractions/:attractionId` | 取消收藏景點 |
| GET | `/api/favorites/restaurants` | 列出我收藏的店家 |
| POST | `/api/favorites/restaurants/:restaurantId` | 收藏一家店 |
| DELETE | `/api/favorites/restaurants/:restaurantId` | 取消收藏店家 |

### 新增範例 (curl)

```bash
curl -X POST http://localhost:3000/api/attractions ^
  -H "Content-Type: application/json" ^
  -d "{\"name\":\"九份老街\",\"city\":\"新北市\",\"description\":\"山城階梯與茶館\",\"rating\":4.5}"
```

---

## 資料怎麼儲存

- 你新增的每一筆資料會被 MariaDB 寫入磁碟（InnoDB 引擎），伺服器重開資料仍在。
- 備份：`mysqldump -u root -p travel_food > backup.sql`
- 還原：`mysql -u root -p travel_food < backup.sql`

## 安全重點

- 前端不直接連資料庫，一律透過後端 API。
- 會員密碼以 bcrypt 雜湊後儲存，資料庫不存明碼。
- 登入狀態以 session 管理，cookie 設 `httpOnly` 降低 XSS 風險。
- 資料庫密碼與 `SESSION_SECRET` 放在 `.env`（已被 `.gitignore` 排除）。
- 所有 SQL 查詢都用參數化 (`?`)，避免 SQL Injection。
- 前端顯示資料時做了 HTML 轉義，避免 XSS。
- 應用程式使用權限受限的 `appuser`，不用 root。
