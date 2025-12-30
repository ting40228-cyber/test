# Vercel 部署步驟指南

## 📋 部署步驟

### 第一步：在 GitHub 創建倉庫

1. 訪問 https://github.com
2. 登入您的 GitHub 帳號
3. 點擊右上角的 **"+"** → **"New repository"**
4. 填寫資訊：
   - **Repository name**: `pdf-print-toolkit`（或您喜歡的名稱）
   - **Description**: 影城數位印刷 PDF 工具箱
   - **Visibility**: 選擇 Public 或 Private（都可以）
   - **⚠️ 重要：不要勾選 "Add a README file"**
5. 點擊 **"Create repository"**

### 第二步：將本地專案上傳到 GitHub

打開 **命令提示字元（CMD）** 或 **Git Bash**（不要使用 PowerShell），然後執行以下命令：

```bash
# 1. 進入專案資料夾
cd "D:\user\Desktop\影城數位印刷---專業-pdf-工具箱"

# 2. 初始化 Git（如果還沒初始化）
git init

# 3. 添加所有文件
git add .

# 4. 提交
git commit -m "Initial commit: PDF工具箱"

# 5. 添加遠端倉庫（將 YOUR_USERNAME 和 REPO_NAME 替換為您的實際資訊）
git remote add origin https://github.com/YOUR_USERNAME/REPO_NAME.git

# 6. 推送到 GitHub
git branch -M main
git push -u origin main
```

**注意**：
- 將 `YOUR_USERNAME` 替換為您的 GitHub 用戶名
- 將 `REPO_NAME` 替換為您在第一步創建的倉庫名稱
- 如果提示輸入帳號密碼，您可能需要使用 Personal Access Token（GitHub 已不支援密碼登入）

### 第三步：連接到 Vercel

1. 訪問 https://vercel.com
2. 點擊 **"Sign Up"** 或 **"Log In"**
3. 選擇 **"Continue with GitHub"**（使用 GitHub 帳號登入）
4. 授權 Vercel 訪問您的 GitHub 帳號
5. 登入後，點擊 **"Add New Project"** 或 **"New Project"**
6. 在專案列表中，找到您剛才推送的倉庫，點擊 **"Import"**
7. Vercel 會自動檢測配置：
   - **Framework Preset**: Vite（應該自動檢測到）
   - **Root Directory**: `./`（保持預設）
   - **Build Command**: `npm run build`（應該自動填入）
   - **Output Directory**: `dist`（應該自動填入）
8. 點擊 **"Deploy"** 按鈕
9. 等待構建完成（約 1-2 分鐘）

### 第四步：完成！

部署完成後，您會看到：
- ✅ 部署成功的訊息
- 🌐 一個網址（例如：`https://your-project-name.vercel.app`）
- 📝 可以點擊網址立即訪問您的網站

### 第五步：後續更新

當您需要更新網站時：

```bash
# 1. 修改您的代碼
# 2. 提交更改
git add .
git commit -m "更新說明"
git push
```

**Vercel 會自動檢測到推送並重新部署！** 非常方便！

---

## 🛠️ 常見問題

### Q1: 如果提示需要 GitHub 認證怎麼辦？

A: 您需要創建 Personal Access Token：
1. GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)
2. Generate new token (classic)
3. 勾選 `repo` 權限
4. 生成後複製 token
5. 在 git push 時使用 token 作為密碼

### Q2: 如果想要自定義網址怎麼辦？

A: 在 Vercel 專案設置中可以：
- 添加自定義域名（需要購買域名）
- 修改專案名稱（會改變 .vercel.app 的網址）

### Q3: 部署失敗怎麼辦？

A: 檢查：
- 確保 `package.json` 中有正確的 build 腳本
- 確保所有依賴都已正確安裝
- 查看 Vercel 的構建日誌找出錯誤

---

## 📝 快速檢查清單

部署前確認：
- [ ] 已在 GitHub 創建倉庫
- [ ] 已將代碼推送到 GitHub
- [ ] 已在 Vercel 連接 GitHub 帳號
- [ ] 已選擇正確的倉庫並點擊 Deploy
- [ ] 構建成功並獲得網址

---

## 🎉 完成後

恭喜！您的網站已經上線了！

- 您會有一個 `*.vercel.app` 的網址
- 可以分享給任何人使用
- 每次更新代碼並 push 後會自動重新部署
- 完全免費（在 Vercel 的免費額度內）

