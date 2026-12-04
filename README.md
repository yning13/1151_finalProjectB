# 1151_finalProjectB

## 日常養成｜飲食與運動紀錄

以 HTML、CSS、JavaScript 建立的響應式 Web Application 前端 MVP。此階段使用本機模擬登入、食物目錄、模擬照片辨識與 `localStorage`，不連接 Firebase 或外部 AI API。

### 本機預覽

使用任一靜態網站伺服器在儲存庫根目錄提供檔案，或以 GitHub Pages 發布根目錄：

```sh
python -m http.server 8000
```

開啟 `http://localhost:8000`。

### 已完成流程

- 模擬登入、首次個人目標設定及登出。
- 每日熱量與三大營養素總覽、歷史日期切換。
- 餐點照片預覽與模擬辨識；確認後才新增正式紀錄。
- 食物目錄搜尋、手動輸入及餐點新增／修改／刪除。
- 食物目錄只允許有來源換算係數的份量單位；手動輸入可自選單位，變更單位後需重填營養值。
- 手動運動紀錄新增／修改／刪除，與飲食分開呈現。
- 響應式桌面、平板與手機版版面。

食物營養值為課程展示資料。照片辨識只在瀏覽器本機模擬，不會連接外部服務。

### 程式分層

- `src/app.js`：介面及操作流程。
- `src/domain.js`：營養換算、日期和每日摘要。
- `src/data-service.js`：本機儲存介面，後續可替換為 Firestore。
- `src/mock-ai-service.js`、`src/image-service.js`：模擬辨識及本機圖片預處理。
- `src/food-catalog.js`：展示用食物目錄。

### 測試

```sh
npm test
```

### 專題文件與介面素材

- [系統開發需求定義書](./系統開發需求定義書.docx)
- [系統規劃書](./系統規劃書_AI飲食與健身管理系統.docx)
- [最終系統規格書](./AI飲食與健身管理系統_最終系統規格書.docx)
- [UI／UX 模擬 PDF](./shiheng_ui_ux_mockups.pdf)
- [今日總覽 SVG](./01-today-overview.svg)
- [AI 餐點確認 SVG](./02-ai-meal-review.svg)
- [活動紀錄 SVG](./03-activity-log.svg)
