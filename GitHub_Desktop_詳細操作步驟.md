# GitHub Desktop 詳細操作步驟（最新版本）

## 🎯 方法一：添加本地倉庫（推薦）

### 步驟 1：開啟 GitHub Desktop

開啟 GitHub Desktop 後，您會看到主界面。

### 步驟 2：添加本地倉庫

**如果看到主界面（有 "Let's get started" 或倉庫列表）：**

1. 點擊左上角的 **"+"** 按鈕（或 **"File"** 菜單，如果有的話）
2. 選擇 **"Add"** → **"Add Existing Repository"**（添加現有倉庫）
   - 或者直接點擊 **"Add"** → **"Add Local Repository"**

**如果看到歡迎畫面：**

1. 點擊 **"Add"** 按鈕
2. 選擇 **"Add Existing Repository"**

### 步驟 3：選擇您的專案資料夾

1. 點擊 **"Choose..."** 或 **"Browse"** 按鈕
2. 瀏覽到您的專案資料夾：
   ```
   D:\user\Desktop\影城數位印刷---專業-pdf-工具箱
   ```
3. 選擇這個資料夾，點擊 **"選擇資料夾"** 或 **"Select Folder"**

### 步驟 4：如果提示需要初始化

如果 GitHub Desktop 提示 "This directory does not appear to be a Git repository"：

1. 點擊 **"create a repository"** 或 **"Create a New Repository"**
2. 填寫：
   - **Name**: `pdf-print-toolkit`（或您想要的名稱）
   - **Description**: 影城數位印刷 PDF 工具箱（可選）
   - **Local path**: 確認是您的專案路徑
3. 點擊 **"Create Repository"**

### 步驟 5：提交代碼

1. 在左側會看到所有文件（Changes 標籤）
2. 在左下角的輸入框輸入：
   ```
   Initial commit: PDF工具箱
   ```
3. 點擊 **"Commit to main"** 按鈕（在左下角）

### 步驟 6：發布到 GitHub

1. 點擊頂部工具欄的 **"Publish repository"** 按鈕
   - 或者點擊 **"Repository"** → **"Publish repository"**
2. 在彈出視窗中：
   - **Name**: 確認倉庫名稱
   - **Description**: 可選，填寫描述
   - **Keep this code private**: 
     - 取消勾選 = Public（公開）
     - 勾選 = Private（私有）
3. 點擊 **"Publish Repository"**
4. 等待上傳完成

---

## 🎯 方法二：先創建 GitHub 倉庫，再克隆

### 步驟 1：在 GitHub 網站創建倉庫

1. 訪問 https://github.com 並登入
2. 點擊右上角 **"+"** → **"New repository"**
3. 填寫：
   - **Repository name**: `pdf-print-toolkit`
   - **Description**: 影城數位印刷 PDF 工具箱
   - **Visibility**: Public 或 Private
   - **⚠️ 不要勾選任何選項**（不要 Add README、.gitignore、license）
4. 點擊 **"Create repository"**

### 步驟 2：在 GitHub Desktop 克隆倉庫

1. 在 GitHub Desktop 中，點擊 **"File"** → **"Clone Repository"**
   - 或者點擊左上角 **"+"** → **"Clone Repository"**
2. 切換到 **"URL"** 標籤
3. 在 GitHub 網站上，複製倉庫的 URL：
   - 點擊綠色的 **"Code"** 按鈕
   - 複製 HTTPS 的 URL（例如：`https://github.com/YOUR_USERNAME/pdf-print-toolkit.git`）
4. 在 GitHub Desktop 中貼上 URL
5. 選擇 **Local path**（本地保存位置，建議選擇桌面或其他位置）
6. 點擊 **"Clone"**

### 步驟 3：複製您的專案文件

1. 打開克隆下來的資料夾（在您選擇的 Local path）
2. **刪除**這個資料夾中的所有文件（.git 資料夾除外，如果看不到就不用管）
3. **複製**您專案的所有文件到這個資料夾：
   ```
   從：D:\user\Desktop\影城數位印刷---專業-pdf-工具箱
   複製所有文件到：克隆的資料夾
   ```

### 步驟 4：提交並推送

1. 回到 GitHub Desktop
2. 您會看到所有文件在 **"Changes"** 標籤中
3. 在左下角輸入 commit 訊息：`Initial commit`
4. 點擊 **"Commit to main"**
5. 點擊頂部的 **"Push origin"** 按鈕（或按 `Ctrl + P`）

---

## 🔍 找不到按鈕？試試這些方法

### 如果看不到 "Add" 或 "+" 按鈕：

1. **查看頂部菜單欄**：
   - **File** → **Add Local Repository**
   - 或 **Repository** → **Add** → **Add Existing Repository**

2. **使用快捷鍵**：
   - 按 `Ctrl + O` 打開添加倉庫對話框

3. **右鍵點擊**：
   - 在倉庫列表空白處右鍵，選擇 **"Add"**

### 如果界面是中文：

- **File** = **文件**
- **Add** = **添加**
- **Add Local Repository** = **添加本地倉庫**
- **Clone Repository** = **克隆倉庫**
- **Commit** = **提交**
- **Publish repository** = **發布倉庫**

---

## 📸 界面說明

GitHub Desktop 的主要區域：

```
┌─────────────────────────────────────┐
│  [File] [Edit] [View] [Repository]  │ ← 頂部菜單欄
│  [+] [Current Repository ▼]         │ ← 工具欄
├─────────────────────────────────────┤
│  Changes | History                  │ ← 標籤
│  ┌─────────────────────────────┐   │
│  │ 所有變更的文件列表            │   │ ← 文件列表
│  └─────────────────────────────┘   │
│  Summary: [輸入 commit 訊息]        │ ← Commit 輸入框
│  [Commit to main]                   │ ← Commit 按鈕
└─────────────────────────────────────┘
```

---

## ❓ 還是有問題？

請告訴我：
1. 您看到的 GitHub Desktop 界面是什麼樣的？
2. 頂部有什麼按鈕或菜單？
3. 是否有錯誤訊息？

這樣我可以給您更精確的指導！

