# 日常養成｜飲食與運動紀錄

**展示網站：** https://yning13.github.io/1151_finalProjectB/

以 HTML、CSS 與 JavaScript 建立的響應式飲食與運動日誌。Google 登入使用 Firebase Authentication；個人檔案、餐點和活動使用 Cloud Firestore；Cloud Functions 程式會依資料變更更新每日摘要。

## Firebase 專案狀態

- Firebase 專案：`daily-wellness-6b434`。
- Web App：`Daily Wellness Web`（App ID：`1:552875201034:web:c090c497494c0b7b9bc5f3`），設定位於 `src/firebase-config.js`。
- Google Authentication 已啟用，公開名稱為 `Daily Wellness`。授權網域包含 `localhost`、`yning13.github.io` 與 Firebase 預設網域。
- Cloud Firestore：Enterprise Native mode，資料庫 `wellness`，區域 `asia-east1`（台灣）。資料庫以正式版模式建立；目前部署的規則只允許已登入使用者存取自己 UID 底下的資料，摘要集合僅限後端。
- Firestore UID 私有規則已部署；Cloud Functions 程式碼位於 `functions/index.js`，尚未部署。Firebase Console 顯示此專案必須先升級至 Blaze（即付即用）並連結帳單帳戶，才能部署 Cloud Functions。

## 啟用與部署

Google 登入、網站網域授權與目前的 Firestore 規則已在 Firebase Console 設定。升級專案至 Blaze 並使用 Node.js 22 與 Firebase CLI 登入後，可部署 Cloud Functions：

```sh
npm install --prefix functions
npx -y firebase-tools@latest use daily-wellness-6b434
npx -y firebase-tools@latest deploy --only functions
```

Cloud Functions 部署需要 Firebase Blaze（即付即用）方案和帳單帳戶，可能產生依用量計費的費用。部署後每次餐點或活動新增、編輯、刪除時，Functions 會更新 `users/{uid}/dailySummaries/{YYYY-MM-DD}`。這個摘要集合僅供後端使用，Firestore 規則禁止用戶端讀寫。

## 本機預覽

在儲存庫根目錄啟動靜態伺服器：

```sh
python -m http.server 8000
```

開啟 `http://localhost:8000`。`localhost` 已加入 Firebase Authentication 授權網域。前端 Firebase SDK 由 Google 的 gstatic CDN 載入，因此瀏覽器需要網路連線。

## 雲端資料模型

- `users/{uid}`：Google 帳號的個人設定與基本資料。
- `users/{uid}/meals/{mealId}`：餐別、用餐日期與食物及營養資料。
- `users/{uid}/workouts/{workoutId}`：日期、活動種類、時間、強度與備註。
- `users/{uid}/dailySummaries/{date}`：Cloud Function 計算的每日營養和活動摘要。

`firestore.rules` 以登入 UID 限制資料所有權，並檢查個人目標、日期、餐點和活動欄位。餐點項目目前以陣列儲存；規則限制項目數量與文件欄位，Firestore 也會執行文件大小限制。

## 功能

- Google 登入與登出。
- 每日熱量與三大營養素總覽、歷史日期切換。
- 餐點新增、修改、刪除及食物目錄搜尋。
- 手動輸入食物及營養值。
- 餐點照片辨識：照片會在本機壓縮後傳送至 Google Gemini API 辨識，結果只是估算候選，需經使用者確認後才會存檔。
- 手動運動紀錄新增、修改及刪除。
- 響應式桌面、平板與手機版版面。

食物目錄 24 項皆取自衛福部食藥署食品營養成分資料庫（資料集更新日 2026-10-05，取得日 2026-12-11，多為生重或乾重）；土司、優格、米粉取自最接近的官方樣品（土司含全穀粉、全脂凝態發酵乳、乾細米粉），名稱已標示實際樣品。

## Gemini 照片辨識設定

- 辨識程式為 `src/gemini-ai-service.js`，直接呼叫 Gemini API；模型名稱與金鑰設定在 `src/gemini-config.js`（範本：`src/gemini-config.example.js`）。
- 金鑰以 Base64 存放，只是避免被自動掃描，並非加密；金鑰會出現在公開的網站檔案中，任何人都能取得。為避免產生費用，金鑰所屬的 Google Cloud 專案沒有綁定帳單，被他人使用時只會消耗免費額度，不會產生費用。目前**沒有**設定 HTTP referrer（網站網域）限制，這是已知的取捨；若之後要加強，可在 Google Cloud Console 的金鑰設定中限制只能由本網站網域使用。
- 隱私：使用者選擇的餐點照片會傳送至 Google Gemini 進行辨識；使用免費方案時，送出的內容可能被 Google 用於改善產品。介面上已有提示。
- 辨識結果只會成為可編輯的候選；辨識失敗時仍可搜尋食物或手動輸入。

## 測試

```sh
npm test
```

## 專題文件與介面素材

- [系統開發需求定義書](./系統開發需求定義書.docx)
- [系統規劃書](./系統規劃書_AI飲食與健身管理系統.docx)
- [最終系統規格書](./AI飲食與健身管理系統_最終系統規格書.docx)
- [UI／UX 模擬 PDF](./shiheng_ui_ux_mockups.pdf)
- [今日總覽 SVG](./01-today-overview.svg)
- [AI 餐點確認 SVG](./02-ai-meal-review.svg)
- [活動紀錄 SVG](./03-activity-log.svg)
