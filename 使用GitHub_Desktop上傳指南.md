# 使用 GitHub Desktop 上傳代碼（最簡單方式）

## 📦 第一步：下載並安裝 GitHub Desktop

1. 訪問：https://desktop.github.com/
2. 點擊 **"Download for Windows"**
3. 下載完成後執行安裝程式
4. 安裝完成後開啟 GitHub Desktop
5. 使用您的 GitHub 帳號登入（如果還沒帳號，先到 github.com 註冊）

## 📝 第二步：在 GitHub 創建倉庫

1. 訪問 https://github.com 並登入
2. 點擊右上角 **"+"** → **"New repository"**
3. 填寫：
   - **Repository name**: `pdf-print-toolkit`（或您喜歡的名稱）
   - **Description**: 影城數位印刷 PDF 工具箱
   - **Visibility**: Public 或 Private 都可以
   - **⚠️ 重要：不要勾選任何選項**（不要 Add README、.gitignore、license）
4. 點擊 **"Create repository"**

## 🚀 第三步：使用 GitHub Desktop 上傳代碼

### 方法 1：直接從 GitHub Desktop 創建並推送

1. **開啟 GitHub Desktop**
2. 點擊左上角 **"File"** → **"Add Local Repository"**
3. 點擊 **"Choose..."** 按鈕
4. 瀏覽並選擇您的專案資料夾：
   ```
   D:\user\Desktop\影城數位印刷---專業-pdf-工具箱
   ```
5. 點擊 **"Add repository"**

如果資料夾還沒有 git 初始化，GitHub Desktop 會提示：
- 點擊 **"create a repository"**

6. 在左側面板填寫：
   - **Name**: `pdf-print-toolkit`（或您想要的名稱）
   - **Description**: 影城數位印刷 PDF 工具箱（可選）
   - **Local path**: 確認是您的專案路徑

7. 點擊 **"Create Repository"**

8. 您會看到所有文件在左側，在中間下方輸入框輸入：
   ```
   Initial commit: PDF工具箱
   ```

9. 點擊左下角的 **"Commit to main"** 按鈕

10. 點擊頂部的 **"Publish repository"** 按鈕

11. 在彈出視窗中：
    - 取消勾選 **"Keep this code private"**（如果選擇 Public）
    - 或勾選它（如果選擇 Private）
    - 點擊 **"Publish Repository"**

12. 等待上傳完成（會顯示進度）

### 方法 2：如果倉庫已在 GitHub 創建好了

1. 開啟 GitHub Desktop
2. 點擊 **"File"** → **"Clone Repository"**
3. 切換到 **"URL"** 標籤
4. 貼上您的倉庫 URL（例如：`https://github.com/YOUR_USERNAME/pdf-print-toolkit.git`）
5. 選擇本地路徑（建議選擇桌面或其他位置）
6. 點擊 **"Clone"**
7. 複製您專案的所有文件到克隆的資料夾
8. 回到 GitHub Desktop，您會看到所有變更
9. 輸入 commit 訊息：`Initial commit`
10. 點擊 **"Commit to main"**
11. 點擊 **"Push origin"**（或右上角的推送按鈕）

## ✅ 完成！

完成後，您的代碼已經在 GitHub 上了！

接下來進行第三步：連接到 Vercel（請參考 VERCEL_DEPLOY_GUIDE.md 的第三步）

