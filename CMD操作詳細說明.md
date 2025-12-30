# CMD 操作詳細說明（如果選擇使用命令行）

如果您還是想學習使用 CMD，這裡是詳細步驟：

## 🖥️ 如何開啟 CMD（命令提示字元）

### 方法 1：
1. 按 `Win + R` 鍵
2. 輸入 `cmd`
3. 按 Enter

### 方法 2：
1. 在開始菜單搜索 "cmd" 或 "命令提示字元"
2. 點擊打開

### 方法 3：
1. 在檔案總管中，按住 `Shift` 鍵
2. 在您的專案資料夾上右鍵
3. 選擇 **"在此處開啟 PowerShell 視窗"** 或 **"開啟命令視窗"**

## 📝 基本命令說明

### 1. 切換資料夾
```bash
cd "資料夾路徑"
```

**範例**：
```bash
cd "D:\user\Desktop\影城數位印刷---專業-pdf-工具箱"
```

**提示**：
- 如果路徑有空格或中文，必須用雙引號括起來
- 可以先輸入 `cd "D:\user\Desktop\` 然後按 Tab 鍵自動補全
- 輸入 `cd ..` 可以返回上一層資料夾

### 2. 查看當前位置
```bash
cd
```
或
```bash
echo %cd%
```

### 3. 查看資料夾內容
```bash
dir
```

### 4. 清除螢幕
```bash
cls
```

## 🚀 完整操作步驟（複製貼上即可）

### 步驟 1：開啟 CMD 並進入專案資料夾

1. 開啟 CMD
2. 複製貼上以下命令（請確保路徑正確）：
```bash
cd "D:\user\Desktop\影城數位印刷---專業-pdf-工具箱"
```

### 步驟 2：初始化 Git（如果是第一次）

```bash
git init
```

### 步驟 3：添加所有文件

```bash
git add .
```

### 步驟 4：提交

```bash
git commit -m "Initial commit: PDF工具箱"
```

如果第一次使用 git，可能需要設定用戶名和郵箱：
```bash
git config --global user.name "您的名字"
git config --global user.email "您的email@example.com"
```
（只需要設定一次，之後不需要再設定）

然後重新執行：
```bash
git commit -m "Initial commit: PDF工具箱"
```

### 步驟 5：連接遠端倉庫

**請先替換以下內容**：
- `YOUR_USERNAME` → 您的 GitHub 用戶名
- `REPO_NAME` → 您在 GitHub 創建的倉庫名稱

```bash
git remote add origin https://github.com/YOUR_USERNAME/REPO_NAME.git
```

**範例**（如果用戶名是 `john`，倉庫名是 `pdf-toolkit`）：
```bash
git remote add origin https://github.com/john/pdf-toolkit.git
```

### 步驟 6：推送到 GitHub

```bash
git branch -M main
git push -u origin main
```

**如果提示輸入帳號密碼**：
- 用戶名：輸入您的 GitHub 用戶名
- 密碼：**不要輸入 GitHub 密碼**，需要輸入 Personal Access Token

### 如何獲取 Personal Access Token？

1. 訪問：https://github.com/settings/tokens
2. 點擊 **"Generate new token"** → **"Generate new token (classic)"**
3. 填寫：
   - **Note**: `Vercel Deployment`（隨便填，用來識別）
   - **Expiration**: 選擇一個期限（建議 90 days 或 No expiration）
   - **勾選 `repo`**（會自動勾選所有子選項）
4. 滾動到底部，點擊 **"Generate token"**
5. **立即複製 token**（只會顯示一次！）
6. 在 CMD 中貼上這個 token 作為密碼

## ⚠️ 常見錯誤解決

### 錯誤 1：'git' 不是內部或外部命令
**解決**：需要安裝 Git
- 下載：https://git-scm.com/download/win
- 安裝後重新開啟 CMD

### 錯誤 2：路徑找不到
**解決**：檢查路徑是否正確，或使用 `cd` 命令逐步進入資料夾

### 錯誤 3：remote origin already exists
**解決**：執行以下命令移除舊的連接，然後重新執行步驟 5
```bash
git remote remove origin
```

### 錯誤 4：Authentication failed
**解決**：使用 Personal Access Token 而不是密碼

## 💡 小技巧

1. **使用 Tab 鍵自動補全**：輸入部分路徑後按 Tab 可以自動補全
2. **複製貼上**：在 CMD 中，右鍵可以貼上（或按 `Ctrl + V`）
3. **查看歷史命令**：按上下箭頭鍵可以查看之前輸入的命令

