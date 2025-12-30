import React, { useState, useRef, useEffect } from 'react';
import { Upload, ChevronLeft, ChevronRight, BookOpen, Loader2, Layout, ArrowLeft, ArrowRight, Link2, Copy, Check, Download, Cloud } from 'lucide-react';
import pdfjsLib, { verifyWorker } from '../utils/pdfjsConfig';
import { getCloudConfig } from '../utils/cloudConfig';

// IndexedDB 工具函數
const DB_NAME = 'FlipbookViewerDB';
const STORE_NAME = 'pdfs';
const DB_VERSION = 1;

const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
  });
};

const savePDFToDB = async (id: string, file: File): Promise<void> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put(file, id);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve();
  });
};

const getPDFFromDB = async (id: string): Promise<File | null> => {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(id);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        resolve(request.result || null);
      };
    });
  } catch (error) {
    console.error('從IndexedDB讀取PDF失敗:', error);
    return null;
  }
};

const generateUniqueId = (): string => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

// 測試頁面數據
const testPageData = [
  { bg: 'bg-blue-50', text: 'text-blue-900', title: '第一頁' },
  { bg: 'bg-green-50', text: 'text-green-900', title: '第二頁' },
  { bg: 'bg-yellow-50', text: 'text-yellow-900', title: '第三頁' },
  { bg: 'bg-purple-50', text: 'text-purple-900', title: '第四頁' },
  { bg: 'bg-pink-50', text: 'text-pink-900', title: '第五頁' },
  { bg: 'bg-indigo-50', text: 'text-indigo-900', title: '第六頁' },
];

interface FlipbookViewerProps {
  isSharedView?: boolean;
}

