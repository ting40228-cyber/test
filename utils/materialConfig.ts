// 材質配置管理
export interface MaterialConfig {
  materials: string[];
}

// 從 localStorage 讀取配置
export const getMaterialConfig = (): MaterialConfig => {
  try {
    const saved = localStorage.getItem('materialConfig');
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (error) {
    console.error('讀取材質配置失敗:', error);
  }
  
  // 預設材質選項
  return {
    materials: [
      '銅版紙', '美術紙', '相片紙', '合成紙', '牛皮紙', 
      '卡紙', '貼紙', '透明片', '布類', '其他'
    ]
  };
};

// 保存配置到 localStorage
export const saveMaterialConfig = (config: MaterialConfig): void => {
  try {
    localStorage.setItem('materialConfig', JSON.stringify(config));
  } catch (error) {
    console.error('保存材質配置失敗:', error);
  }
};


