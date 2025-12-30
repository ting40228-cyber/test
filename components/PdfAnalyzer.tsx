import React, { useState, useRef, useMemo, useEffect } from 'react';
import pdfjsLib, { verifyWorker } from '../utils/pdfjsConfig';
import { Upload, FileCheck, Palette, Ruler, Calculator, Maximize, Copy, Check, RefreshCw } from 'lucide-react';

interface PdfAnalyzerProps {
  onTransfer: (data: { totalPages: number; colorCount: number; bwCount: number }) => void;
}

interface PageResult {
  pageNumber: number;
  isColor: boolean;
  thumbnail: string;
  width: number;
  height: number;
}

const PdfAnalyzer: React.FC<PdfAnalyzerProps> = ({ onTransfer }) => {
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<PageResult[]>([]);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [workerReady, setWorkerReady] = useState(false);
  const [copiedColor, setCopiedColor] = useState(false);
  const [copiedBw, setCopiedBw] = useState(false);

  useEffect(() => {
    // 驗證 worker 是否可用
    verifyWorker().then(setWorkerReady).catch(() => setWorkerReady(false));
  }, []);

  const analyzePdf = async () => {
    if (!workerReady) {
      alert('PDF Worker 尚未準備就緒，請稍候再試');
      return;
    }
    if (!file) return;
    setIsProcessing(true);
    setProgress(0);
    const newResults = [];
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 1 });
        
        const renderViewport = page.getViewport({ scale: 0.5 });
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d', { willReadFrequently: true });
        
        if (!context) continue;
        
        canvas.height = renderViewport.height;
        canvas.width = renderViewport.width;
        
        // 修正：在 v4 中，確保傳入 canvas 元素以符合某些環境下的類型偵測
        await page.render({ 
          canvasContext: context, 
          viewport: renderViewport,
          // @ts-ignore - canvas 參數在某些環境下需要但類型定義可能不完整
          canvas: canvas
        }).promise;
        
        const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
        let isColor = false;
        for (let j = 0; j < data.length; j += 16) {
          if (Math.abs(data[j] - data[j+1]) > 18 || Math.abs(data[j+1] - data[j+2]) > 18) {
            isColor = true;
            break;
          }
        }

        newResults.push({ 
          pageNumber: i, 
          isColor, 
          thumbnail: canvas.toDataURL('image/jpeg', 0.6),
          width: renderViewport.width,
          height: renderViewport.height
        });
        setProgress(Math.round((i / pdf.numPages) * 100));
      }
      setResults(newResults);
    } catch (error) {
      console.error('PDF 分析錯誤:', error);
      const errorMessage = error instanceof Error ? error.message : '未知錯誤';
      alert(`分析失敗: ${errorMessage}\n\n請檢查：\n1. PDF 檔案是否損壞\n2. 檔案是否受密碼保護\n3. 瀏覽器控制台是否有更多錯誤訊息`);
    } finally {
      setIsProcessing(false);
    }
  };

  // 將頁碼數組轉換為範圍格式，例如：[1,3,4,5,6,7,8,9,11,12,13] -> "1,3-9,11-13"
  const formatPageRanges = (pageNumbers: number[]): string => {
    if (pageNumbers.length === 0) return '';
    if (pageNumbers.length === 1) return pageNumbers[0].toString();
    
    const sorted = [...pageNumbers].sort((a, b) => a - b);
    const ranges: string[] = [];
    let start = sorted[0];
    let end = sorted[0];
    
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i] === end + 1) {
        // 連續的頁碼，擴展範圍
        end = sorted[i];
      } else {
        // 不連續，保存當前範圍並開始新範圍
        if (start === end) {
          ranges.push(start.toString());
        } else {
          ranges.push(`${start}-${end}`);
        }
        start = sorted[i];
        end = sorted[i];
      }
    }
    
    // 處理最後一個範圍
    if (start === end) {
      ranges.push(start.toString());
    } else {
      ranges.push(`${start}-${end}`);
    }
    
    return ranges.join(',');
  };

  const stats = useMemo(() => {
    if (results.length === 0) return null;
    
    const colorPages = results.filter(r => r.isColor).map(r => r.pageNumber);
    const bwPages = results.filter(r => !r.isColor).map(r => r.pageNumber);
    
    const color = colorPages.length;
    const bw = bwPages.length;
    
    return { 
      color, 
      bw, 
      total: results.length,
      colorPageRanges: formatPageRanges(colorPages),
      bwPageRanges: formatPageRanges(bwPages)
    };
  }, [results]);

  return (
    <div className="space-y-8 animate-in fade-in">
      <div className="bg-white/80 backdrop-blur-sm rounded-3xl border border-[#e8e6e0] p-12 text-center shadow-sm">
        <div className="mb-6 inline-flex p-6 rounded-2xl bg-[#fef7ed] text-[#d97706]">
          <div className="w-10 h-10 rounded-xl bg-[#fed7aa] flex items-center justify-center">
            <Upload className="w-6 h-6" />
          </div>
        </div>
        <h3 className="text-3xl font-bold text-[#2d2d2d] mb-2">影城 PDF 印前分析系統</h3>
        <p className="text-[#6b6b6b] mb-10 font-medium">免安裝、免編譯，直接在瀏覽器運行</p>
        
        <div className="max-w-md mx-auto flex flex-col items-center gap-5">
           <input type="file" ref={fileInputRef} onChange={(e) => setFile(e.target.files?.[0] || null)} accept="application/pdf" className="hidden" />
           <button onClick={() => fileInputRef.current?.click()} className="w-full px-8 py-6 border-2 border-dashed border-[#d4d4d4] rounded-2xl font-medium text-[#6b6b6b] hover:border-[#d97706] hover:bg-[#fef7ed]/50 transition-all bg-white/50">
             {file ? file.name : '點擊選擇 PDF 檔案'}
           </button>
           {file && !isProcessing && results.length === 0 && (
             <button onClick={analyzePdf} className="w-full py-6 bg-[#2d2d2d] text-white rounded-2xl font-semibold shadow-md hover:bg-[#1a1a1a] transition-all flex items-center justify-center gap-2">
               <Maximize className="w-5 h-5 text-[#fed7aa]" /> 啟動分析
             </button>
           )}
        </div>

        {isProcessing && (
          <div className="mt-12 max-w-sm mx-auto">
            <div className="w-full bg-[#f5f5f0] h-3 rounded-full overflow-hidden p-1">
              <div className="bg-[#d97706] h-full rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}
      </div>

      {stats && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button 
              onClick={() => {
                setFile(null);
                setResults([]);
                setProgress(0);
                if (fileInputRef.current) {
                  fileInputRef.current.value = '';
                }
              }}
              className="px-6 py-3 bg-white/80 hover:bg-white border border-[#e8e6e0] text-[#6b6b6b] rounded-2xl font-medium text-sm shadow-sm flex items-center justify-center gap-2 transition-all"
            >
              <RefreshCw className="w-4 h-4" /> 更換分析檔案
            </button>
          </div>
          <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 lg:col-span-4 bg-[#fef7ed] p-8 rounded-3xl border border-[#fed7aa]/30 shadow-sm">
             <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-white/80 p-4 sm:p-6 rounded-2xl text-center border border-[#fed7aa]/20 min-h-[120px] flex flex-col justify-center relative shadow-sm">
                  <p className="text-[10px] font-semibold text-[#d97706] uppercase mb-2">彩色</p>
                  <div className="flex items-center justify-center">
                    <h6 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-[1] whitespace-nowrap select-none text-[#2d2d2d]">{String(stats.color)}</h6>
                  </div>
                </div>
                <div className="bg-white/80 p-4 sm:p-6 rounded-2xl text-center border border-[#e8e6e0] min-h-[120px] flex flex-col justify-center relative shadow-sm">
                  <p className="text-[10px] font-semibold text-[#6b6b6b] uppercase mb-2">黑白</p>
                  <div className="flex items-center justify-center">
                    <h6 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-[1] whitespace-nowrap select-none text-[#2d2d2d]">{String(stats.bw)}</h6>
                  </div>
                </div>
             </div>
             
             {/* 頁碼範圍顯示 */}
             <div className="mb-6 space-y-3">
               {stats.colorPageRanges && (
                 <div className="bg-white/80 p-4 rounded-xl border border-[#fed7aa]/20 overflow-hidden shadow-sm">
                   <div className="flex items-center justify-between mb-2">
                     <p className="text-[9px] font-semibold text-[#d97706] uppercase tracking-wider">彩色頁碼</p>
                     <button
                       onClick={async () => {
                         await navigator.clipboard.writeText(stats.colorPageRanges);
                         setCopiedColor(true);
                         setTimeout(() => setCopiedColor(false), 2000);
                       }}
                       className="p-1 hover:bg-[#fed7aa]/30 rounded transition-colors"
                       title="複製頁碼"
                     >
                       {copiedColor ? (
                         <Check className="w-3 h-3 text-[#16a34a]" />
                       ) : (
                         <Copy className="w-3 h-3 text-[#6b6b6b]" />
                       )}
                     </button>
                   </div>
                   <p className="text-[10px] font-medium text-[#2d2d2d] whitespace-nowrap overflow-x-auto">{stats.colorPageRanges}</p>
                 </div>
               )}
               {stats.bwPageRanges && (
                 <div className="bg-white/80 p-4 rounded-xl border border-[#e8e6e0] overflow-hidden shadow-sm">
                   <div className="flex items-center justify-between mb-2">
                     <p className="text-[9px] font-semibold text-[#6b6b6b] uppercase tracking-wider">黑白頁碼</p>
                     <button
                       onClick={async () => {
                         await navigator.clipboard.writeText(stats.bwPageRanges);
                         setCopiedBw(true);
                         setTimeout(() => setCopiedBw(false), 2000);
                       }}
                       className="p-1 hover:bg-[#f5f5f0] rounded transition-colors"
                       title="複製頁碼"
                     >
                       {copiedBw ? (
                         <Check className="w-3 h-3 text-[#16a34a]" />
                       ) : (
                         <Copy className="w-3 h-3 text-[#6b6b6b]" />
                       )}
                     </button>
                   </div>
                   <p className="text-[10px] font-medium text-[#2d2d2d] whitespace-nowrap overflow-x-auto">{stats.bwPageRanges}</p>
                 </div>
               )}
             </div>
             
             <button onClick={() => onTransfer({ totalPages: stats.total, colorCount: stats.color, bwCount: stats.bw })} className="w-full py-5 bg-[#d97706] text-white rounded-2xl font-semibold text-sm shadow-md hover:bg-[#b45309] transition-all flex items-center justify-center gap-2">
               <Calculator className="w-4 h-4" /> 傳送至智慧報價
             </button>
          </div>
          <div className="col-span-12 lg:col-span-8 bg-white/80 backdrop-blur-sm p-8 rounded-3xl border border-[#e8e6e0] shadow-sm overflow-y-auto" style={{ maxHeight: 'calc(100vh - 200px)' }}>
            <div className="grid grid-cols-6 gap-3">
             {results.map(res => {
               const aspectRatio = res.width / res.height;
               const borderColor = res.isColor ? 'border-orange-500' : 'border-black';
               return (
                <div key={res.pageNumber} className={`relative rounded-lg border-2 ${borderColor} bg-white overflow-hidden`}>
                   <div className="w-full bg-white flex items-center justify-center overflow-hidden relative" style={{ aspectRatio: aspectRatio }}>
                     <img src={res.thumbnail} className="w-full h-full object-contain" alt={`Page ${res.pageNumber}`} />
                     <div className="absolute top-2 left-2 bg-white/90 backdrop-blur-sm text-slate-700 px-2 py-0.5 rounded text-[11px] font-medium shadow-sm">
                       {res.pageNumber}
                     </div>
                   </div>
                </div>
               );
             })}
            </div>
          </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PdfAnalyzer;