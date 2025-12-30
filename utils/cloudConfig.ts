// 雲端服務配置
export interface CloudConfig {
  provider: 'google' | 'custom' | 'free';
  // Google Drive API 配置
  googleApiKey?: string;
  googleClientId?: string;
  // 自定義雲端服務配置
  customUploadUrl?: string;
  customApiKey?: string;
}

// 從 localStorage 讀取配置
export const getCloudConfig = (): CloudConfig => {
  try {
    const saved = localStorage.getItem('cloudConfig');
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (error) {
    console.error('讀取雲端配置失敗:', error);
  }
  
  // 預設使用免費服務
  return {
    provider: 'free'
  };
};

// 保存配置到 localStorage
export const saveCloudConfig = (config: CloudConfig): void => {
  try {
    localStorage.setItem('cloudConfig', JSON.stringify(config));
  } catch (error) {
    console.error('保存雲端配置失敗:', error);
  }
};


