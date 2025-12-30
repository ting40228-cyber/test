# 如何在 GitHub 網站上正確創建資料夾結構

## 問題
在 GitHub 網頁界面，**不能直接上傳資料夾**，但可以通過**文件名包含路徑**來創建資料夾結構。

## 正確的方法

### 方法 1：使用 GitHub Desktop（最簡單，推薦）

如果您已安裝 GitHub Desktop：
1. 開啟 GitHub Desktop
2. 如果還沒添加倉庫，點擊 **"File"** → **"Add Local Repository"**
3. 選擇您的專案資料夾：`D:\user\Desktop\影城數位印刷---專業-pdf-工具箱`
4. 如果提示需要初始化，點擊 **"create a repository"**
5. 在 GitHub Desktop 中，您會看到所有文件（包括資料夾結構）
6. 輸入 commit 訊息：`Add all project files with correct folder structure`
7. 點擊 **"Commit to main"**
8. 如果還沒發布，點擊 **"Publish repository"**，或點擊 **"Push origin"**

這樣 GitHub Desktop 會自動保持正確的資料夾結構！

### 方法 2：在 GitHub 網頁上逐個創建（較麻煩）

如果必須使用 GitHub 網頁：

#### 創建 components 資料夾：

1. 點擊 **"Add file"** → **"Create new file"**
2. **重要**：在文件名輸入框中，輸入：`components/PdfAnalyzer.tsx`
   - 輸入 `components/` 時，GitHub 會自動創建資料夾
3. 打開您本地的文件並複製內容
4. 貼到 GitHub 編輯器中
5. 點擊 **"Commit new file"**
6. 重複上述步驟，為每個文件創建：
   - `components/FlipbookViewer.tsx`
   - `components/PriceQuoter.tsx`
   - `components/PdfToImageConverter.tsx`
   - `components/PdfImposition.tsx`
   - `components/CloudSettings.tsx`
   - `components/MaterialSettings.tsx`

#### 創建 utils 資料夾：

同樣的方法，創建：
- `utils/pdfjsConfig.ts`
- `utils/imageProcessor.ts`
- `utils/materialConfig.ts`
- `utils/cloudConfig.ts`

#### 創建 public 資料夾：

- `public/logo.png`

## 推薦：使用 GitHub Desktop

**強烈建議使用 GitHub Desktop**，因為：
- ✅ 自動保持資料夾結構
- ✅ 一次上傳所有文件
- ✅ 不需要手動創建資料夾
- ✅ 更簡單快速

如果還沒安裝，可以：
1. 下載：https://desktop.github.com/
2. 安裝並登入
3. 按照上面的方法 1 操作

