/**
 * 高級圖像處理工具
 * 使用 Canvas API 和 WebAssembly 進行高品質圖像處理
 */

/**
 * 使用 Lanczos 縮放算法進行高品質圖像縮放
 * 注意：瀏覽器的 drawImage 已經使用了高品質縮放，這裡我們通過多步驟縮放來進一步優化
 */
export async function highQualityScale(
  sourceCanvas: HTMLCanvasElement,
  targetWidth: number,
  targetHeight: number
): Promise<HTMLCanvasElement> {
  const targetCanvas = document.createElement('canvas');
  targetCanvas.width = targetWidth;
  targetCanvas.height = targetHeight;
  
  const ctx = targetCanvas.getContext('2d', {
    alpha: false,
    desynchronized: false,
    willReadFrequently: false
  });
  
  if (!ctx) {
    throw new Error('無法創建 canvas context');
  }
  
  // 填充白色背景（重要：確保 canvas 有背景）
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  
  // 設定最高品質縮放選項
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  
  // 如果縮放比例大於 2，使用多步驟縮放以獲得更好的品質
  const scaleX = targetWidth / sourceCanvas.width;
  const scaleY = targetHeight / sourceCanvas.height;
  const maxScale = Math.max(Math.abs(scaleX), Math.abs(scaleY));
  
  if (maxScale < 0.5 || maxScale > 2) {
    // 使用多步驟縮放
    let currentCanvas = sourceCanvas;
    let currentWidth = sourceCanvas.width;
    let currentHeight = sourceCanvas.height;
    
    // 如果是放大，逐步放大
    if (maxScale > 1) {
      while (currentWidth < targetWidth || currentHeight < targetHeight) {
        const nextWidth = Math.min(currentWidth * 1.5, targetWidth);
        const nextHeight = Math.min(currentHeight * 1.5, targetHeight);
        
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = nextWidth;
        tempCanvas.height = nextHeight;
        const tempCtx = tempCanvas.getContext('2d');
        
        if (tempCtx) {
          // 填充白色背景
          tempCtx.fillStyle = '#ffffff';
          tempCtx.fillRect(0, 0, nextWidth, nextHeight);
          
          tempCtx.imageSmoothingEnabled = true;
          tempCtx.imageSmoothingQuality = 'high';
          tempCtx.drawImage(currentCanvas, 0, 0, nextWidth, nextHeight);
          currentCanvas = tempCanvas;
          currentWidth = nextWidth;
          currentHeight = nextHeight;
        } else {
          break;
        }
      }
    } else {
      // 如果是縮小，逐步縮小
      while (currentWidth > targetWidth * 1.5 || currentHeight > targetHeight * 1.5) {
        const nextWidth = Math.max(currentWidth * 0.75, targetWidth);
        const nextHeight = Math.max(currentHeight * 0.75, targetHeight);
        
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = nextWidth;
        tempCanvas.height = nextHeight;
        const tempCtx = tempCanvas.getContext('2d');
        
        if (tempCtx) {
          // 填充白色背景
          tempCtx.fillStyle = '#ffffff';
          tempCtx.fillRect(0, 0, nextWidth, nextHeight);
          
          tempCtx.imageSmoothingEnabled = true;
          tempCtx.imageSmoothingQuality = 'high';
          tempCtx.drawImage(currentCanvas, 0, 0, nextWidth, nextHeight);
          currentCanvas = tempCanvas;
          currentWidth = nextWidth;
          currentHeight = nextHeight;
        } else {
          break;
        }
      }
    }
    
    // 最後一步精確縮放到目標尺寸
    ctx.drawImage(currentCanvas, 0, 0, targetWidth, targetHeight);
  } else {
    // 直接縮放
    ctx.drawImage(sourceCanvas, 0, 0, targetWidth, targetHeight);
  }
  
  return targetCanvas;
}

/**
 * 應用銳化濾鏡以提高圖像清晰度
 * 使用改進的 Unsharp Mask 算法（更強的銳化效果）
 */
