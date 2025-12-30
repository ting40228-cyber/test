import React, { useState, useRef, useEffect } from 'react';
import pdfjsLib, { verifyWorker } from '../utils/pdfjsConfig';
import { Upload, FileCheck, Download, RefreshCw, Grid, Copy, Scissors, Maximize2, ChevronDown, ChevronUp, Settings } from 'lucide-react';

// 常用紙張尺寸（mm）
const PAPER_SIZES = {
  'A6': { width: 105, height: 148 },
  'A5': { width: 148, height: 210 },
  'A4': { width: 210, height: 297 },
  'A3': { width: 297, height: 420 },
  'A2': { width: 420, height: 594 },
  '自定義': { width: 0, height: 0 }
};

type Alignment = 'top-left' | 'top-center' | 'top-right' | 'left' | 'center' | 'right' | 'bottom-left' | 'bottom-center' | 'bottom-right';
type Orientation = 'tall' | 'wide' | 'best-fit';

interface SourcePageSize {
  width: number;  // mm
  height: number; // mm
}

interface AdvancedMargins {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

interface ImpositionLayout {
  cols: number;
  rows: number;
  pagesPerSheet: number;
  positions: Array<{ x: number; y: number; width: number; height: number }>;
  sheetWidth: number;
  sheetHeight: number;
}

const PdfImposition: React.FC = () => {
  // 基本狀態
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [workerReady, setWorkerReady] = useState(false);
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [mode, setMode] = useState<'single' | 'multi'>('single'); // 拼板模式
  
  // PDF 資訊
  const [sourcePageSize, setSourcePageSize] = useState<SourcePageSize | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  
  // 目標尺寸設定
  const [targetSize, setTargetSize] = useState<keyof typeof PAPER_SIZES>('A4');
  const [customTargetWidth, setCustomTargetWidth] = useState<number>(210);
  const [customTargetHeight, setCustomTargetHeight] = useState<number>(297);
  const [orientation, setOrientation] = useState<Orientation>('best-fit');
  
  // 布局設定
  const [maxCols, setMaxCols] = useState<number>(0); // 0 = 不限制
  const [maxRows, setMaxRows] = useState<number>(0); // 0 = 不限制
  
  // 邊距和間距
  const [useAdvancedMargins, setUseAdvancedMargins] = useState<boolean>(false);
  const [margin, setMargin] = useState<number>(0); // 簡單邊距（mm）
  const [advancedMargins, setAdvancedMargins] = useState<AdvancedMargins>({ top: 0, right: 0, bottom: 0, left: 0 });
  const [spacing, setSpacing] = useState<number>(0); // 間距（mm）
  
  // 對齊設定
  const [alignment, setAlignment] = useState<Alignment>('center');
  const [mirrorLeftRight, setMirrorLeftRight] = useState<boolean>(false);
  const [mirrorTopBottom, setMirrorTopBottom] = useState<boolean>(false);
  const [alignIndependently, setAlignIndependently] = useState<boolean>(false);
  
  // 其他選項
  const [allowScaling, setAllowScaling] = useState<boolean>(false);
  const [pageScale, setPageScale] = useState<number>(100); // 百分比
  const [trimUnusedSpace, setTrimUnusedSpace] = useState<boolean>(false);
  const [showCropMarks, setShowCropMarks] = useState<boolean>(false);
  const [showFrames, setShowFrames] = useState<boolean>(false);
  
  // 布局計算
  const [layout, setLayout] = useState<ImpositionLayout | null>(null);
  
  // 摺疊面板狀態
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['basic']));
  
  const toggleSection = (section: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(section)) {
      newExpanded.delete(section);
    } else {
      newExpanded.add(section);
    }
    setExpandedSections(newExpanded);
  };
  
  // 預覽
  const [previewCanvas, setPreviewCanvas] = useState<HTMLCanvasElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    verifyWorker().then(setWorkerReady).catch(() => setWorkerReady(false));
  }, []);

  // 獲取 PDF 頁面的 TrimBox 尺寸（mm）
  const getPageTrimBox = async (page: any): Promise<SourcePageSize> => {
    try {
      const trimBox = page.trimBox || page.mediaBox;
      
      if (trimBox && trimBox.length === 4) {
        const widthPt = trimBox[2] - trimBox[0];
        const heightPt = trimBox[3] - trimBox[1];
        const widthMm = (widthPt / 72) * 25.4;
        const heightMm = (heightPt / 72) * 25.4;
        return { width: widthMm, height: heightMm };
      }
    } catch (error) {
      console.warn('無法讀取 TrimBox，使用 MediaBox:', error);
    }
    
    const viewport = page.getViewport({ scale: 1 });
    const widthMm = (viewport.width / 72) * 25.4;
    const heightMm = (viewport.height / 72) * 25.4;
    return { width: widthMm, height: heightMm };
  };

  // 計算拼板布局
  const calculateLayout = (): ImpositionLayout | null => {
    if (!sourcePageSize) return null;
    
    let target = targetSize === '自定義'
      ? { width: customTargetWidth, height: customTargetHeight }
      : PAPER_SIZES[targetSize];

    // 根據方向調整目標尺寸
    if (orientation === 'tall' && target.width > target.height) {
      target = { width: target.height, height: target.width };
    } else if (orientation === 'wide' && target.width < target.height) {
      target = { width: target.height, height: target.width };
    }

    if (target.width <= 0 || target.height <= 0) return null;
    
    // 計算可用區域（扣除邊距）
    const margins = useAdvancedMargins ? advancedMargins : { top: margin, right: margin, bottom: margin, left: margin };
    const availableWidth = target.width - margins.left - margins.right;
    const availableHeight = target.height - margins.top - margins.bottom;
    
    let cols: number;
    let rows: number;
    let pageWidth: number;
    let pageHeight: number;
    
    // 如果允許縮放且設定了最大欄和列，則自動計算縮放比例
    if (allowScaling && maxCols > 0 && maxRows > 0) {
      cols = maxCols;
      rows = maxRows;
      
      // 根據可用區域和設定的欄列數計算每個頁面的尺寸
      // 考慮間距：可用寬度 = cols * pageWidth + (cols - 1) * spacing
      // 所以：pageWidth = (availableWidth - (cols - 1) * spacing) / cols
      pageWidth = (availableWidth - (cols - 1) * spacing) / cols;
      pageHeight = (availableHeight - (rows - 1) * spacing) / rows;
      
      // 保持原始頁面的寬高比
      const aspectRatio = sourcePageSize.width / sourcePageSize.height;
      const calculatedWidth = pageHeight * aspectRatio;
      const calculatedHeight = pageWidth / aspectRatio;
      
      // 選擇較小的尺寸以確保頁面能夠完整放入
      if (calculatedWidth <= pageWidth) {
        pageWidth = calculatedWidth;
      } else {
        pageHeight = calculatedHeight;
      }
      
      // 更新實際使用的pageScale（用於後續處理）
      const scaleX = (pageWidth / sourcePageSize.width) * 100;
      const scaleY = (pageHeight / sourcePageSize.height) * 100;
      const autoScale = Math.min(scaleX, scaleY);
      
      // 重新計算頁面尺寸（使用自動縮放比例）
      pageWidth = (sourcePageSize.width * autoScale) / 100;
      pageHeight = (sourcePageSize.height * autoScale) / 100;
    } else {
      // 原有邏輯：使用設定的縮放比例
      pageWidth = (sourcePageSize.width * pageScale) / 100;
      pageHeight = (sourcePageSize.height * pageScale) / 100;
      
      // 計算可以放置的行數和列數
      cols = Math.floor(availableWidth / (pageWidth + spacing));
      rows = Math.floor(availableHeight / (pageHeight + spacing));
      
      // 應用最大限制
      if (maxCols > 0 && cols > maxCols) cols = maxCols;
      if (maxRows > 0 && rows > maxRows) rows = maxRows;
    }
    
    if (cols <= 0 || rows <= 0) return null;
    
    // 計算每個位置的座標（根據對齊方式）
    const positions: Array<{ x: number; y: number; width: number; height: number }> = [];
    const totalWidth = cols * pageWidth + (cols - 1) * spacing;
    const totalHeight = rows * pageHeight + (rows - 1) * spacing;
    
    // 計算起始偏移（對齊）
    let startX = margins.left;
    let startY = margins.top;
    
    if (alignment.includes('center')) {
      startX += (availableWidth - totalWidth) / 2;
    } else if (alignment.includes('right')) {
      startX += availableWidth - totalWidth;
    }
    
    if (alignment.includes('center')) {
      startY += (availableHeight - totalHeight) / 2;
    } else if (alignment.includes('bottom')) {
      startY += availableHeight - totalHeight;
    }
    
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        positions.push({
          x: startX + col * (pageWidth + spacing),
          y: startY + row * (pageHeight + spacing),
          width: pageWidth,
          height: pageHeight
        });
      }
    }

    return {
      cols,
      rows,
      pagesPerSheet: cols * rows,
      positions,
      sheetWidth: target.width,
      sheetHeight: target.height
    };
  };

  // 當設定改變時重新計算布局
  useEffect(() => {
    const newLayout = calculateLayout();
    setLayout(newLayout);
  }, [sourcePageSize, targetSize, customTargetWidth, customTargetHeight, orientation, maxCols, maxRows, 
      useAdvancedMargins, margin, advancedMargins, spacing, alignment, pageScale, allowScaling, mode]);

  // 處理檔案上傳
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || !e.target.files[0] || !workerReady) return;
    
    const selectedFile = e.target.files[0];
    setFile(selectedFile);
    setOutputBlob(null);
    setProgress(0);

    try {
      const arrayBuffer = await selectedFile.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      
      setNumPages(pdf.numPages);
      
      const firstPage = await pdf.getPage(1);
      const pageSize = await getPageTrimBox(firstPage);
      setSourcePageSize(pageSize);
      
      console.log('PDF 頁面尺寸:', pageSize);
    } catch (error) {
      console.error('讀取 PDF 失敗:', error);
      alert('無法讀取 PDF 檔案，請檢查檔案是否損壞');
    }
  };

  // 渲染預覽
  const renderPreview = async () => {
    if (!layout || !sourcePageSize || !previewContainerRef.current) return;

    const previewScale = 1.5;
    const canvas = document.createElement('canvas');
    const canvasWidth = layout.sheetWidth * previewScale;
    const canvasHeight = layout.sheetHeight * previewScale;
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);

    // 繪製頁面位置
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.fillStyle = '#fef7ed';
    
    // 計算每個頁面的行列位置
    const getRowCol = (index: number) => {
      const row = Math.floor(index / layout.cols);
      const col = index % layout.cols;
      return { row, col };
    };

    layout.positions.forEach((pos, index) => {
      const x = pos.x * previewScale;
      const y = pos.y * previewScale;
      const w = pos.width * previewScale;
      const h = pos.height * previewScale;
      const { row, col } = getRowCol(index);
      const isTopRow = row === 0;
      const isBottomRow = row === layout.rows - 1;
      const isLeftCol = col === 0;
      const isRightCol = col === layout.cols - 1;

      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      
      // 繪製頁碼（單頁連拼模式顯示頁1，多頁拼板模式顯示實際頁碼）
      ctx.fillStyle = '#6b6b6b';
      ctx.font = `${12 * previewScale}px Arial`;
      ctx.textAlign = 'center';
      const pageNumber = mode === 'single' ? 1 : (index + 1);
      ctx.fillText(`頁 ${pageNumber}`, x + w / 2, y + h / 2);
      ctx.fillStyle = '#fef7ed';
      
      // 繪製裁切線（僅在最外圍的頁面邊緣）
      if (showCropMarks) {
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1;
        const cropMarkOffset = 3 * previewScale; // 離頁面的距離（3mm）
        const cropMarkLength = 12 * previewScale; // 標記線長度（12mm）
        
        // 左上角（僅當是最上排且最左列時）
        if (isTopRow && isLeftCol) {
          ctx.beginPath();
          ctx.moveTo(x, y - cropMarkOffset - cropMarkLength);
          ctx.lineTo(x, y - cropMarkOffset);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x - cropMarkOffset - cropMarkLength, y);
          ctx.lineTo(x - cropMarkOffset, y);
          ctx.stroke();
        }
        
        // 右上角（僅當是最上排且最右列時）
        if (isTopRow && isRightCol) {
          ctx.beginPath();
          ctx.moveTo(x + w, y - cropMarkOffset - cropMarkLength);
          ctx.lineTo(x + w, y - cropMarkOffset);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x + w + cropMarkOffset + cropMarkLength, y);
          ctx.lineTo(x + w + cropMarkOffset, y);
          ctx.stroke();
        }
        
        // 左下角（僅當是最下排且最左列時）
        if (isBottomRow && isLeftCol) {
          ctx.beginPath();
          ctx.moveTo(x, y + h + cropMarkOffset);
          ctx.lineTo(x, y + h + cropMarkOffset + cropMarkLength);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x - cropMarkOffset - cropMarkLength, y + h);
          ctx.lineTo(x - cropMarkOffset, y + h);
          ctx.stroke();
        }
        
        // 右下角（僅當是最下排且最右列時）
        if (isBottomRow && isRightCol) {
          ctx.beginPath();
          ctx.moveTo(x + w, y + h + cropMarkOffset);
          ctx.lineTo(x + w, y + h + cropMarkOffset + cropMarkLength);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x + w + cropMarkOffset + cropMarkLength, y + h);
          ctx.lineTo(x + w + cropMarkOffset, y + h);
          ctx.stroke();
        }
        
        // 上邊緣中間的裁切線（僅當是最上排時，且不在角落）
        if (isTopRow && !isLeftCol && !isRightCol) {
          ctx.beginPath();
          ctx.moveTo(x + w / 2, y - cropMarkOffset - cropMarkLength);
          ctx.lineTo(x + w / 2, y - cropMarkOffset);
          ctx.stroke();
        }
        
        // 下邊緣中間的裁切線（僅當是最下排時，且不在角落）
        if (isBottomRow && !isLeftCol && !isRightCol) {
          ctx.beginPath();
          ctx.moveTo(x + w / 2, y + h + cropMarkOffset);
          ctx.lineTo(x + w / 2, y + h + cropMarkOffset + cropMarkLength);
          ctx.stroke();
        }
        
        // 左邊緣中間的裁切線（僅當是最左列時，且不在角落）
        if (isLeftCol && !isTopRow && !isBottomRow) {
          ctx.beginPath();
          ctx.moveTo(x - cropMarkOffset - cropMarkLength, y + h / 2);
          ctx.lineTo(x - cropMarkOffset, y + h / 2);
          ctx.stroke();
        }
        
        // 右邊緣中間的裁切線（僅當是最右列時，且不在角落）
        if (isRightCol && !isTopRow && !isBottomRow) {
          ctx.beginPath();
          ctx.moveTo(x + w + cropMarkOffset + cropMarkLength, y + h / 2);
          ctx.lineTo(x + w + cropMarkOffset, y + h / 2);
          ctx.stroke();
        }
        
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2;
      }
      
      // 繪製框架
      if (showFrames) {
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, w, h);
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2;
      }
    });

    setPreviewCanvas(canvas);
  };

  useEffect(() => {
    renderPreview();
  }, [layout, showCropMarks, showFrames, mode]);

  // 執行拼板處理
  const processImposition = async () => {
    if (!file || !workerReady || !layout || !sourcePageSize) {
      alert('請先上傳 PDF 檔案並確認設定');
      return;
    }

    setIsProcessing(true);
    setProgress(0);

    try {
      const pdfLibModule = await import('https://esm.sh/pdf-lib@1.17.1');
      const { PDFDocument, rgb } = pdfLibModule;

      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

      const targetWidthPt = (layout.sheetWidth / 25.4) * 72;
      const targetHeightPt = (layout.sheetHeight / 25.4) * 72;
      const pageWidthPt = (layout.positions[0].width / 25.4) * 72;
      const pageHeightPt = (layout.positions[0].height / 25.4) * 72;
      const renderDpi = 300;

      const newPdf = await PDFDocument.create();
      const pagesPerSheet = layout.pagesPerSheet;

      if (mode === 'single') {
        // 單頁連拼模式：只使用第一頁，重複拼板
        const sourcePage = await pdf.getPage(1);
        const newPage = newPdf.addPage([targetWidthPt, targetHeightPt]);
        
        for (let i = 0; i < pagesPerSheet; i++) {
          const position = layout.positions[i];
          const actualX = (position.x / 25.4) * 72;
          const actualY = targetHeightPt - (position.y / 25.4) * 72 - pageHeightPt;
          
          const row = Math.floor(i / layout.cols);
          const col = i % layout.cols;
          
          const canvas = await renderPageToCanvas(sourcePage, position.width, position.height, renderDpi);
          const imageBytes = await canvasToPngBytes(canvas);
          const pdfImage = await newPdf.embedPng(imageBytes);
          
          newPage.drawImage(pdfImage, {
            x: actualX,
            y: actualY,
            width: pageWidthPt,
            height: pageHeightPt,
          });
          
          if (showCropMarks) {
            drawCropMarks(newPage, actualX, actualY, pageWidthPt, pageHeightPt, rgb, row, col, layout.rows, layout.cols);
          }
          
          if (showFrames) {
            newPage.drawRectangle({
              x: actualX,
              y: actualY,
              width: pageWidthPt,
              height: pageHeightPt,
              borderColor: rgb(0.23, 0.51, 0.96),
              borderWidth: 1,
            });
          }
          
          setProgress(Math.round(((i + 1) / pagesPerSheet) * 100));
        }
      } else {
        // 多頁拼板模式：依序排列所有頁面
        const totalPagesToPlace = numPages;
        const numSheets = Math.ceil(totalPagesToPlace / pagesPerSheet);

        for (let sheetIndex = 0; sheetIndex < numSheets; sheetIndex++) {
          const newPage = newPdf.addPage([targetWidthPt, targetHeightPt]);
          
          for (let i = 0; i < pagesPerSheet; i++) {
            const globalPageIndex = sheetIndex * pagesPerSheet + i;
            if (globalPageIndex >= totalPagesToPlace) break;
            
            const pageNum = globalPageIndex + 1;
            const position = layout.positions[i];
            
            const row = Math.floor(i / layout.cols);
            const col = i % layout.cols;
            
            // 檢查是否需要鏡像（偶數頁）
            const isEvenSheet = (sheetIndex + 1) % 2 === 0;
            let actualX = (position.x / 25.4) * 72;
            let actualY = targetHeightPt - (position.y / 25.4) * 72 - pageHeightPt;
            
            if (isEvenSheet) {
              if (mirrorLeftRight) {
                actualX = targetWidthPt - actualX - pageWidthPt;
              }
              if (mirrorTopBottom) {
                actualY = targetHeightPt - actualY - pageHeightPt;
              }
            }
            
            const sourcePage = await pdf.getPage(pageNum);
            const canvas = await renderPageToCanvas(sourcePage, position.width, position.height, renderDpi);
            const imageBytes = await canvasToPngBytes(canvas);
            const pdfImage = await newPdf.embedPng(imageBytes);
            
            newPage.drawImage(pdfImage, {
              x: actualX,
              y: actualY,
              width: pageWidthPt,
              height: pageHeightPt,
            });
            
            if (showCropMarks) {
              drawCropMarks(newPage, actualX, actualY, pageWidthPt, pageHeightPt, rgb, row, col, layout.rows, layout.cols);
            }
            
            if (showFrames) {
              newPage.drawRectangle({
                x: actualX,
                y: actualY,
                width: pageWidthPt,
                height: pageHeightPt,
                borderColor: rgb(0.23, 0.51, 0.96),
                borderWidth: 1,
              });
            }
            
            setProgress(Math.round(((sheetIndex * pagesPerSheet + i + 1) / (numSheets * pagesPerSheet)) * 100));
          }
        }
      }

      const pdfBytes = await newPdf.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      setOutputBlob(blob);
      setProgress(100);

      console.log('拼板完成！');
    } catch (error) {
      console.error('拼板處理錯誤:', error);
      alert(`處理失敗: ${error instanceof Error ? error.message : '未知錯誤'}`);
    } finally {
      setIsProcessing(false);
    }
  };

  const drawCropMarks = (page: any, x: number, y: number, width: number, height: number, rgb: any, row: number, col: number, totalRows: number, totalCols: number) => {
    const cropMarkOffset = 3; // 離頁面的距離（3mm，轉換為點：1mm = 2.83465 points）
    const cropMarkLength = 12; // 標記線長度（12mm）
    const lineWidth = 0.5;
    
    const offsetPt = cropMarkOffset * 2.83465;
    const lengthPt = cropMarkLength * 2.83465;
    
    const isTopRow = row === 0;
    const isBottomRow = row === totalRows - 1;
    const isLeftCol = col === 0;
    const isRightCol = col === totalCols - 1;
    
    // 左上角（僅當是最上排且最左列時）
    if (isTopRow && isLeftCol) {
      page.drawLine({
        start: { x, y: y - offsetPt - lengthPt },
        end: { x, y: y - offsetPt },
        thickness: lineWidth,
        color: rgb(1, 0, 0),
      });
      page.drawLine({
        start: { x: x - offsetPt - lengthPt, y },
        end: { x: x - offsetPt, y },
        thickness: lineWidth,
        color: rgb(1, 0, 0),
      });
    }
    
    // 右上角（僅當是最上排且最右列時）
    if (isTopRow && isRightCol) {
      page.drawLine({
        start: { x: x + width, y: y - offsetPt - lengthPt },
        end: { x: x + width, y: y - offsetPt },
        thickness: lineWidth,
        color: rgb(1, 0, 0),
      });
      page.drawLine({
        start: { x: x + width + offsetPt + lengthPt, y },
        end: { x: x + width + offsetPt, y },
        thickness: lineWidth,
        color: rgb(1, 0, 0),
      });
    }
    
    // 左下角（僅當是最下排且最左列時）
    if (isBottomRow && isLeftCol) {
      page.drawLine({
        start: { x, y: y + height + offsetPt },
        end: { x, y: y + height + offsetPt + lengthPt },
        thickness: lineWidth,
        color: rgb(1, 0, 0),
      });
      page.drawLine({
        start: { x: x - offsetPt - lengthPt, y: y + height },
        end: { x: x - offsetPt, y: y + height },
        thickness: lineWidth,
        color: rgb(1, 0, 0),
      });
    }
    
    // 右下角（僅當是最下排且最右列時）
    if (isBottomRow && isRightCol) {
      page.drawLine({
        start: { x: x + width, y: y + height + offsetPt },
        end: { x: x + width, y: y + height + offsetPt + lengthPt },
        thickness: lineWidth,
        color: rgb(1, 0, 0),
      });
      page.drawLine({
        start: { x: x + width + offsetPt + lengthPt, y: y + height },
        end: { x: x + width + offsetPt, y: y + height },
        thickness: lineWidth,
        color: rgb(1, 0, 0),
      });
    }
    
    // 上邊緣中間的裁切線（僅當是最上排時，且不在角落）
    if (isTopRow && !isLeftCol && !isRightCol) {
      page.drawLine({
        start: { x: x + width / 2, y: y - offsetPt - lengthPt },
        end: { x: x + width / 2, y: y - offsetPt },
        thickness: lineWidth,
        color: rgb(1, 0, 0),
      });
    }
    
    // 下邊緣中間的裁切線（僅當是最下排時，且不在角落）
    if (isBottomRow && !isLeftCol && !isRightCol) {
      page.drawLine({
        start: { x: x + width / 2, y: y + height + offsetPt },
        end: { x: x + width / 2, y: y + height + offsetPt + lengthPt },
        thickness: lineWidth,
        color: rgb(1, 0, 0),
      });
    }
    
    // 左邊緣中間的裁切線（僅當是最左列時，且不在角落）
    if (isLeftCol && !isTopRow && !isBottomRow) {
      page.drawLine({
        start: { x: x - offsetPt - lengthPt, y: y + height / 2 },
        end: { x: x - offsetPt, y: y + height / 2 },
        thickness: lineWidth,
        color: rgb(1, 0, 0),
      });
    }
    
    // 右邊緣中間的裁切線（僅當是最右列時，且不在角落）
    if (isRightCol && !isTopRow && !isBottomRow) {
      page.drawLine({
        start: { x: x + width + offsetPt + lengthPt, y: y + height / 2 },
        end: { x: x + width + offsetPt, y: y + height / 2 },
        thickness: lineWidth,
        color: rgb(1, 0, 0),
      });
    }
  };

  const renderPageToCanvas = async (
    page: any,
    targetWidthMm: number,
    targetHeightMm: number,
    dpi: number = 300
  ): Promise<HTMLCanvasElement> => {
    const originalViewport = page.getViewport({ scale: 1 });
    const targetWidthPx = Math.round((targetWidthMm / 25.4) * dpi);
    const targetHeightPx = Math.round((targetHeightMm / 25.4) * dpi);
    
    const canvas = document.createElement('canvas');
    canvas.width = targetWidthPx;
    canvas.height = targetHeightPx;
    
    const context = canvas.getContext('2d');
    if (!context) throw new Error('無法獲取 canvas context');

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);

    const scaleX = targetWidthPx / originalViewport.width;
    const scaleY = targetHeightPx / originalViewport.height;
    const scale = Math.min(scaleX, scaleY);
    
    const viewport = page.getViewport({ scale: scale });
    const offsetX = (targetWidthPx - viewport.width) / 2;
    const offsetY = (targetHeightPx - viewport.height) / 2;

    context.save();
    context.translate(offsetX, offsetY);

    await page.render({
      canvasContext: context,
      viewport: viewport,
      // @ts-ignore
      canvas: canvas
    }).promise;

    context.restore();
    return canvas;
  };

  const canvasToPngBytes = async (canvas: HTMLCanvasElement): Promise<Uint8Array> => {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('無法轉換 canvas 為 blob'));
          return;
        }
        blob.arrayBuffer().then(buffer => {
          resolve(new Uint8Array(buffer));
        }).catch(reject);
      }, 'image/png');
    });
  };

  const downloadPdf = () => {
    if (!outputBlob) return;
    const url = URL.createObjectURL(outputBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file ? `拼板_${file.name.replace(/\.[^/.]+$/, '')}.pdf` : '拼板輸出.pdf';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 100);
  };

  const alignmentOptions: { value: Alignment; label: string }[] = [
    { value: 'top-left', label: '左上' },
    { value: 'top-center', label: '上中' },
    { value: 'top-right', label: '右上' },
    { value: 'left', label: '左' },
    { value: 'center', label: '中' },
    { value: 'right', label: '右' },
    { value: 'bottom-left', label: '左下' },
    { value: 'bottom-center', label: '下中' },
    { value: 'bottom-right', label: '右下' },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">
      <div className="bg-white/80 backdrop-blur-sm rounded-3xl border border-[#e8e6e0] p-12 shadow-sm">
        <div className="flex items-center gap-4 mb-10 pb-6 border-b border-[#e8e6e0]">
          <div className="p-3 bg-[#fef7ed] rounded-2xl">
            <div className="w-6 h-6 rounded-xl bg-[#fed7aa] flex items-center justify-center">
              <Grid className="w-4 h-4 text-[#d97706]" />
            </div>
          </div>
          <h3 className="text-xl font-semibold text-[#2d2d2d]">PDF 拼板工具</h3>
        </div>

        {/* 檔案上傳 */}
        <div className="mb-10">
          <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="application/pdf" className="hidden" />
          <button 
            onClick={() => fileInputRef.current?.click()} 
            className="w-full px-8 py-6 border-2 border-dashed border-[#d4d4d4] rounded-2xl hover:border-[#d97706] hover:bg-[#fef7ed]/50 transition-all font-medium flex items-center justify-center gap-4 text-[#6b6b6b] bg-white/50"
          >
            <FileCheck className="w-7 h-7 text-[#d97706]" /> 
            {file ? file.name : '點擊上傳 PDF 檔案'}
          </button>
          {sourcePageSize && (
            <div className="mt-4 text-sm text-[#6b6b6b] bg-[#f5f5f0] rounded-xl p-4 text-center">
              檢測到頁面尺寸: {sourcePageSize.width.toFixed(1)} × {sourcePageSize.height.toFixed(1)} mm
              {numPages > 0 && ` (共 ${numPages} 頁)`}
            </div>
          )}
        </div>

        {file && sourcePageSize && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* 左側：設定欄 */}
            <div className="space-y-4">
              {/* 拼板模式選擇 */}
              <div className="bg-[#f5f5f0] rounded-2xl p-6">
                <label className="text-xs font-medium text-[#8a8a8a] uppercase tracking-widest mb-4 block">
                  拼板模式
                </label>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    onClick={() => setMode('single')}
                    className={`p-4 rounded-xl border-2 transition-all ${
                      mode === 'single' 
                        ? 'border-[#d97706] bg-[#fef7ed] text-[#d97706]' 
                        : 'border-[#e8e6e0] text-[#6b6b6b] hover:border-[#fed7aa]'
                    }`}
                  >
                    <Copy className="w-5 h-5 mx-auto mb-2" />
                    <div className="text-sm font-semibold">單頁連拼</div>
                    <div className="text-xs mt-1 opacity-75">同款連續拼板</div>
                  </button>
                  <button
                    onClick={() => setMode('multi')}
                    className={`p-4 rounded-xl border-2 transition-all ${
                      mode === 'multi' 
                        ? 'border-[#d97706] bg-[#fef7ed] text-[#d97706]' 
                        : 'border-[#e8e6e0] text-[#6b6b6b] hover:border-[#fed7aa]'
                    }`}
                  >
                    <Grid className="w-5 h-5 mx-auto mb-2" />
                    <div className="text-sm font-semibold">多頁拼板</div>
                    <div className="text-xs mt-1 opacity-75">不同版拼板</div>
                  </button>
                </div>
              </div>

              {/* 基本設定 - 摺疊面板 */}
              <div className={`border rounded-2xl transition-all overflow-hidden ${expandedSections.has('basic') ? 'border-[#fed7aa] shadow-sm' : 'border-[#e8e6e0]'}`}>
                <button 
                  onClick={() => toggleSection('basic')} 
                  className="w-full flex items-center justify-between p-6 bg-[#f5f5f0]/50 hover:bg-[#f5f5f0] transition-all"
                >
                  <div className="flex items-center gap-3">
                    <Grid className={`w-5 h-5 ${expandedSections.has('basic') ? 'text-[#d97706]' : 'text-[#8a8a8a]'}`} />
                    <span className="font-semibold text-[#2d2d2d]">基本設定</span>
                  </div>
                  {expandedSections.has('basic') ? <ChevronUp className="w-5 h-5 text-[#6b6b6b]" /> : <ChevronDown className="w-5 h-5 text-[#6b6b6b]" />}
                </button>
                {expandedSections.has('basic') && (
                  <div className="p-6 space-y-6">
                    {/* 目標紙張尺寸 */}
                    <div>
                      <label className="text-xs font-medium text-[#6b6b6b] mb-3 block">目標紙張尺寸</label>
                      <select 
                        value={targetSize} 
                        onChange={(e) => setTargetSize(e.target.value as keyof typeof PAPER_SIZES)}
                        className="w-full bg-white border border-[#e8e6e0] rounded-xl p-4 font-semibold text-[#2d2d2d] focus:ring-4 focus:ring-[#fed7aa]/30"
                      >
                        {Object.keys(PAPER_SIZES).map((size) => (
                          <option key={size} value={size}>{size}</option>
                        ))}
                      </select>
                      
                      {targetSize === '自定義' && (
                        <div className="grid grid-cols-2 gap-3 mt-3">
                          <input
                            type="number"
                            value={customTargetWidth}
                            onChange={(e) => setCustomTargetWidth(parseFloat(e.target.value) || 0)}
                            placeholder="寬度 (mm)"
                            className="w-full bg-white border border-[#e8e6e0] rounded-xl p-3 text-sm font-bold"
                          />
                          <input
                            type="number"
                            value={customTargetHeight}
                            onChange={(e) => setCustomTargetHeight(parseFloat(e.target.value) || 0)}
                            placeholder="高度 (mm)"
                            className="w-full bg-white border border-[#e8e6e0] rounded-xl p-3 text-sm font-bold"
                          />
                        </div>
                      )}
                      
                      <div className="grid grid-cols-3 gap-2 mt-3">
                        {(['tall', 'wide', 'best-fit'] as Orientation[]).map((orient) => (
                          <button
                            key={orient}
                            onClick={() => setOrientation(orient)}
                            className={`p-2 rounded-lg border-2 text-xs ${
                              orientation === orient ? 'border-[#d97706] bg-[#fef7ed]' : 'border-[#e8e6e0]'
                            }`}
                          >
                            {orient === 'tall' ? '豎向' : orient === 'wide' ? '橫向' : '最佳'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 布局設定 */}
                    <div>
                      <label className="text-xs font-medium text-[#6b6b6b] mb-3 block">布局設定（0 = 不限制）</label>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="text-xs text-[#6b6b6b] mb-2 block">欄（列數）</label>
                          <input
                            type="number"
                            value={maxCols}
                            onChange={(e) => setMaxCols(Math.max(0, parseInt(e.target.value) || 0))}
                            placeholder="最大列數"
                            className="w-full bg-white border border-[#e8e6e0] rounded-xl p-3 text-sm font-bold"
                          />
                        </div>
                        <div>
                          <label className="text-xs text-[#6b6b6b] mb-2 block">列（行數）</label>
                          <input
                            type="number"
                            value={maxRows}
                            onChange={(e) => setMaxRows(Math.max(0, parseInt(e.target.value) || 0))}
                            placeholder="最大行數"
                            className="w-full bg-white border border-[#e8e6e0] rounded-xl p-3 text-sm font-bold"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 邊距和間距 - 摺疊面板 */}
              <div className={`border rounded-2xl transition-all overflow-hidden ${expandedSections.has('margins') ? 'border-[#fed7aa] shadow-sm' : 'border-[#e8e6e0]'}`}>
                <button 
                  onClick={() => toggleSection('margins')} 
                  className="w-full flex items-center justify-between p-6 bg-[#f5f5f0]/50 hover:bg-[#f5f5f0] transition-all"
                >
                  <div className="flex items-center gap-3">
                    <Maximize2 className={`w-5 h-5 ${expandedSections.has('margins') ? 'text-[#d97706]' : 'text-[#8a8a8a]'}`} />
                    <span className="font-semibold text-[#2d2d2d]">邊距和間距</span>
                  </div>
                  {expandedSections.has('margins') ? <ChevronUp className="w-5 h-5 text-[#6b6b6b]" /> : <ChevronDown className="w-5 h-5 text-[#6b6b6b]" />}
                </button>
                {expandedSections.has('margins') && (
                  <div className="p-6 space-y-4">
                    <div>
                      <div className="flex items-center gap-3 mb-3">
                        <input
                          type="checkbox"
                          checked={useAdvancedMargins}
                          onChange={(e) => setUseAdvancedMargins(e.target.checked)}
                          className="w-4 h-4"
                        />
                        <label className="text-sm font-medium text-[#2d2d2d]">使用高級邊距</label>
                      </div>
                      
                      {!useAdvancedMargins ? (
                        <input
                          type="number"
                          value={margin}
                          onChange={(e) => setMargin(parseFloat(e.target.value) || 0)}
                          placeholder="邊距 (mm)"
                          className="w-full bg-white border border-[#e8e6e0] rounded-xl p-3 text-sm font-bold"
                        />
                      ) : (
                        <div className="space-y-3">
                          <div>
                            <label className="text-xs text-[#6b6b6b] mb-2 block">上邊距 (mm)</label>
                            <input
                              type="number"
                              value={advancedMargins.top}
                              onChange={(e) => setAdvancedMargins({...advancedMargins, top: parseFloat(e.target.value) || 0})}
                              className="w-full bg-white border border-[#e8e6e0] rounded-xl p-3 text-sm font-bold"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="text-xs text-[#6b6b6b] mb-2 block">左邊距 (mm)</label>
                              <input
                                type="number"
                                value={advancedMargins.left}
                                onChange={(e) => setAdvancedMargins({...advancedMargins, left: parseFloat(e.target.value) || 0})}
                                className="w-full bg-white border border-[#e8e6e0] rounded-xl p-3 text-sm font-bold"
                              />
                            </div>
                            <div>
                              <label className="text-xs text-[#6b6b6b] mb-2 block">右邊距 (mm)</label>
                              <input
                                type="number"
                                value={advancedMargins.right}
                                onChange={(e) => setAdvancedMargins({...advancedMargins, right: parseFloat(e.target.value) || 0})}
                                className="w-full bg-white border border-[#e8e6e0] rounded-xl p-3 text-sm font-bold"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="text-xs text-[#6b6b6b] mb-2 block">下邊距 (mm)</label>
                            <input
                              type="number"
                              value={advancedMargins.bottom}
                              onChange={(e) => setAdvancedMargins({...advancedMargins, bottom: parseFloat(e.target.value) || 0})}
                              className="w-full bg-white border border-[#e8e6e0] rounded-xl p-3 text-sm font-bold"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                    
                    <div>
                      <label className="text-xs font-medium text-[#6b6b6b] mb-3 block">頁面間距 (mm)</label>
                      <input
                        type="number"
                        value={spacing}
                        onChange={(e) => setSpacing(parseFloat(e.target.value) || 0)}
                        className="w-full bg-white border border-[#e8e6e0] rounded-xl p-3 text-sm font-bold"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* 高級設定 - 摺疊面板 */}
              <div className={`border rounded-2xl transition-all overflow-hidden ${expandedSections.has('advanced') ? 'border-[#fed7aa] shadow-sm' : 'border-[#e8e6e0]'}`}>
                <button 
                  onClick={() => toggleSection('advanced')} 
                  className="w-full flex items-center justify-between p-6 bg-[#f5f5f0]/50 hover:bg-[#f5f5f0] transition-all"
                >
                  <div className="flex items-center gap-3">
                    <Settings className={`w-5 h-5 ${expandedSections.has('advanced') ? 'text-[#d97706]' : 'text-[#8a8a8a]'}`} />
                    <span className="font-semibold text-[#2d2d2d]">高級設定</span>
                  </div>
                  {expandedSections.has('advanced') ? <ChevronUp className="w-5 h-5 text-[#6b6b6b]" /> : <ChevronDown className="w-5 h-5 text-[#6b6b6b]" />}
                </button>
                {expandedSections.has('advanced') && (
                  <div className="p-6 space-y-4">
                    {/* 對齊選項 */}
                    <div>
                      <label className="text-xs font-medium text-[#6b6b6b] mb-3 block">對齊方式</label>
                      <div className="grid grid-cols-3 gap-2">
                        {alignmentOptions.map((opt) => (
                          <button
                            key={opt.value}
                            onClick={() => setAlignment(opt.value)}
                            className={`p-2 rounded-lg border-2 text-xs ${
                              alignment === opt.value
                                ? 'border-[#d97706] bg-[#fef7ed] text-[#d97706]'
                                : 'border-[#e8e6e0] text-[#6b6b6b] hover:border-[#fed7aa]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 鏡像選項 */}
                    <div className="bg-[#f5f5f0] rounded-xl p-4 space-y-2">
                      <label className="text-xs font-medium text-[#2d2d2d] block">鏡像（偶數頁）</label>
                      {[
                        { key: 'mirrorLeftRight', label: '左右鏡像', value: mirrorLeftRight, setter: setMirrorLeftRight },
                        { key: 'mirrorTopBottom', label: '上下鏡像', value: mirrorTopBottom, setter: setMirrorTopBottom },
                        { key: 'alignIndependently', label: '每個頁面獨立對齊', value: alignIndependently, setter: setAlignIndependently },
                      ].map(({ key, label, value, setter }) => (
                        <label key={key} className="flex items-center gap-3">
                          <input type="checkbox" checked={value} onChange={(e) => setter(e.target.checked)} className="w-4 h-4" />
                          <span className="text-xs text-[#6b6b6b]">{label}</span>
                        </label>
                      ))}
                    </div>

                    {/* 縮放選項 */}
                    <div>
                      <div className="flex items-center gap-3 mb-3">
                        <input
                          type="checkbox"
                          checked={allowScaling}
                          onChange={(e) => setAllowScaling(e.target.checked)}
                          className="w-4 h-4"
                        />
                        <label className="text-sm font-medium text-[#2d2d2d]">允許縮放頁面</label>
                      </div>
                      {allowScaling && (
                        <div className="bg-[#f5f5f0] rounded-xl p-3 text-xs text-[#6b6b6b]">
                          {maxCols > 0 && maxRows > 0 ? (
                            <div>將根據設定的欄（{maxCols}）和列（{maxRows}）自動計算縮放比例</div>
                          ) : (
                            <div className="text-amber-600">請先設定欄和列的數量以啟用自動縮放</div>
                          )}
                        </div>
                      )}
                      {!allowScaling && (
                        <div className="bg-[#f5f5f0] rounded-xl p-3 text-xs text-[#6b6b6b]">
                          全尺寸 (100%)
                        </div>
                      )}
                    </div>

                    {/* 其他選項 */}
                    <div className="space-y-2">
                      {[
                        { key: 'trimUnusedSpace', label: '移除未使用空間', value: trimUnusedSpace, setter: setTrimUnusedSpace },
                        { key: 'showCropMarks', label: '添加裁切線', value: showCropMarks, setter: setShowCropMarks, icon: Scissors },
                        { key: 'showFrames', label: '在每個頁面周圍添加框架', value: showFrames, setter: setShowFrames, icon: Maximize2 },
                      ].map(({ key, label, value, setter, icon: Icon }) => (
                        <label key={key} className="flex items-center gap-3 p-3 bg-[#f5f5f0] rounded-xl">
                          <input type="checkbox" checked={value} onChange={(e) => setter(e.target.checked)} className="w-4 h-4" />
                          {Icon && <Icon className="w-4 h-4 text-[#6b6b6b]" />}
                          <span className="text-xs font-medium text-[#2d2d2d]">{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* 布局資訊 */}
              {layout && (
                <div className="bg-[#e8f0f5] rounded-2xl border border-[#b8d4e5] p-6">
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <div className="text-xs text-[#6b6b6b] mb-1">布局</div>
                      <div className="text-lg font-bold text-[#2d2d2d]">{layout.cols}×{layout.rows}</div>
                    </div>
                    <div>
                      <div className="text-xs text-[#6b6b6b] mb-1">每頁</div>
                      <div className="text-lg font-bold text-[#d97706]">{layout.pagesPerSheet}</div>
                    </div>
                    <div>
                      <div className="text-xs text-[#6b6b6b] mb-1">總頁</div>
                      <div className="text-lg font-bold text-[#2d2d2d]">{numPages}</div>
                    </div>
                  </div>
                </div>
              )}

              {/* 處理按鈕 */}
              {!isProcessing && !outputBlob && (
                <button 
                  onClick={processImposition}
                  className="w-full py-4 bg-[#2d2d2d] text-white rounded-2xl font-semibold shadow-md hover:bg-[#1a1a1a] transition-all flex items-center justify-center gap-3"
                >
                  <RefreshCw className="w-5 h-5 text-[#fed7aa]" /> 開始拼板處理
                </button>
              )}

              {isProcessing && (
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-2 text-[#d97706]">
                    <span>正在處理...</span>
                    <span>{progress}%</span>
                  </div>
                  <div className="w-full bg-[#f5f5f0] h-2 rounded-full overflow-hidden">
                    <div className="bg-[#d97706] h-full rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              )}

              {outputBlob && (
                <button 
                  onClick={downloadPdf}
                  className="w-full py-4 bg-[#d97706] text-white rounded-2xl font-semibold shadow-md hover:bg-[#b45309] transition-all flex items-center justify-center gap-3"
                >
                  <Download className="w-5 h-5" /> 下載拼板後的 PDF
                </button>
              )}
            </div>

            {/* 右側：預覽 */}
            <div>
              <label className="text-[10px] font-medium text-[#8a8a8a] uppercase tracking-widest mb-4 block">
                ● 即時預覽
              </label>
              <div 
                ref={previewContainerRef}
                className="bg-white border-2 border-[#e8e6e0] rounded-2xl p-6 flex items-center justify-center min-h-[600px] overflow-auto"
              >
                {previewCanvas ? (
                  <div className="text-center">
                    <img src={previewCanvas.toDataURL()} alt="拼板預覽" className="max-w-full h-auto shadow-lg" />
                  </div>
                ) : (
                  <div className="text-center text-[#8a8a8a]">
                    <Grid className="w-16 h-16 mx-auto mb-4 opacity-50" />
                    <div>預覽將在此顯示</div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PdfImposition;
