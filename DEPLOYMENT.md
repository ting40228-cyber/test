# 部署指南

## 方式一：Vercel（推薦，最簡單）

您的專案已經配置好 Vercel，這是最推薦的方式。

### 步驟：

1. **在 GitHub 創建倉庫**（如果還沒有）：
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git remote add origin https://github.com/您的用戶名/專案名稱.git
   git push -u origin main
   ```

2. **連接到 Vercel**：
   - 訪問 [vercel.com](https://vercel.com)
   - 使用 GitHub 帳號登入
   - 點擊 "Add New Project"
   - 選擇您的 GitHub 倉庫
   - Vercel 會自動檢測到 Vite 專案並配置

3. **部署**：
   - 點擊 "Deploy" 按鈕
   - 等待構建完成（約 1-2 分鐘）
   - 完成後會獲得一個網址（例如：`your-project.vercel.app`）

### 優點：
- ✅ 免費（有使用限制，但對大多數專案足夠）
- ✅ 自動 HTTPS
- ✅ 自動部署（每次 push 到 GitHub 都會自動重新部署）
- ✅ 全球 CDN
- ✅ 已經配置好（vercel.json 已存在）

---

## 方式二：Netlify

### 步驟：

1. **構建專案**：
   ```bash
   npm run build
   ```

2. **訪問 Netlify**：
   - 訪問 [netlify.com](https://www.netlify.com)
   - 使用 GitHub 帳號登入

3. **部署**：
   - 拖放 `dist` 資料夾到 Netlify 的部署區域，或
   - 連接 GitHub 倉庫並設置構建命令：`npm run build`，輸出目錄：`dist`

### 需要創建 `netlify.toml` 文件（可選）：
```toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

---

## 方式三：GitHub Pages

### 步驟：

1. **安裝 gh-pages**：
   ```bash
   npm install --save-dev gh-pages
   ```

2. **修改 `package.json`**，添加以下 scripts：
   ```json
   {
     "scripts": {
       "predeploy": "npm run build",
       "deploy": "gh-pages -d dist"
     }
   }
   ```

3. **修改 `vite.config.ts`**，添加 base 路徑：
   ```typescript
   export default defineConfig({
     base: '/您的倉庫名稱/',
     // ... 其他配置
   })
   ```

4. **部署**：
   ```bash
   npm run deploy
   ```

5. **在 GitHub 倉庫設置中啟用 Pages**：
   - Settings → Pages
   - Source 選擇 `gh-pages` 分支
   - 網址會是：`https://您的用戶名.github.io/倉庫名稱/`

---

## 方式四：自定義伺服器

如果您有自己的伺服器，可以：

1. **構建專案**：
   ```bash
   npm run build
   ```

2. **上傳 `dist` 資料夾**到您的伺服器

3. **配置 Nginx**（示例）：
   ```nginx
   server {
       listen 80;
       server_name yourdomain.com;
       root /path/to/dist;
       index index.html;

       location / {
           try_files $uri $uri/ /index.html;
       }
   }
   ```

---

## 構建前檢查清單

部署前請確認：

- [ ] 所有功能測試通過
- [ ] 沒有 console.error 錯誤
- [ ] 在生產環境測試（`npm run build && npm run preview`）
- [ ] 確認所有外部資源（如 CDN 連結）可正常訪問
- [ ] 檢查 `index.html` 中的路徑是否正確

---

## 本地測試生產版本

部署前可以先本地測試：

```bash
npm run build
npm run preview
```

然後訪問 `http://localhost:4173` 查看生產版本。

---

## 推薦選擇

對於您的專案，**強烈推薦使用 Vercel**，因為：
1. 已經配置好（vercel.json 存在）
2. 部署最簡單
3. 免費且功能強大
4. 自動部署（每次推送到 GitHub 都會自動更新）