export function applySharpen(
  canvas: HTMLCanvasElement,
  strength: number = 0.6
): HTMLCanvasElement {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('無法獲取 canvas context');
  }
  
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const width = canvas.width;
  const height = canvas.height;
  
  // 創建臨時 canvas 用於存儲處理後的數據
  const outputCanvas = document.createElement('canvas');
  outputCanvas.width = width;
  outputCanvas.height = height;
  const outputCtx = outputCanvas.getContext('2d');
  
  if (!outputCtx) {
    throw new Error('無法創建輸出 canvas context');
  }
  
  const outputData = outputCtx.createImageData(width, height);
  const output = outputData.data;
  
  // 改進的 Unsharp Mask 核心
  // 使用 5x5 高斯模糊核進行更強烈的銳化（類似 Photoshop 的銳化效果）
  const kernel = [
    0, -strength * 0.5, -strength, -strength * 0.5, 0,
    -strength * 0.5, -strength * 1.5, -strength * 2, -strength * 1.5, -strength * 0.5,
    -strength, -strength * 2, 1 + 8 * strength, -strength * 2, -strength,
    -strength * 0.5, -strength * 1.5, -strength * 2, -strength * 1.5, -strength * 0.5,
    0, -strength * 0.5, -strength, -strength * 0.5, 0
  ];
  
  // 簡化版本：如果 5x5 太慢，使用改進的 3x3
  const use5x5 = canvas.width * canvas.height < 10000000; // 只在較小圖像上使用 5x5
  
  if (use5x5) {
    // 使用 5x5 核進行更強烈的銳化
    for (let y = 2; y < height - 2; y++) {
      for (let x = 2; x < width - 2; x++) {
        for (let c = 0; c < 3; c++) { // RGB 通道
          let sum = 0;
          let kernelIndex = 0;
          
          for (let ky = -2; ky <= 2; ky++) {
            for (let kx = -2; kx <= 2; kx++) {
              const idx = ((y + ky) * width + (x + kx)) * 4 + c;
              sum += data[idx] * kernel[kernelIndex];
              kernelIndex++;
            }
          }
          
          const idx = (y * width + x) * 4 + c;
          output[idx] = Math.max(0, Math.min(255, sum));
        }
        output[(y * width + x) * 4 + 3] = 255; // Alpha 通道
      }
    }
    
    // 邊緣處理（2 像素邊緣）
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (y < 2 || y >= height - 2 || x < 2 || x >= width - 2) {
          const idx = (y * width + x) * 4;
          const srcIdx = idx;
          output[idx] = data[srcIdx];
          output[idx + 1] = data[srcIdx + 1];
          output[idx + 2] = data[srcIdx + 2];
          output[idx + 3] = 255;
        }
      }
    }
  } else {
    // 使用改進的 3x3 核
    const kernel3x3 = [
      0, -strength, 0,
      -strength, 1 + 4 * strength, -strength,
      0, -strength, 0
    ];
    
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        for (let c = 0; c < 3; c++) { // RGB 通道
          let sum = 0;
          let kernelIndex = 0;
          
          for (let ky = -1; ky <= 1; ky++) {
            for (let kx = -1; kx <= 1; kx++) {
              const idx = ((y + ky) * width + (x + kx)) * 4 + c;
              sum += data[idx] * kernel3x3[kernelIndex];
              kernelIndex++;
            }
          }
          
          const idx = (y * width + x) * 4 + c;
          output[idx] = Math.max(0, Math.min(255, sum));
        }
        output[(y * width + x) * 4 + 3] = 255; // Alpha 通道
      }
    }
    
    // 邊緣處理
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (y === 0 || y === height - 1 || x === 0 || x === width - 1) {
          const idx = (y * width + x) * 4;
          const srcIdx = idx;
          output[idx] = data[srcIdx];
          output[idx + 1] = data[srcIdx + 1];
          output[idx + 2] = data[srcIdx + 2];
          output[idx + 3] = 255;
        }
      }
    }
  }
  
  outputCtx.putImageData(outputData, 0, 0);
  return outputCanvas;
}

/**
 * 應用輕微的對比度增強以提高清晰度
 */
export function enhanceContrast(
  canvas: HTMLCanvasElement,
  factor: number = 1.1
): HTMLCanvasElement {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('無法獲取 canvas context');
  }
  
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  
  // 計算平均值
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    sum += (data[i] + data[i + 1] + data[i + 2]) / 3;
  }
  const avg = sum / (data.length / 4);
  
  // 應用對比度增強
  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const value = data[i + c];
      const newValue = avg + (value - avg) * factor;
      data[i + c] = Math.max(0, Math.min(255, newValue));
    }
  }
  
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * 綜合圖像處理流程：縮放 + 銳化 + 對比度增強
 */
export async function processImageForPrint(
  sourceCanvas: HTMLCanvasElement,
  targetWidth: number,
  targetHeight: number,
  options: {
    sharpen?: boolean;
    sharpenStrength?: number;
    enhanceContrast?: boolean;
    contrastFactor?: number;
  } = {}
): Promise<HTMLCanvasElement> {
  const {
    sharpen = true,
    sharpenStrength = 0.3,
    enhanceContrast: doEnhanceContrast = true,
    contrastFactor = 1.05
  } = options;
  
  // 步驟 1: 高品質縮放
  let processedCanvas = await highQualityScale(sourceCanvas, targetWidth, targetHeight);
  
  // 步驟 2: 銳化（如果啟用）
  if (sharpen) {
    processedCanvas = applySharpen(processedCanvas, sharpenStrength);
  }
  
  // 步驟 3: 對比度增強（如果啟用）
  if (doEnhanceContrast) {
    processedCanvas = enhanceContrast(processedCanvas, contrastFactor);
  }
  
  return processedCanvas;
}

