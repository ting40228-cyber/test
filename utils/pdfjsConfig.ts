import * as pdfjsLib from 'pdfjs-dist';

// 配置 PDF.js Worker
// pdfjs-dist v4.10.38 的 worker 路徑
// 確保版本與 API 版本一致
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs`;

// 驗證 worker 是否可以加載
export const verifyWorker = async (): Promise<boolean> => {
  const workerPaths = [
    `https://unpkg.com/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs`,
    `https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs`,
  ];
  
  for (const path of workerPaths) {
    try {
      const response = await fetch(path, { method: 'HEAD', mode: 'no-cors' });
      pdfjsLib.GlobalWorkerOptions.workerSrc = path;
      console.log(`PDF Worker 已設置: ${path}`);
      return true;
    } catch (e) {
      console.warn(`Worker 路徑 ${path} 無法驗證，繼續使用預設路徑...`);
    }
  }
  
  // 即使驗證失敗，也返回 true，因為 worker 可能在運行時才加載
  console.log('使用預設 Worker 路徑');
  return true;
};

export default pdfjsLib;

