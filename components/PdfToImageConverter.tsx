import React, { useState, useRef, useEffect } from 'react';
import pdfjsLib, { verifyWorker } from '../utils/pdfjsConfig';
import { Upload, FileCheck, Image as ImageIcon, Download, RefreshCw, Sliders, Ruler, Settings } from 'lucide-react';
import { getMaterialConfig } from '../utils/materialConfig';
import MaterialSettings from './MaterialSettings';
import { processImageForPrint } from '../utils/imageProcessor';

interface PagePreview {
  pageNumber: number;
  originalWidth: number;
  originalHeight: number;
  originalWidthMm: number;
  originalHeightMm: number;
  thumbnail: string;
  blob: Blob | null;
  outputWidthPx: number;
  outputHeightPx: number;
  outputMmW: number;
  outputMmH: number;
}

const PdfToImageConverter: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [pages, setPages] = useState<PagePreview[]>([]);
  const [dpi, setDpi] = useState(600); // 渲染 DPI，設定為 600 以達到最高品質
  const [outputDpi, setOutputDpi] = useState(600); // 輸出 DPI，提高到 600 以達到更高清晰度
  const [useAdvancedProcessing, setUseAdvancedProcessing] = useState(true); // 啟用高級圖像處理（銳化和對比度增強）
  const [outputFormat, setOutputFormat] = useState<'jpg' | 'png'>('png'); // 輸出格式，預設 PNG（無損）
  const [jpgQuality, setJpgQuality] = useState(0.98); // JPG 品質（當選擇 JPG 時使用）
  const [shortEdgeMm, setShortEdgeMm] = useState<number | null>(null); // 短邊目標尺寸（mm）
  const [originalSize, setOriginalSize] = useState<{ width: number; height: number } | null>(null); // 原始尺寸（mm）
  const [material, setMaterial] = useState<string>(''); // 材質
  const [quantity, setQuantity] = useState<string>(''); // 數量
  const [showMaterialSettings, setShowMaterialSettings] = useState(false); // 顯示材質設定
  
  // 注意：由於 JPG 格式不包含 DPI 元數據，圖像查看器會使用默認 DPI（通常是 72）來計算物理尺寸
  // 因此，我們需要根據實際查看器使用的 DPI 來調整像素尺寸
  // 這裡使用 72 DPI 作為標準，因為這是大多數系統的默認值
  const displayDpi = 72; // 圖像查看器使用的 DPI
  
  // 從配置讀取材質選項
  const [materialOptions, setMaterialOptions] = useState<string[]>(getMaterialConfig().materials);
  
  // 監聽 localStorage 變化（當材質設定更新時）
  useEffect(() => {
    const handleStorageChange = () => {
      setMaterialOptions(getMaterialConfig().materials);
    };
    
    // 監聽 storage 事件（跨標籤頁同步）
    window.addEventListener('storage', handleStorageChange);
    
    // 定期檢查（同標籤頁更新）
    const interval = setInterval(() => {
      const currentConfig = getMaterialConfig();
      if (JSON.stringify(currentConfig.materials) !== JSON.stringify(materialOptions)) {
        setMaterialOptions(currentConfig.materials);
      }
    }, 500);
    
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      clearInterval(interval);
    };
  }, [materialOptions]);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [workerReady, setWorkerReady] = useState(false);

  useEffect(() => {
    // 驗證 worker 是否可用
    verifyWorker().then(setWorkerReady).catch(() => setWorkerReady(false));
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      setPages([]);
      
      // 立即獲取檔案尺寸
      if (selectedFile.type.startsWith('image/')) {
        // 圖片文件：讀取圖片尺寸
        const img = new Image();
        const url = URL.createObjectURL(selectedFile);
        img.onload = () => {
          // 使用 outputDpi 計算實際尺寸（與 PDF 處理保持一致）
          const widthMm = (img.width / outputDpi) * 25.4;
          const heightMm = (img.height / outputDpi) * 25.4;
          setOriginalSize({ width: widthMm, height: heightMm });
          URL.revokeObjectURL(url);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
        };
        img.src = url;
      } else if (selectedFile.type === 'application/pdf') {
        // PDF 文件：讀取第一頁尺寸
        if (!workerReady) {
          // 如果 worker 還沒準備好，等待一下
          setTimeout(() => handleFileChange(e), 500);
          return;
        }
        try {
          const arrayBuffer = await selectedFile.arrayBuffer();
          const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
          const firstPage = await pdf.getPage(1);
          const viewport = firstPage.getViewport({ scale: 1 });
          const widthMm = (viewport.width / 72) * 25.4;
          const heightMm = (viewport.height / 72) * 25.4;
          setOriginalSize({ width: widthMm, height: heightMm });
        } catch (error) {
          console.error('讀取 PDF 尺寸失敗:', error);
        }
      }
    }
  };

  // 計算調整後的尺寸（根據短邊設定）
  const calculateAdjustedSize = (originalWidthMm: number, originalHeightMm: number, targetShortEdgeMm: number | null) => {
    if (!targetShortEdgeMm || targetShortEdgeMm <= 0) {
      return { widthMm: originalWidthMm, heightMm: originalHeightMm };
    }

    // 判斷短邊是寬還是高
    const shortEdge = Math.min(originalWidthMm, originalHeightMm);
    const longEdge = Math.max(originalWidthMm, originalHeightMm);
    const isWidthShort = originalWidthMm < originalHeightMm;
    
    // 計算比例
    const scale = targetShortEdgeMm / shortEdge;
    const newLongEdge = longEdge * scale;
    
    return isWidthShort
      ? { widthMm: targetShortEdgeMm, heightMm: newLongEdge }
      : { widthMm: newLongEdge, heightMm: targetShortEdgeMm };
  };

  // 處理圖片文件（PNG/JPG）
  const processImage = async (imageFile: File) => {
    setIsProcessing(true);
    setProgress(0);
    const newPages: PagePreview[] = [];
    
    try {
      const img = new Image();
      const url = URL.createObjectURL(imageFile);
      
      await new Promise<void>((resolve, reject) => {
        img.onload = async () => {
          try {
            // 計算原始尺寸（mm）
            // 使用 outputDpi 計算實際尺寸（與 PDF 處理保持一致）
            const originalWidthMm = (img.width / outputDpi) * 25.4;
            const originalHeightMm = (img.height / outputDpi) * 25.4;
            
            // 計算調整後的尺寸
            const adjustedSize = calculateAdjustedSize(originalWidthMm, originalHeightMm, shortEdgeMm);
            
            // 計算目標像素尺寸
            // 使用 outputDpi 計算目標像素尺寸（與 PDF 處理保持一致）
            const targetWidthPx = Math.round((adjustedSize.widthMm / 25.4) * outputDpi);
            const targetHeightPx = Math.round((adjustedSize.heightMm / 25.4) * outputDpi);
            
            // 創建 canvas
            const canvas = document.createElement('canvas');
            canvas.width = targetWidthPx;
            canvas.height = targetHeightPx;
            
            // 使用標準 context（保留 alpha，但確保填充白色背景）
            const context = canvas.getContext('2d');
            if (!context) {
              reject(new Error('無法獲取 canvas context'));
              return;
            }
            
            // 填充白色背景
            context.fillStyle = '#ffffff';
            context.fillRect(0, 0, canvas.width, canvas.height);
            
            // 使用高級圖像處理進行縮放和後處理
            let finalCanvas = canvas;
            
            if (useAdvancedProcessing && (img.width !== targetWidthPx || img.height !== targetHeightPx)) {
              // 使用高級圖像處理：多步驟縮放 + 銳化 + 對比度增強
              try {
                // 創建臨時 canvas 用於初始縮放
                const tempCanvas = document.createElement('canvas');
                tempCanvas.width = img.width;
                tempCanvas.height = img.height;
                // 使用標準 context（保留 alpha，但確保填充白色背景）
                const tempCtx = tempCanvas.getContext('2d');
                
                if (tempCtx) {
                  tempCtx.fillStyle = '#ffffff';
                  tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
                  tempCtx.drawImage(img, 0, 0);
                  
                  // 使用高級處理函數
                  const processedCanvas = await processImageForPrint(
                    tempCanvas,
                    targetWidthPx,
                    targetHeightPx,
                    {
                      sharpen: true,
                      sharpenStrength: 0.6,
                      enhanceContrast: true,
                      contrastFactor: 1.08
                    }
                  );
                  
                  // 將處理後的圖像繪製到最終 canvas
                  context.drawImage(processedCanvas, 0, 0);
                  finalCanvas = canvas;
                } else {
                  // 降級到標準縮放
                  context.imageSmoothingEnabled = true;
                  context.imageSmoothingQuality = 'high';
                  context.drawImage(img, 0, 0, targetWidthPx, targetHeightPx);
                }
              } catch (processError) {
                console.warn('高級處理失敗，使用標準縮放:', processError);
                // 降級到標準縮放
                context.imageSmoothingEnabled = true;
                context.imageSmoothingQuality = 'high';
                context.drawImage(img, 0, 0, targetWidthPx, targetHeightPx);
              }
            } else {
              // 標準處理
              context.imageSmoothingEnabled = true;
              context.imageSmoothingQuality = 'high';
              
              if (img.width !== targetWidthPx || img.height !== targetHeightPx) {
              // 如果圖片需要縮放，使用超採樣技術以提高清晰度
              const tempCanvas = document.createElement('canvas');
              const oversampleFactor = 2; // 2x 超採樣
              tempCanvas.width = Math.ceil(targetWidthPx * oversampleFactor);
              tempCanvas.height = Math.ceil(targetHeightPx * oversampleFactor);
              const tempCtx = tempCanvas.getContext('2d');
              
              if (tempCtx) {
                tempCtx.fillStyle = '#ffffff';
                tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
                tempCtx.imageSmoothingEnabled = true;
                tempCtx.imageSmoothingQuality = 'high';
                tempCtx.drawImage(img, 0, 0, tempCanvas.width, tempCanvas.height);
                context.drawImage(tempCanvas, 0, 0, tempCanvas.width, tempCanvas.height, 0, 0, targetWidthPx, targetHeightPx);
              } else {
                context.drawImage(img, 0, 0, targetWidthPx, targetHeightPx);
              }
              } else {
                context.drawImage(img, 0, 0, img.width, img.height);
              }
            }
            
            // 根據選擇的格式生成 blob
            // PNG 使用 toDataURL 方法（更可靠），JPG 使用 toBlob
            if (outputFormat === 'png') {
              // PNG 使用 toDataURL 轉換
              try {
                const dataURL = finalCanvas.toDataURL('image/png');
                const response = await fetch(dataURL);
                const blob = await response.blob();
                
                // 創建縮圖
                const thumbCanvas = document.createElement('canvas');
                const thumbScale = 0.2;
                thumbCanvas.width = img.width * thumbScale;
                thumbCanvas.height = img.height * thumbScale;
                const thumbCtx = thumbCanvas.getContext('2d');
                if (thumbCtx) {
                  thumbCtx.imageSmoothingEnabled = true;
                  thumbCtx.imageSmoothingQuality = 'high';
                  thumbCtx.drawImage(img, 0, 0, thumbCanvas.width, thumbCanvas.height);
                }
                
                newPages.push({
                  pageNumber: 1,
                  originalWidth: img.width,
                  originalHeight: img.height,
                  originalWidthMm: originalWidthMm,
                  originalHeightMm: originalHeightMm,
                  thumbnail: thumbCanvas.toDataURL('image/jpeg', 0.85),
                  blob: blob,
                  outputWidthPx: finalCanvas.width,
                  outputHeightPx: finalCanvas.height,
                  outputMmW: Math.round((finalCanvas.width / outputDpi) * 25.4 * 10) / 10,
                  outputMmH: Math.round((finalCanvas.height / outputDpi) * 25.4 * 10) / 10
                });
                
                setPages(newPages);
                setProgress(100);
                URL.revokeObjectURL(url);
                resolve();
              } catch (pngError) {
                console.warn('PNG toDataURL 失敗，使用 toBlob:', pngError);
                // 降級使用 toBlob
                finalCanvas.toBlob((blob) => {
                  if (!blob) {
                    reject(new Error('無法生成 blob'));
                    return;
                  }
                  
                  // 創建縮圖
                  const thumbCanvas = document.createElement('canvas');
                  const thumbScale = 0.2;
                  thumbCanvas.width = img.width * thumbScale;
                  thumbCanvas.height = img.height * thumbScale;
                  const thumbCtx = thumbCanvas.getContext('2d');
                  if (thumbCtx) {
                    thumbCtx.imageSmoothingEnabled = true;
                    thumbCtx.imageSmoothingQuality = 'high';
                    thumbCtx.drawImage(img, 0, 0, thumbCanvas.width, thumbCanvas.height);
                  }
                  
                  newPages.push({
                    pageNumber: 1,
                    originalWidth: img.width,
                    originalHeight: img.height,
                    originalWidthMm: originalWidthMm,
                    originalHeightMm: originalHeightMm,
                    thumbnail: thumbCanvas.toDataURL('image/jpeg', 0.85),
                    blob: blob,
                    outputWidthPx: finalCanvas.width,
                    outputHeightPx: finalCanvas.height,
                    outputMmW: Math.round((finalCanvas.width / outputDpi) * 25.4 * 10) / 10,
                    outputMmH: Math.round((finalCanvas.height / outputDpi) * 25.4 * 10) / 10
                  });
                  
                  setPages(newPages);
                  setProgress(100);
                  URL.revokeObjectURL(url);
                  resolve();
                }, 'image/png');
              }
            } else {
              // JPG 使用 toBlob
              finalCanvas.toBlob((blob) => {
                if (!blob) {
                  reject(new Error('無法生成 blob'));
                  return;
                }
                
                // 創建縮圖
                const thumbCanvas = document.createElement('canvas');
                const thumbScale = 0.2;
                thumbCanvas.width = img.width * thumbScale;
                thumbCanvas.height = img.height * thumbScale;
                const thumbCtx = thumbCanvas.getContext('2d');
                if (thumbCtx) {
                  thumbCtx.imageSmoothingEnabled = true;
                  thumbCtx.imageSmoothingQuality = 'high';
                  thumbCtx.drawImage(img, 0, 0, thumbCanvas.width, thumbCanvas.height);
                }
                
                newPages.push({
                  pageNumber: 1,
                  originalWidth: img.width,
                  originalHeight: img.height,
                  originalWidthMm: originalWidthMm,
                  originalHeightMm: originalHeightMm,
                  thumbnail: thumbCanvas.toDataURL('image/jpeg', 0.85),
                  blob: blob,
                  outputWidthPx: finalCanvas.width,
                  outputHeightPx: finalCanvas.height,
                  outputMmW: Math.round((finalCanvas.width / outputDpi) * 25.4 * 10) / 10,
                  outputMmH: Math.round((finalCanvas.height / outputDpi) * 25.4 * 10) / 10
                });
                
                setPages(newPages);
                setProgress(100);
                URL.revokeObjectURL(url);
                resolve();
              }, 'image/jpeg', jpgQuality);
            }
          } catch (error) {
            URL.revokeObjectURL(url);
            reject(error);
          }
        };
        
        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error('無法載入圖片'));
        };
        
        img.src = url;
      });
    } catch (error) {
      console.error('圖片轉換錯誤:', error);
      const errorMessage = error instanceof Error ? error.message : '未知錯誤';
      alert(`處理失敗: ${errorMessage}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const processPdf = async (useOriginalSize: boolean = false) => {
    if (!file) return;
    
    // 如果是圖片文件，直接處理
    if (file.type.startsWith('image/')) {
      await processImage(file);
      return;
    }
    
    // PDF 文件處理
    if (!workerReady) {
      alert('PDF Worker 尚未準備就緒，請稍候再試');
      return;
    }
    setIsProcessing(true);
    setProgress(0);
    const newPages: PagePreview[] = [];
    
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const numPages = pdf.numPages;

      // 先獲取第一頁的原始尺寸
      const firstPage = await pdf.getPage(1);
      const firstViewport = firstPage.getViewport({ scale: 1 });
      const firstWidthMm = (firstViewport.width / 72) * 25.4;
      const firstHeightMm = (firstViewport.height / 72) * 25.4;
      setOriginalSize({ width: firstWidthMm, height: firstHeightMm });
      
      // 如果 useOriginalSize 為 true 或沒有設定短邊，使用原尺寸處理
      const shouldUseOriginalSize = useOriginalSize || !shortEdgeMm;

      for (let i = 1; i <= numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1 }); // 先獲取原始尺寸
        
        // 計算原始尺寸（mm）
        const originalWidthMm = (viewport.width / 72) * 25.4;
        const originalHeightMm = (viewport.height / 72) * 25.4;
        
        // 計算調整後的尺寸（如果使用原尺寸，直接使用原始尺寸）
        const adjustedSize = shouldUseOriginalSize 
          ? { widthMm: originalWidthMm, heightMm: originalHeightMm }
          : calculateAdjustedSize(originalWidthMm, originalHeightMm, shortEdgeMm);
        
        // 計算目標像素尺寸
        // 關鍵改進：使用更高的輸出 DPI（300）來計算目標像素尺寸
        // 即使 JPG 格式不包含 DPI 元數據，更高的像素密度也能顯著提高清晰度
        // 這類似於 Photoshop 的"高解析度"輸出模式
        // 公式：像素 = (mm / 25.4) × outputDpi
        const targetWidthPx = Math.round((adjustedSize.widthMm / 25.4) * outputDpi);
        const targetHeightPx = Math.round((adjustedSize.heightMm / 25.4) * outputDpi);
        
        // 但我們仍然使用高 DPI（300）來渲染，以確保圖像品質
        // 然後縮放到目標像素尺寸
        
        // 調試信息
        const outputDpiSize = `${((targetWidthPx / outputDpi) * 25.4).toFixed(2)} × ${((targetHeightPx / outputDpi) * 25.4).toFixed(2)} mm`;
        const viewerSize = `${((targetWidthPx / 72) * 25.4).toFixed(2)} × ${((targetHeightPx / 72) * 25.4).toFixed(2)} mm`;
        console.log(`頁面 ${i} 尺寸計算:`, {
          原始尺寸: `${originalWidthMm.toFixed(2)} × ${originalHeightMm.toFixed(2)} mm`,
          調整後尺寸: `${adjustedSize.widthMm.toFixed(2)} × ${adjustedSize.heightMm.toFixed(2)} mm`,
          目標像素: `${targetWidthPx} × ${targetHeightPx} px`,
          渲染DPI: dpi,
          輸出DPI: outputDpi,
          實際像素密度: `${(targetWidthPx / adjustedSize.widthMm * 25.4).toFixed(0)} DPI`,
          在輸出DPI下的尺寸: outputDpiSize,
          在72DPI下查看器顯示: `${viewerSize} (注意：JPG無DPI元數據，查看器會用72DPI計算)`
        });
        
        // 創建精確目標尺寸的 canvas
        const canvas = document.createElement('canvas');
        canvas.width = targetWidthPx;
        canvas.height = targetHeightPx;
        
        // 使用標準 context（保留 alpha，但我們會確保填充白色背景）
        const context = canvas.getContext('2d');
        if (!context) {
          console.error('無法獲取 canvas context');
          continue;
        }

        // 填充白色背景（重要：確保最終 canvas 有背景）
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);

        // 計算 PDF 頁面在渲染 DPI（600）下的原始像素尺寸（用於高品質渲染）
        // PDF 的 viewport 尺寸是基於 72 DPI 的點（points）
        const baseViewportScale1 = page.getViewport({ scale: 1 });
        const pdfWidthPxAtRenderDpi = (baseViewportScale1.width / 72) * dpi;
        const pdfHeightPxAtRenderDpi = (baseViewportScale1.height / 72) * dpi;
        
        // 計算在 outputDpi 下的原始像素尺寸（用於尺寸計算）
        const pdfWidthPxAtOutputDpi = (baseViewportScale1.width / 72) * outputDpi;
        const pdfHeightPxAtOutputDpi = (baseViewportScale1.height / 72) * outputDpi;
        
        // 計算縮放比例（基於 outputDpi 的目標尺寸）
        let scaleX: number;
        let scaleY: number;
        
        if (shortEdgeMm) {
          // 設定了短邊，分別計算 X 和 Y 的縮放以精確填充目標尺寸
          scaleX = targetWidthPx / pdfWidthPxAtOutputDpi;
          scaleY = targetHeightPx / pdfHeightPxAtOutputDpi;
        } else {
          // 沒有設定，使用等比例縮放（保持原始比例）
          const scale = Math.min(targetWidthPx / pdfWidthPxAtOutputDpi, targetHeightPx / pdfHeightPxAtOutputDpi);
          scaleX = scale;
          scaleY = scale;
        }
        
        // 計算 PDF 渲染的 viewport scale（相對於 72 DPI）
        // 使用超採樣技術：以 2x 解析度渲染後再縮放，以達到接近 Photoshop 的品質
        const maxScale = Math.max(scaleX, scaleY);
        
        // 檢查 canvas 尺寸是否過大（瀏覽器限制，通常最大 16384px）
        // 先計算無超採樣的尺寸，確保基礎尺寸在範圍內
        const baseScale = (maxScale * dpi) / 72;
        const baseViewport = page.getViewport({ scale: baseScale });
        const maxCanvasSize = 16384;
        
        // 根據基礎尺寸決定是否使用超採樣
        let actualViewport = baseViewport;
        let useOversampling = false;
        
        // 智能超採樣策略：在允許的範圍內最大化品質
        // 如果基礎尺寸已經很大（超過最大尺寸的 60%），不使用超採樣
        if (baseViewport.width > maxCanvasSize * 0.6 || baseViewport.height > maxCanvasSize * 0.6) {
          console.warn(`頁面 ${i} 基礎 canvas 尺寸較大 (${Math.ceil(baseViewport.width)}x${Math.ceil(baseViewport.height)})，不使用超採樣`);
          useOversampling = false;
        } else {
          // 嘗試使用 2x 超採樣（最高品質）
          let oversampleFactor = 2.0;
          let bestViewport = baseViewport;
          let bestOversampling = false;
          
          // 從 2x 開始嘗試，如果太大就降低
          for (let factor = 2.0; factor >= 1.0; factor -= 0.25) {
            const pdfScale = (maxScale * dpi * factor) / 72;
            const renderViewport = page.getViewport({ scale: pdfScale });
            
            if (renderViewport.width <= maxCanvasSize && renderViewport.height <= maxCanvasSize) {
              bestViewport = renderViewport;
              bestOversampling = true;
              oversampleFactor = factor;
              break;
            }
          }
          
          if (bestOversampling) {
            actualViewport = bestViewport;
            useOversampling = true;
            console.log(`頁面 ${i} 使用 ${oversampleFactor.toFixed(2)}x 超採樣渲染: ${Math.ceil(actualViewport.width)}x${Math.ceil(actualViewport.height)}`);
          } else {
            console.warn(`頁面 ${i} 所有超採樣倍數都過大，使用無超採樣渲染`);
            useOversampling = false;
          }
        }
        
        // 創建臨時 canvas 用於超採樣高品質渲染
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = Math.ceil(actualViewport.width);
        tempCanvas.height = Math.ceil(actualViewport.height);
        
        // 檢查最終尺寸
        if (tempCanvas.width === 0 || tempCanvas.height === 0) {
          console.error(`頁面 ${i} canvas 尺寸為 0，跳過`);
          continue;
        }
        
        // 使用標準 context（保留 alpha，但確保填充白色背景）
        const tempCtx = tempCanvas.getContext('2d');
        
        if (!tempCtx) {
          console.error('無法獲取臨時 canvas context');
          continue;
        }
        
        // 填充白色背景
        tempCtx.fillStyle = '#ffffff';
        tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
        
        // 設定最高品質渲染選項
        tempCtx.imageSmoothingEnabled = true;
        tempCtx.imageSmoothingQuality = 'high';
        
        // 渲染 PDF 頁面到臨時 canvas（高解析度）
        let renderSuccess = false;
        try {
          const renderTask = page.render({ 
            canvasContext: tempCtx, 
            viewport: actualViewport,
            // @ts-ignore
            canvas: tempCanvas
          });
          await renderTask.promise;
          
          renderSuccess = true;
          console.log(`頁面 ${i} PDF 渲染成功，臨時 canvas: ${tempCanvas.width}x${tempCanvas.height}`);
        } catch (renderError) {
          console.error(`頁面 ${i} PDF 渲染失敗:`, renderError);
          // 不直接 continue，嘗試使用較低解析度渲染
          try {
            // 降級：使用較低解析度重新渲染（不使用超採樣）
            const fallbackScale = (maxScale * dpi) / 72;
            const fallbackViewport = page.getViewport({ scale: fallbackScale });
            tempCanvas.width = Math.ceil(fallbackViewport.width);
            tempCanvas.height = Math.ceil(fallbackViewport.height);
            
            if (tempCanvas.width === 0 || tempCanvas.height === 0) {
              console.error(`頁面 ${i} 降級 canvas 尺寸為 0，跳過`);
              continue;
            }
            
            tempCtx.fillStyle = '#ffffff';
            tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
            
            const fallbackTask = page.render({ 
              canvasContext: tempCtx, 
              viewport: fallbackViewport,
              // @ts-ignore
              canvas: tempCanvas
            });
            await fallbackTask.promise;
            
            renderSuccess = true;
            console.log(`頁面 ${i} 使用降級渲染成功`);
          } catch (fallbackError) {
            console.error(`頁面 ${i} 降級渲染也失敗:`, fallbackError);
            continue; // 如果降級也失敗，跳過此頁
          }
        }
        
        // 只有渲染成功才進行縮放
        if (!renderSuccess) {
          console.error(`頁面 ${i} 渲染失敗，跳過`);
          continue;
        }
        
        // 使用高級圖像處理進行縮放和後處理
        if (tempCanvas.width > 0 && tempCanvas.height > 0 && targetWidthPx > 0 && targetHeightPx > 0) {
          if (useAdvancedProcessing) {
            // 使用高級圖像處理：多步驟縮放 + 銳化 + 對比度增強
            try {
              const processedCanvas = await processImageForPrint(
                tempCanvas,
                targetWidthPx,
                targetHeightPx,
                {
                  sharpen: true,
                  sharpenStrength: 0.6, // 提高銳化強度以達到更接近 Photoshop 的效果
                  enhanceContrast: true,
                  contrastFactor: 1.08 // 稍微提高對比度增強
                }
              );
              
              // 驗證處理後的 canvas 是否有內容
              if (processedCanvas.width === 0 || processedCanvas.height === 0) {
                throw new Error('處理後的 canvas 尺寸為 0');
              }
              
              // 確保最終 canvas 背景是白色（再次填充以防萬一）
              context.fillStyle = '#ffffff';
              context.fillRect(0, 0, canvas.width, canvas.height);
              
              // 將處理後的圖像繪製到最終 canvas（確保指定尺寸）
              context.drawImage(processedCanvas, 0, 0, processedCanvas.width, processedCanvas.height);
              
              console.log(`頁面 ${i} 高級處理完成: ${tempCanvas.width}x${tempCanvas.height} -> ${targetWidthPx}x${targetHeightPx}`);
            } catch (processError) {
              console.warn(`頁面 ${i} 高級處理失敗，使用標準縮放:`, processError);
              // 降級到標準縮放
              context.imageSmoothingEnabled = true;
              context.imageSmoothingQuality = 'high';
              context.drawImage(
                tempCanvas, 
                0, 0, tempCanvas.width, tempCanvas.height,
                0, 0, targetWidthPx, targetHeightPx
              );
            }
          } else {
            // 標準縮放
            context.imageSmoothingEnabled = true;
            context.imageSmoothingQuality = 'high';
            context.drawImage(
              tempCanvas, 
              0, 0, tempCanvas.width, tempCanvas.height,
              0, 0, targetWidthPx, targetHeightPx
            );
            
            console.log(`頁面 ${i} 標準縮放完成: ${tempCanvas.width}x${tempCanvas.height} -> ${targetWidthPx}x${targetHeightPx}`);
          }
        } else {
          console.error(`頁面 ${i} canvas 尺寸無效: tempCanvas=${tempCanvas.width}x${tempCanvas.height}, target=${targetWidthPx}x${targetHeightPx}`);
          continue;
        }
        
        // 驗證 canvas 尺寸
        console.log(`頁面 ${i} Canvas 尺寸驗證:`, {
          canvas寬度: canvas.width,
          canvas高度: canvas.height,
          目標寬度: targetWidthPx,
          目標高度: targetHeightPx,
          計算的mm寬度: ((canvas.width / dpi) * 25.4).toFixed(2),
          計算的mm高度: ((canvas.height / dpi) * 25.4).toFixed(2)
        });
        
        // 驗證 canvas 是否有內容（檢查像素數據）
        try {
          const imageData = context.getImageData(0, 0, Math.min(canvas.width, 100), Math.min(canvas.height, 100));
          const data = imageData.data;
          let hasContent = false;
          // 檢查前100x100像素區域是否全是白色（255,255,255）
          for (let i = 0; i < data.length; i += 4) {
            if (data[i] !== 255 || data[i + 1] !== 255 || data[i + 2] !== 255) {
              hasContent = true;
              break;
            }
          }
          console.log(`頁面 ${i} Canvas 內容檢查: ${hasContent ? '有內容' : '可能只有白色背景'}`);
        } catch (checkError) {
          console.warn(`頁面 ${i} Canvas 內容檢查失敗:`, checkError);
        }
        
        // 根據選擇的格式生成 blob
        // PNG 格式：使用 toDataURL 轉換為 Blob 以確保更好的兼容性
        // JPG 格式：使用 toBlob
        let rawBlob: Blob | null = null;
        
        if (outputFormat === 'png') {
          // 使用 toDataURL 方法生成 PNG（更可靠）
          try {
            const dataURL = canvas.toDataURL('image/png');
            const response = await fetch(dataURL);
            rawBlob = await response.blob();
            console.log(`頁面 ${i} PNG blob 生成成功，大小: ${(rawBlob.size / 1024).toFixed(2)} KB`);
          } catch (pngError) {
            console.error(`頁面 ${i} PNG 生成失敗，降級使用 toBlob:`, pngError);
            // 降級使用 toBlob
            rawBlob = await new Promise<Blob | null>((resolve) => {
              canvas.toBlob((blob) => {
                resolve(blob);
              }, 'image/png');
            });
          }
        } else {
          // JPG 格式使用 toBlob
          rawBlob = await new Promise<Blob | null>((resolve) => {
            canvas.toBlob((blob) => {
              resolve(blob);
            }, 'image/jpeg', jpgQuality);
          });
        }
        
        if (!rawBlob) {
          console.error(`頁面 ${i} 無法生成 blob`);
          continue;
        }

        const thumbViewport = page.getViewport({ scale: 0.2 });
        const thumbCanvas = document.createElement('canvas');
        thumbCanvas.width = thumbViewport.width;
        thumbCanvas.height = thumbViewport.height;
        const thumbCtx = thumbCanvas.getContext('2d');
        if (thumbCtx) {
            thumbCtx.fillStyle = '#ffffff';
            thumbCtx.fillRect(0, 0, thumbCanvas.width, thumbCanvas.height);
            await page.render({ 
              canvasContext: thumbCtx, 
              viewport: thumbViewport,
              // @ts-ignore
              canvas: thumbCanvas
            }).promise;
        }

        // 計算實際輸出尺寸（mm）- 基於 canvas 的實際像素尺寸和 outputDpi
        // 注意：由於 JPG 沒有 DPI 元數據，查看器會使用默認 DPI（通常是 72）來計算
        // 但我們使用 outputDpi (300) 來計算實際尺寸，這樣在 Photoshop 中設置正確 DPI 時尺寸是對的
        const actualOutputWidthMm = (canvas.width / outputDpi) * 25.4;
        const actualOutputHeightMm = (canvas.height / outputDpi) * 25.4;
        
        // 計算在 72 DPI 下查看器會顯示的尺寸（僅供參考）
        const viewerWidthMm = (canvas.width / 72) * 25.4;
        const viewerHeightMm = (canvas.height / 72) * 25.4;
        
        console.log(`頁面 ${i} 最終輸出尺寸:`, {
          像素: `${canvas.width} × ${canvas.height} px`,
          在輸出DPI下的毫米: `${actualOutputWidthMm.toFixed(2)} × ${actualOutputHeightMm.toFixed(2)} mm (${outputDpi} DPI)`,
          預期毫米: `${adjustedSize.widthMm.toFixed(2)} × ${adjustedSize.heightMm.toFixed(2)} mm`,
          匹配: Math.abs(actualOutputWidthMm - adjustedSize.widthMm) < 1 && Math.abs(actualOutputHeightMm - adjustedSize.heightMm) < 1 ? '✓' : '✗',
          在72DPI下查看器顯示: `${viewerWidthMm.toFixed(2)} × ${viewerHeightMm.toFixed(2)} mm (查看器會用72DPI計算)`
        });

        newPages.push({
          pageNumber: i,
          originalWidth: viewport.width,
          originalHeight: viewport.height,
          originalWidthMm: originalWidthMm,
          originalHeightMm: originalHeightMm,
          thumbnail: thumbCanvas.toDataURL('image/jpeg', 0.7),
          blob: rawBlob,
          outputWidthPx: canvas.width,
          outputHeightPx: canvas.height,
          outputMmW: Math.round(actualOutputWidthMm * 10) / 10,
          outputMmH: Math.round(actualOutputHeightMm * 10) / 10
        });

        setProgress(Math.round((i / numPages) * 100));
      }
      setPages(newPages);
    } catch (error) {
      console.error('PDF 轉換錯誤:', error);
      const errorMessage = error instanceof Error ? error.message : '未知錯誤';
      alert(`處理失敗: ${errorMessage}\n\n請檢查：\n1. PDF 檔案是否損壞\n2. 檔案是否受密碼保護\n3. 瀏覽器控制台是否有更多錯誤訊息`);
    } finally {
      setIsProcessing(false);
    }
  };

  // 生成檔名：檔名_材質_尺寸_數量
  const generateFileName = (pageNum: number, outputWidthMm: number, outputHeightMm: number): string => {
    const baseName = file ? file.name.replace(/\.[^/.]+$/, '') : 'image';
    const parts: string[] = [baseName];
    
    // 添加材質
    if (material) {
      parts.push(material);
    }
    
    // 添加尺寸（使用實際轉存尺寸）
    parts.push(`${Math.round(outputWidthMm)}x${Math.round(outputHeightMm)}mm`);
    
    // 添加數量（格式：X張）
    if (quantity) {
      parts.push(`${quantity}張`);
    }
    
    // 如果是多頁 PDF，添加頁碼
    if (pages.length > 1) {
      parts.push(`P${pageNum}`);
    }
    
    const extension = outputFormat === 'png' ? '.png' : '.jpg';
    return parts.join('_') + extension;
  };

  const downloadImage = (blob: Blob | null, pageNum: number, outputWidthMm: number, outputHeightMm: number) => {
    if (!blob) {
      alert('無法下載：檔案資料不存在');
      return;
    }
    try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
      a.download = generateFileName(pageNum, outputWidthMm, outputHeightMm);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
      // 清理 URL 物件
      setTimeout(() => URL.revokeObjectURL(url), 100);
    } catch (error) {
      console.error('下載失敗:', error);
      alert('下載失敗，請重試');
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="bg-white/80 backdrop-blur-sm rounded-3xl border border-[#e8e6e0] p-12 shadow-sm relative overflow-hidden">
        {/* 標題區域 */}
        <div className="flex items-center gap-4 mb-10 pb-6 border-b border-[#e8e6e0]">
          <div className="p-3 bg-[#fef7ed] rounded-2xl">
            <div className="w-6 h-6 rounded-xl bg-[#fed7aa] flex items-center justify-center">
              <ImageIcon className="w-4 h-4 text-[#d97706]" />
            </div>
          </div>
          <h3 className="text-xl font-semibold text-[#2d2d2d]">PDF 轉圖片高清轉換器</h3>
        </div>

        {/* 檔案上傳區域 */}
        <div className="mb-10">
          <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="application/pdf,image/png,image/jpeg,image/jpg" className="hidden" />
          <button onClick={() => fileInputRef.current?.click()} className="w-full px-8 py-6 border-2 border-dashed border-[#d4d4d4] rounded-2xl hover:border-[#d97706] hover:bg-[#fef7ed]/50 transition-all font-medium flex items-center justify-center gap-4 text-[#6b6b6b] bg-white/50">
            <FileCheck className="w-7 h-7 text-[#d97706]" /> {file ? file.name : '點擊上傳 PDF/圖片'}
           </button>
        </div>

        {/* 品質設定區域 */}
        {file && (
          <div className="mb-10 p-6 bg-[#fef7ed]/30 rounded-2xl border border-[#fed7aa]/30">
            <div className="flex items-center gap-2 mb-4">
              <Sliders className="w-4 h-4 text-[#d97706]" />
              <label className="text-[10px] font-medium text-[#8a8a8a] uppercase tracking-widest">● 品質設定（提升解析度選項）</label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* 輸出格式 */}
              <div>
                <label className="text-xs font-medium text-[#6b6b6b] mb-2 block">輸出格式</label>
                <select 
                  value={outputFormat} 
                  onChange={(e) => setOutputFormat(e.target.value as 'jpg' | 'png')}
                  className="w-full bg-white border border-[#e8e6e0] rounded-xl p-3 text-sm font-medium text-[#2d2d2d] focus:ring-2 focus:ring-[#fed7aa]/30"
                >
                  <option value="png">PNG（無損，最高品質）</option>
                  <option value="jpg">JPG（檔案較小）</option>
                </select>
                <div className="mt-1 text-[10px] text-[#8a8a8a]">
                  {outputFormat === 'png' ? '推薦：無損壓縮，解析度最佳' : '檔案較小但品質略低'}
                </div>
              </div>

              {/* 輸出 DPI */}
              <div>
                <label className="text-xs font-medium text-[#6b6b6b] mb-2 block">輸出 DPI（解析度）</label>
                <select 
                  value={outputDpi} 
                  onChange={(e) => setOutputDpi(parseInt(e.target.value))}
                  className="w-full bg-white border border-[#e8e6e0] rounded-xl p-3 text-sm font-medium text-[#2d2d2d] focus:ring-2 focus:ring-[#fed7aa]/30"
                >
                  <option value="300">300 DPI（標準）</option>
                  <option value="600">600 DPI（高解析度，推薦）</option>
                  <option value="1200">1200 DPI（超高解析度）</option>
                </select>
                <div className="mt-1 text-[10px] text-[#8a8a8a]">
                  數值越高，解析度越好，檔案越大
                </div>
              </div>

              {/* JPG 品質（僅在選擇 JPG 時顯示） */}
              {outputFormat === 'jpg' && (
                <div>
                  <label className="text-xs font-medium text-[#6b6b6b] mb-2 block">JPG 品質</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min="0.5"
                      max="1"
                      step="0.01"
                      value={jpgQuality}
                      onChange={(e) => setJpgQuality(parseFloat(e.target.value))}
                      className="flex-1"
                    />
                    <span className="text-sm font-bold text-[#2d2d2d] min-w-[50px] text-right">
                      {Math.round(jpgQuality * 100)}%
                    </span>
                  </div>
                  <div className="mt-1 text-[10px] text-[#8a8a8a]">
                    建議 90% 以上以獲得最佳品質
                  </div>
                </div>
              )}

              {/* 高級處理開關 */}
              <div className={outputFormat === 'jpg' ? 'md:col-span-1' : 'md:col-span-2'}>
                <label className="text-xs font-medium text-[#6b6b6b] mb-2 block">高級圖像處理</label>
                <div className="flex items-center gap-3">
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useAdvancedProcessing}
                      onChange={(e) => setUseAdvancedProcessing(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[#fed7aa]/30 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#d97706]"></div>
                    <span className="ml-3 text-sm font-medium text-[#2d2d2d]">
                      {useAdvancedProcessing ? '已啟用（銳化+對比度）' : '已關閉'}
                    </span>
                  </label>
                </div>
                <div className="mt-1 text-[10px] text-[#8a8a8a]">
                  啟用後會進行銳化和對比度增強，提升清晰度
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 配置區域 - 兩列佈局 */}
        {file && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-14">
            {/* 左列：檔案資訊與尺寸調整 */}
            <div className="space-y-8">
              {/* 原始尺寸顯示 */}
              {originalSize && (
                <div>
                  <label className="text-[10px] font-medium text-[#8a8a8a] uppercase tracking-widest mb-4 block">● 原始尺寸</label>
                  <div className="w-full bg-[#f5f5f0] border-none rounded-3xl p-6 text-2xl font-bold text-[#2d2d2d] text-center">
                    {originalSize.width.toFixed(1)} × {originalSize.height.toFixed(1)} mm
                  </div>
                </div>
              )}

              {/* 尺寸調整設定 */}
              <div>
                <label className="text-[10px] font-medium text-[#8a8a8a] uppercase tracking-widest mb-4 block">● 調整尺寸（依短邊設定）</label>
                <div className="flex items-center gap-3">
                  <input
                    type="number"
                    value={shortEdgeMm || ''}
                    onChange={(e) => {
                      const value = e.target.value ? parseFloat(e.target.value) : null;
                      setShortEdgeMm(value);
                    }}
                    placeholder="短邊尺寸 (mm)"
                    min="1"
                    step="0.1"
                    className="flex-1 bg-[#f5f5f0] border-none rounded-3xl p-6 text-xl font-bold text-[#2d2d2d] focus:ring-4 focus:ring-[#fed7aa]/30"
                  />
                  <span className="text-sm text-[#6b6b6b] font-medium">mm</span>
                  {shortEdgeMm && (
                    <button
                      onClick={() => setShortEdgeMm(null)}
                      className="px-3 py-2 text-xs bg-[#f5f5f0] text-[#6b6b6b] rounded-lg hover:bg-[#e8e6e0] transition-colors"
                    >
                      清除
             </button>
           )}
        </div>
                {shortEdgeMm && originalSize && (
                  <div className="mt-2 text-xs text-[#6b6b6b]">
                    調整後尺寸: {(() => {
                      const adjusted = calculateAdjustedSize(originalSize.width, originalSize.height, shortEdgeMm);
                      return `${adjusted.widthMm.toFixed(1)} × ${adjusted.heightMm.toFixed(1)} mm`;
                    })()}
                  </div>
                )}
              </div>
            </div>

            {/* 右列：材質與數量 */}
            <div className="space-y-8">
              {/* 材質選擇 */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <label className="text-[10px] font-medium text-[#8a8a8a] uppercase tracking-widest">● 材質選擇</label>
                  <button
                    onClick={() => setShowMaterialSettings(true)}
                    className="px-3 py-1 text-xs bg-[#f5f5f0] text-[#6b6b6b] rounded-lg hover:bg-[#e8e6e0] transition-colors flex items-center gap-1"
                    title="管理材質選項"
                  >
                    <Settings className="w-3 h-3" /> 設定
                  </button>
                </div>
                <select 
                  value={material} 
                  onChange={(e) => setMaterial(e.target.value)}
                  className="w-full bg-[#f5f5f0] border-none rounded-3xl p-6 font-semibold text-[#2d2d2d] appearance-none cursor-pointer focus:ring-4 focus:ring-[#fed7aa]/30"
                >
                  <option value="">請選擇材質</option>
                  {materialOptions.map((mat) => (
                    <option key={mat} value={mat}>{mat}</option>
                  ))}
                </select>
              </div>

              {/* 數量輸入 */}
              <div>
                <label className="text-[10px] font-medium text-[#8a8a8a] uppercase tracking-widest mb-4 block">● 數量（可選）</label>
                <input
                  type="text"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="例如：100"
                  className="w-full bg-[#f5f5f0] border-none rounded-3xl p-6 text-xl font-bold text-[#2d2d2d] focus:ring-4 focus:ring-[#fed7aa]/30"
                />
                <div className="mt-2 text-xs text-[#8a8a8a]">
                  輸入數量後，檔名會顯示為「X張」格式
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 檔名預覽 */}
        {file && originalSize && (
          <div className="mt-8 p-4 bg-[#e8f0f5] rounded-2xl border border-[#b8d4e5]">
            <div className="text-xs font-medium text-[#2d2d2d] mb-1">檔名預覽：</div>
            <div className="text-sm text-[#6b6b6b] font-mono break-all">
              {generateFileName(1, originalSize.width, originalSize.height).replace(outputFormat === 'png' ? '.png' : '.jpg', '')}
              {shortEdgeMm && originalSize && (
                <span className="text-[#5b8fa3]">
                  {' → '}
                  {generateFileName(1, 
                    calculateAdjustedSize(originalSize.width, originalSize.height, shortEdgeMm).widthMm,
                    calculateAdjustedSize(originalSize.width, originalSize.height, shortEdgeMm).heightMm
                  ).replace(outputFormat === 'png' ? '.png' : '.jpg', '')}
                </span>
              )}
            </div>
          </div>
        )}

        {/* 轉換按鈕 */}
        {file && !isProcessing && (
          <div className="mt-10 flex flex-col gap-3">
            {/* 原尺寸轉存按鈕（僅 PDF） */}
            {file.type === 'application/pdf' && (
              <button 
                onClick={() => processPdf(true)} 
                className="w-full py-4 bg-[#2d2d2d] text-white rounded-2xl font-medium shadow-md hover:bg-[#1a1a1a] transition-all flex items-center justify-center gap-3"
              >
                <Download className="w-4 h-4" /> 原尺寸轉存 {outputFormat.toUpperCase()}
              </button>
            )}
            {/* 調整尺寸後轉存 */}
            <button 
              onClick={() => processPdf(false)} 
              className="w-full py-6 bg-[#2d2d2d] text-white rounded-2xl font-semibold shadow-md hover:bg-[#1a1a1a] transition-all flex items-center justify-center gap-3"
            >
              <RefreshCw className="w-5 h-5 text-[#fed7aa]" /> {shortEdgeMm ? '調整尺寸後轉存' : '產出影像'}
            </button>
          </div>
        )}

        {/* 處理進度 */}
        {isProcessing && (
          <div className="mt-10">
            <div className="flex justify-between text-[10px] font-semibold mb-3 text-[#d97706]"><span>正在處理...</span><span>{progress}%</span></div>
            <div className="w-full bg-[#f5f5f0] h-3 rounded-full overflow-hidden p-1"><div className="bg-[#d97706] h-full rounded-full transition-all duration-300" style={{ width: `${progress}%` }} /></div>
          </div>
        )}
      </div>

      {pages.length > 0 && (
        <div className="space-y-6">
          <div className="bg-white/80 backdrop-blur-sm rounded-2xl border border-[#e8e6e0] p-6 shadow-sm">
            <h4 className="text-lg font-semibold mb-4 flex items-center gap-2 text-[#2d2d2d]">
              <ImageIcon className="w-5 h-5 text-[#d97706]" /> 轉換結果
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
          {pages.map(p => (
                <div key={p.pageNumber} className="group bg-white/80 rounded-2xl border border-[#e8e6e0] overflow-hidden shadow-sm hover:shadow-md transition-all">
                  <div className="aspect-[1/1.4] bg-white relative overflow-hidden flex items-center justify-center">
                <img src={p.thumbnail} className="w-full h-full object-contain" alt={`Page ${p.pageNumber}`} />
                    <button onClick={() => downloadImage(p.blob, p.pageNumber, p.outputMmW, p.outputMmH)} className="absolute inset-0 bg-[#2d2d2d]/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white transition-opacity gap-3">
                  <Download className="w-6 h-6" />
                      <span className="text-xs font-medium">下載</span>
                </button>
              </div>
                  <div className="p-3 bg-white border-t border-[#e8e6e0]">
                    <div className="text-xs text-[#6b6b6b] space-y-1">
                      <div className="flex justify-between">
                        <span>頁碼:</span>
                        <span className="font-semibold text-[#2d2d2d]">第 {p.pageNumber} 頁</span>
                      </div>
                      <div className="flex justify-between">
                        <span>原始尺寸:</span>
                        <span className="font-medium">{p.originalWidthMm.toFixed(1)} × {p.originalHeightMm.toFixed(1)} mm</span>
                      </div>
                      <div className="flex justify-between">
                        <span>輸出尺寸:</span>
                        <span className="font-semibold text-[#d97706]">{p.outputMmW.toFixed(1)} × {p.outputMmH.toFixed(1)} mm</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 材質設定對話框 */}
      <MaterialSettings isOpen={showMaterialSettings} onClose={() => setShowMaterialSettings(false)} />
    </div>
  );
};

export default PdfToImageConverter;