const FlipbookViewer: React.FC<FlipbookViewerProps> = ({ isSharedView = false }) => {
  const [file, setFile] = useState<File | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [workerReady, setWorkerReady] = useState(false);
  const [pages, setPages] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [pageDimensions, setPageDimensions] = useState<{ width: number; height: number } | null>(null);
  const [shareLink, setShareLink] = useState<string>('');
  const [linkCopied, setLinkCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // 驗證 Worker
  useEffect(() => {
    verifyWorker().then(setWorkerReady).catch(() => setWorkerReady(false));
  }, []);

  // 從URL載入PDF（如果有分享連結）
  useEffect(() => {
    const loadPdfFromUrl = async () => {
      const urlParams = new URLSearchParams(window.location.search);
      const pdfData = urlParams.get('pdf');
      const pdfId = urlParams.get('id');
      const cloudUrl = urlParams.get('cloud');
      
      if ((pdfData || pdfId || cloudUrlParam) && workerReady && !file) {
        try {
          setIsLoading(true);
          let pdfFile: File;

          if (cloudUrlParam) {
            // 從雲端載入PDF
            const decodedCloudUrl = decodeURIComponent(cloudUrlParam);
            const response = await fetch(decodedCloudUrl);
            if (!response.ok) {
              throw new Error('無法從雲端載入PDF檔案');
            }
            const blob = await response.blob();
            pdfFile = new File([blob], 'shared.pdf', { type: 'application/pdf' });
          } else if (pdfId) {
            // 從IndexedDB讀取大文件
            pdfFile = await getPDFFromDB(pdfId);
            if (!pdfFile) {
              throw new Error('找不到分享的PDF檔案，連結可能已過期');
            }
          } else if (pdfData) {
            // 從URL參數讀取小文件（base64）
            const decodedBase64 = decodeURIComponent(pdfData);
            const byteCharacters = atob(decodedBase64);
            const byteNumbers = new Array(byteCharacters.length);
            for (let i = 0; i < byteCharacters.length; i++) {
              byteNumbers[i] = byteCharacters.charCodeAt(i);
            }
            const byteArray = new Uint8Array(byteNumbers);
            const blob = new Blob([byteArray], { type: 'application/pdf' });
            pdfFile = new File([blob], 'shared.pdf', { type: 'application/pdf' });
          } else {
            setIsLoading(false);
            return;
          }
          
          setFile(pdfFile);
          setIsLoading(false);
        } catch (error) {
          console.error('從URL載入PDF失敗:', error);
          setIsLoading(false);
          const errorMessage = error instanceof Error ? error.message : '未知錯誤';
          alert(`從分享連結載入PDF失敗：${errorMessage}\n\n請檢查：\n1. 連結是否正確\n2. 連結是否已過期\n3. 網路連線是否正常`);
        }
      }
    };

    if (workerReady) {
      loadPdfFromUrl();
    }
  }, [workerReady, file]);

  // 載入 PDF 並轉換為頁面
  const loadPdfPages = async (pdfFile: File) => {
    if (!workerReady) {
      alert('PDF Worker 尚未準備就緒，請稍候再試');
      return;
    }

    setIsLoading(true);
    try {
      const arrayBuffer = await pdfFile.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const pageImages: string[] = [];
      
      // 獲取第一頁的尺寸來判斷方向
      const firstPage = await pdf.getPage(1);
      const viewport = firstPage.getViewport({ scale: 1 });
      const isLandscape = viewport.width > viewport.height;
      
      // 根據方向設定縮放比例
      const scale = isLandscape ? 1.2 : 1.5;
      
      // 儲存頁面尺寸
      setPageDimensions({
        width: viewport.width * scale,
        height: viewport.height * scale,
      });
      
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const pageViewport = page.getViewport({ scale: scale });
        const canvas = document.createElement('canvas');
        canvas.height = pageViewport.height;
        canvas.width = pageViewport.width;
        const context = canvas.getContext('2d');
        
        if (context) {
          await page.render({ 
            canvasContext: context, 
            viewport: pageViewport,
            // @ts-ignore
            canvas: canvas
          }).promise;
          pageImages.push(canvas.toDataURL('image/jpeg', 0.9));
        }
      }

      setPages(pageImages);
      setCurrentPage(0);
    } catch (error) {
      console.error('PDF 載入錯誤:', error);
      const errorMessage = error instanceof Error ? error.message : '未知錯誤';
      alert(`PDF 載入失敗: ${errorMessage}\n\n請檢查：\n1. PDF 檔案是否損壞\n2. 檔案是否受密碼保護\n3. 瀏覽器控制台是否有更多錯誤訊息`);
    } finally {
      setIsLoading(false);
    }
  };

  // 當選擇檔案時載入 PDF
  useEffect(() => {
    if (file && workerReady) {
      loadPdfPages(file);
    }
  }, [file, workerReady]);

  const handlePrevPage = () => {
    if (currentPage <= 0) return;
    // 如果當前是第2-3頁（currentPage = 1），回到封面（currentPage = 0）
    if (currentPage === 1) {
      setCurrentPage(0);
    } else {
      // 其他情況每次減2頁
      setCurrentPage(prev => Math.max(1, prev - 2));
    }
  };

  const handleNextPage = () => {
    const maxPage = pages.length > 0 ? pages.length - 1 : testPageData.length - 1;
    if (currentPage >= maxPage) return;
    // 如果當前是封面（currentPage = 0），下一頁應該是第2-3頁（currentPage = 1）
    if (currentPage === 0) {
      setCurrentPage(1);
    } else {
      // 其他情況每次加2頁
      setCurrentPage(prev => Math.min(maxPage, prev + 2));
    }
  };

  // 上傳PDF到雲端
  const uploadToCloud = async (pdfFile: File): Promise<string> => {
    const config = getCloudConfig();

    if (config.provider === 'google') {
      // Google Drive API 上傳（需要配置）
      throw new Error('Google Drive 上傳功能需要配置。請在設置中配置 Google API。');
    } else if (config.provider === 'custom' && config.customUploadUrl) {
      // 自定義雲端服務上傳
      const formData = new FormData();
      formData.append('file', pdfFile);
      
      const headers: HeadersInit = {};
      if (config.customApiKey) {
        headers['Authorization'] = `Bearer ${config.customApiKey}`;
      }

      const response = await fetch(config.customUploadUrl, {
        method: 'POST',
        body: formData,
        headers,
      });

      if (!response.ok) {
        throw new Error(`自定義雲端上傳失敗: ${response.statusText}`);
      }

      const result = await response.json();
      return result.url || result.link || result.data?.url;
    } else {
      // 免費服務（預設）
      return await uploadToFreeService(pdfFile);
    }
  };

  // 上傳到免費服務
  const uploadToFreeService = async (pdfFile: File): Promise<string> => {
    // 嘗試多個免費服務
    const services = [
      {
        name: '0x0.st',
        url: 'https://0x0.st',
        parseResponse: async (res: Response) => (await res.text()).trim()
      },
      {
        name: 'file.io',
        url: 'https://file.io',
        parseResponse: async (res: Response) => {
          const result = await res.json();
          if (result.success && result.link) return result.link;
          throw new Error('file.io 返回格式錯誤');
        }
      },
      {
        name: 'tmpfiles.org',
        url: 'https://tmpfiles.org/api/v1/upload',
        parseResponse: async (res: Response) => {
          const result = await res.json();
          if (result.status === 'success' && result.data?.url) {
            return result.data.url.replace('/tmp/', '/');
          }
          throw new Error('tmpfiles.org 返回格式錯誤');
        }
      }
    ];

    for (const service of services) {
      try {
        const formData = new FormData();
        formData.append('file', pdfFile);

        const response = await fetch(service.url, {
          method: 'POST',
          body: formData,
        });

        if (response.ok) {
          const fileUrl = await service.parseResponse(response);
          console.log(`成功上傳到 ${service.name}:`, fileUrl);
          return fileUrl;
        }
      } catch (error) {
        console.warn(`${service.name} 上傳失敗:`, error);
        continue;
      }
    }

    throw new Error('所有免費雲端服務都無法使用。建議配置 Google Drive 或自定義雲端服務。');
  };

  // 生成分享連結（預設使用雲端）
  const generateShareLink = async () => {
    if (!file) {
      alert('請先上傳PDF檔案');
      return;
    }

    try {
      setIsLoading(true);
      
      const currentUrl = window.location.origin + window.location.pathname;
      const fileSizeMB = file.size / 1024 / 1024;

      // 使用雲端上傳
      try {
        const cloudUrl = await uploadToCloud(file);
        // 生成包含雲端連結的分享URL
        const shareUrl = `${currentUrl}?cloud=${encodeURIComponent(cloudUrl)}`;
        setShareLink(shareUrl);
        setIsLoading(false);
        alert(`已上傳到雲端並生成分享連結！\n\n檔案大小：${fileSizeMB.toFixed(2)}MB\n雲端連結：${cloudUrl}\n\n此連結可在任何設備和瀏覽器中打開。`);
      } catch (cloudError) {
        console.error('雲端上傳失敗:', cloudError);
        setIsLoading(false);
        const errorMessage = cloudError instanceof Error ? cloudError.message : '未知錯誤';
        alert(`雲端上傳失敗：${errorMessage}\n\n請檢查：\n1. 網路連線是否正常\n2. 雲端服務設置是否正確\n3. 檔案是否過大\n\n建議前往「管理設定」檢查雲端服務配置。`);
      }
    } catch (error) {
      console.error('生成分享連結失敗:', error);
      setIsLoading(false);
      const errorMessage = error instanceof Error ? error.message : '未知錯誤';
      alert(`生成分享連結失敗：${errorMessage}`);
    }
  };

  // 複製分享連結
  const copyShareLink = async () => {
    if (!shareLink) {
      await generateShareLink();
      return;
    }

    try {
      await navigator.clipboard.writeText(shareLink);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch (error) {
      console.error('複製連結失敗:', error);
      alert('複製連結失敗，請手動複製');
    }
  };

  // 下載PDF檔案
  const downloadPDF = () => {
    if (!file) return;
    
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name || 'document.pdf';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // 獲取頁面標籤文字
  const getPageLabel = (pageIndex: number, totalPages: number): string => {
    if (pageIndex === 0) {
      return '封面';
    } else if (pageIndex === 1) {
      return '封面裡';
    } else if (pageIndex === totalPages - 1) {
      return '封底';
    } else if (pageIndex === totalPages - 2) {
      return '封底裡';
    } else {
      // 內頁：第幾頁（從第1頁開始計算，封面和封面裡不算內頁）
      const innerPageNumber = pageIndex - 1;
      return `內頁第${innerPageNumber}頁`;
    }
  };

  const renderPage = (pageIndex: number) => {
    if (pages.length > 0) {
      return (
        <img 
          src={pages[pageIndex]} 
          alt={`Page ${pageIndex + 1}`}
          className="w-full h-full object-contain"
        />
      );
    } else {
      const pageData = testPageData[pageIndex];
      if (!pageData) return null;
      return (
        <div className={`${pageData.bg} w-full h-full flex items-center justify-center`}>
          <div className="text-center">
            <h2 className={`${pageData.text} text-4xl font-black mb-4`}>{pageData.title}</h2>
            <p className={`${pageData.text} text-xl font-medium`}>頁面 {pageIndex + 1}</p>
          </div>
        </div>
      );
    }
  };

  const renderSpread = () => {
    const totalPages = pages.length > 0 ? pages.length : testPageData.length;
    const isCover = currentPage === 0;
    const isBackCover = currentPage >= totalPages - 1;
    // 判斷是否還有下一頁：當前頁不是封底，且可以翻到下一頁
    // 如果當前頁+2 < totalPages，表示還有下一組雙頁
    // 如果當前頁+2 = totalPages - 1，表示下一頁是封底，也應該顯示按鈕
    const hasNextPage = currentPage < totalPages - 1;

    // 根據頁面方向計算尺寸
    const isLandscape = pageDimensions ? pageDimensions.width > pageDimensions.height : false;
    
    // 計算預覽尺寸，保持比例並適應容器
    let pageWidth: number;
    let pageHeight: number;
    
    if (pageDimensions) {
      // 根據頁面方向設定預覽尺寸
      if (isLandscape) {
        // 橫式：寬度優先
        const maxWidth = 1000; // 橫式雙頁最大寬度
        const maxHeight = 600; // 橫式最大高度
        const aspectRatio = pageDimensions.width / pageDimensions.height;
        
        // 單頁尺寸（封面/封底）
        const singlePageWidth = Math.min(600, maxWidth / 2);
        const singlePageHeight = singlePageWidth / aspectRatio;
        
        // 雙頁尺寸
        const doublePageWidth = Math.min(maxWidth, singlePageWidth * 2);
        const doublePageHeight = Math.min(maxHeight, singlePageHeight);
        
        pageWidth = isCover || isBackCover ? singlePageWidth : doublePageWidth;
        pageHeight = isCover || isBackCover ? singlePageHeight : doublePageHeight;
      } else {
        // 直式：高度優先
        const maxWidth = 1200; // 直式雙頁最大寬度
        const maxHeight = 800; // 直式最大高度
        const aspectRatio = pageDimensions.width / pageDimensions.height;
        
        // 單頁尺寸（封面/封底）
        const singlePageHeight = Math.min(800, maxHeight);
        const singlePageWidth = singlePageHeight * aspectRatio;
        
        // 雙頁尺寸
        const doublePageWidth = Math.min(maxWidth, singlePageWidth * 2);
        const doublePageHeight = Math.min(maxHeight, singlePageHeight);
        
        pageWidth = isCover || isBackCover ? singlePageWidth : doublePageWidth;
        pageHeight = isCover || isBackCover ? singlePageHeight : doublePageHeight;
      }
    } else {
      // 預設尺寸（測試頁面或未載入時）
      pageWidth = isCover || isBackCover ? 600 : 1200;
      pageHeight = isCover || isBackCover ? 800 : 800;
    }

    if (isCover) {
      return (
        <div className="flex flex-col justify-center items-center w-full h-full relative">
          <div 
            className="relative bg-white shadow-md border border-[#e8e6e0] rounded-lg overflow-hidden"
            style={{
              width: `${pageWidth}px`,
              height: `${pageHeight}px`,
            }}
          >
            {renderPage(0)}
          </div>
          {/* 頁面標籤 */}
          <div className="mt-4 text-sm font-medium text-[#6b6b6b]">
            {getPageLabel(0, totalPages)}
          </div>
          {/* 下一頁按鈕 */}
          {totalPages > 1 && (
            <button
              onClick={handleNextPage}
              className="absolute right-8 top-1/2 -translate-y-1/2 z-30 bg-white/90 backdrop-blur-sm hover:bg-white rounded-full p-4 shadow-md border border-[#e8e6e0] transition-all hover:scale-110"
            >
              <ArrowRight className="w-6 h-6 text-[#2d2d2d]" />
            </button>
          )}
        </div>
      );
    }

    if (isBackCover) {
      return (
        <div className="flex flex-col justify-center items-center w-full h-full relative">
          <div 
            className="relative bg-white shadow-md border border-[#e8e6e0] rounded-lg overflow-hidden"
            style={{
              width: `${pageWidth}px`,
              height: `${pageHeight}px`,
            }}
          >
            {renderPage(totalPages - 1)}
          </div>
          {/* 頁面標籤 */}
          <div className="mt-4 text-sm font-medium text-[#6b6b6b]">
            {getPageLabel(totalPages - 1, totalPages)}
          </div>
          {/* 上一頁按鈕 */}
          <button
            onClick={handlePrevPage}
            className="absolute left-8 top-1/2 -translate-y-1/2 z-30 bg-white/90 backdrop-blur-sm hover:bg-white rounded-full p-4 shadow-md border border-[#e8e6e0] transition-all hover:scale-110"
          >
              <ArrowLeft className="w-6 h-6 text-[#2d2d2d]" />
          </button>
        </div>
      );
    }

    return (
      <div className="flex flex-col justify-center items-center w-full h-full relative">
        {/* 上一頁按鈕 */}
        <button
          onClick={handlePrevPage}
          className="absolute left-8 top-1/2 -translate-y-1/2 z-30 bg-white/90 hover:bg-white rounded-full p-4 shadow-lg transition-all hover:scale-110"
        >
              <ArrowLeft className="w-6 h-6 text-[#2d2d2d]" />
        </button>

        <div 
          className="flex relative"
          style={{
            width: `${pageWidth}px`,
            height: `${pageHeight}px`,
          }}
        >
          {/* 左頁 */}
          <div 
            className="w-1/2 h-full relative overflow-hidden bg-white border-r-2 border-[#e8e6e0]"
            style={{
              boxShadow: 'inset -6px 0 12px -6px rgba(0,0,0,0.15)',
            }}
          >
            {renderPage(currentPage)}
            {/* 左頁右側陰影 */}
            <div 
              className="absolute right-0 top-0 bottom-0 pointer-events-none z-10"
              style={{
                width: '3px',
                background: 'linear-gradient(to left, rgba(0,0,0,0.12), transparent)',
              }}
            ></div>
          </div>
          
          {/* 裝訂邊陰影 */}
          <div 
            className="absolute left-1/2 top-0 bottom-0 pointer-events-none z-10"
            style={{
              width: '5px',
              transform: 'translateX(-50%)',
              background: 'linear-gradient(to right, rgba(0,0,0,0.12), rgba(0,0,0,0.2), rgba(0,0,0,0.12))',
              boxShadow: 'inset 0 0 15px rgba(0,0,0,0.15)',
            }}
          ></div>
          
          {/* 右頁 */}
          <div 
            className="w-1/2 h-full relative overflow-hidden bg-white"
            style={{
              boxShadow: 'inset 8px 0 15px -8px rgba(0,0,0,0.2)',
            }}
          >
            {renderPage(currentPage + 1)}
            {/* 右頁左側陰影 */}
            <div 
              className="absolute left-0 top-0 bottom-0 pointer-events-none z-10"
              style={{
                width: '3px',
                background: 'linear-gradient(to right, rgba(0,0,0,0.15), transparent)',
              }}
            ></div>
          </div>
        </div>

        {/* 頁面標籤 - 顯示左頁和右頁的標籤 */}
        <div className="mt-4 flex gap-8" style={{ width: `${pageWidth}px` }}>
          <div className="flex-1 text-center text-sm font-medium text-slate-600">
            {getPageLabel(currentPage, totalPages)}
          </div>
          <div className="flex-1 text-center text-sm font-medium text-slate-600">
            {getPageLabel(currentPage + 1, totalPages)}
          </div>
        </div>

        {/* 下一頁按鈕 - 只在有下一頁時顯示 */}
        {hasNextPage && (
          <button
            onClick={handleNextPage}
            className="absolute right-8 top-1/2 -translate-y-1/2 z-30 bg-white/90 backdrop-blur-sm hover:bg-white rounded-full p-4 shadow-md border border-[#e8e6e0] transition-all hover:scale-110"
          >
            <ArrowRight className="w-6 h-6 text-slate-700" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className={`h-full flex flex-col ${isSharedView ? 'gap-0' : 'gap-6'}`}>
      {/* 工具欄 - 分享模式時隱藏 */}
      {!isSharedView && (
        <div className="bg-white/80 backdrop-blur-sm p-6 rounded-3xl border border-[#e8e6e0] flex items-center justify-between gap-4 shadow-sm">
          <button 
            onClick={() => fileInputRef.current?.click()} 
            className="flex items-center gap-3 px-8 py-4 bg-[#fef7ed] text-[#d97706] rounded-2xl font-semibold hover:bg-[#fed7aa] transition-all"
          >
            <Layout className="w-5 h-5" /> 更換 PDF
          </button>

          {/* 生成分享連結按鈕 */}
          {file && (
          <div className="flex items-center gap-3">
            {/* 文件大小提示 */}
            <div className="text-xs text-[#8a8a8a]">
              {file.size > 10 * 1024 * 1024 ? (
                <span className="text-[#d97706] font-medium">
                  大文件 ({(file.size / 1024 / 1024).toFixed(2)}MB)
                </span>
              ) : (
                <span>{(file.size / 1024 / 1024).toFixed(2)}MB</span>
              )}
            </div>
            
            {/* 下載按鈕 */}
            <button
              onClick={downloadPDF}
              className="flex items-center gap-2 px-4 py-2 bg-[#e8f5e8] text-[#16a34a] rounded-xl font-medium hover:bg-[#d1fae5] transition-colors"
              title="下載PDF檔案"
            >
              <Download className="w-4 h-4" /> 下載
            </button>

            {/* 生成分享連結 */}
            <button
              onClick={generateShareLink}
              disabled={isLoading}
              className="flex items-center gap-2 px-6 py-3 bg-[#e8f0f5] text-[#5b8fa3] rounded-xl font-medium hover:bg-[#d1e7dd] transition-colors disabled:opacity-50"
            >
              <Cloud className="w-4 h-4" /> {isLoading ? '上傳中...' : '生成雲端連結'}
            </button>
            
            {shareLink && (
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2 bg-white/80 rounded-xl px-4 py-2 border border-[#e8e6e0]">
                  <input
                    type="text"
                    value={shareLink}
                    readOnly
                    className="text-xs text-[#6b6b6b] bg-transparent outline-none min-w-[300px] max-w-[400px]"
                  />
                  <button
                    onClick={copyShareLink}
                    className="flex items-center gap-1 px-3 py-1 bg-white rounded-lg hover:bg-[#f5f5f0] transition-colors"
                    title="複製連結"
                  >
                    {linkCopied ? (
                      <>
                        <Check className="w-4 h-4 text-[#16a34a]" />
                        <span className="text-xs text-[#16a34a]">已複製</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 text-[#6b6b6b]" />
                        <span className="text-xs text-[#6b6b6b]">複製</span>
                      </>
                    )}
                  </button>
                </div>
                {shareLink.includes('?cloud=') && (
                  <div className="text-xs text-green-600 px-2">
                    ✓ 雲端連結：可在任何設備和瀏覽器中打開，支持大文件
                  </div>
                )}
                {shareLink.includes('?id=') && (
                  <div className="text-xs text-orange-600 px-2">
                    {shareLink.includes('?cloud=') && (
                      <div className="text-xs text-green-600 px-2">
                        ✓ 雲端連結：可在任何設備和瀏覽器中打開，支持大文件
                      </div>
                    )}
                    {shareLink.includes('?id=') && (
                      <div className="text-xs text-orange-600 px-2">
                        ⚠️ 本地存儲連結：僅限同一瀏覽器使用
                      </div>
                    )}
                    {shareLink.includes('?pdf=') && file.size > 10 * 1024 * 1024 && (
                      <div className="text-xs text-blue-600 px-2">
                        ✓ 跨設備連結：可在任何設備和瀏覽器中打開
                      </div>
                    )}
                  </div>
                )}
                {shareLink.includes('?pdf=') && file.size > 10 * 1024 * 1024 && (
                  <div className="text-xs text-blue-600 px-2">
                    ✓ 跨設備連結：可在任何設備和瀏覽器中打開
                  </div>
                )}
              </div>
            )}
          </div>
          )}
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={(e) => {
              const selectedFile = e.target.files?.[0];
              if (selectedFile) {
                setFile(selectedFile);
              }
            }} 
            accept="application/pdf" 
            className="hidden" 
          />

          <div className="flex items-center bg-[#2d2d2d] rounded-full p-2 shadow-sm">
            <button 
              onClick={handlePrevPage}
              className="p-4 text-white hover:bg-white/10 rounded-full transition-all disabled:opacity-20"
              disabled={currentPage === 0}
            >
              <ChevronLeft />
            </button>
            <span className="px-8 text-xs font-semibold text-white">
              {currentPage === 0 ? '封面' : `第 ${currentPage + 1}-${currentPage + 2} 頁`}
            </span>
            <button 
              onClick={handleNextPage}
              className="p-4 text-white hover:bg-white/10 rounded-full transition-all disabled:opacity-20"
              disabled={currentPage >= (pages.length > 0 ? pages.length - 1 : testPageData.length - 1)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
      )}

      <div 
        ref={containerRef}
        className={`flex-1 ${isSharedView ? 'rounded-none bg-[#faf9f6] border-0' : 'rounded-3xl bg-[#f5f5f0] border-4 border-white'} min-h-[600px] flex items-center justify-center relative overflow-hidden ${isSharedView ? 'p-4' : 'p-8'}`}
      >
        {!file && pages.length === 0 ? (
          <div className="text-center">
            <BookOpen className="w-20 h-20 text-[#d97706] mx-auto mb-6" />
            <h2 className="text-3xl font-bold mb-4 text-[#2d2d2d]">3D 電子書模式</h2>
            <button onClick={() => fileInputRef.current?.click()} className="px-10 py-4 bg-[#d97706] text-white rounded-2xl font-semibold hover:bg-[#b45309] transition-all">
              點擊上傳 PDF
            </button>
          </div>
        ) : isLoading ? (
          <Loader2 className="w-12 h-12 text-[#d97706] animate-spin" />
        ) : (
          renderSpread()
        )}
      </div>
    </div>
  );
};

export default FlipbookViewer;
