import React, { useState, useEffect } from 'react';
import { Cloud, Check, X } from 'lucide-react';
import { getCloudConfig, saveCloudConfig, CloudConfig } from '../utils/cloudConfig';

interface CloudSettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

const CloudSettings: React.FC<CloudSettingsProps> = ({ isOpen, onClose }) => {
  const [cloudConfig, setCloudConfig] = useState<CloudConfig>(getCloudConfig());
  const [configSaved, setConfigSaved] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCloudConfig(getCloudConfig());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-[#2d2d2d]/50 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white/95 backdrop-blur-sm rounded-2xl p-6 max-w-md w-full mx-4 shadow-md border border-[#e8e6e0]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-semibold flex items-center gap-2 text-[#2d2d2d]">
            <div className="w-5 h-5 rounded-lg bg-[#e8f0f5] flex items-center justify-center">
              <Cloud className="w-4 h-4 text-[#5b8fa3]" />
            </div>
            雲端服務設置
          </h3>
          <button
            onClick={onClose}
            className="p-1 hover:bg-[#f5f5f0] rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-[#8a8a8a]" />
          </button>
        </div>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">選擇服務提供商</label>
            <select
              value={cloudConfig.provider}
              onChange={(e) => {
                const newConfig = { ...cloudConfig, provider: e.target.value as CloudConfig['provider'] };
                setCloudConfig(newConfig);
                saveCloudConfig(newConfig);
                setConfigSaved(true);
                setTimeout(() => setConfigSaved(false), 2000);
              }}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="free">免費服務（預設，無需配置）</option>
              <option value="google">Google Drive（需要配置）</option>
              <option value="custom">自定義雲端服務</option>
            </select>
          </div>

          {cloudConfig.provider === 'google' && (
            <div className="space-y-3 p-4 bg-blue-50 rounded-lg">
              <p className="text-xs text-blue-800 mb-2">
                <strong>Google Drive 設置步驟：</strong>
              </p>
              <ol className="text-xs text-blue-700 space-y-1 list-decimal list-inside">
                <li>前往 <a href="https://console.cloud.google.com" target="_blank" rel="noopener noreferrer" className="underline">Google Cloud Console</a></li>
                <li>創建新專案或選擇現有專案</li>
                <li>啟用 Google Drive API</li>
                <li>創建 OAuth 2.0 憑證</li>
                <li>將 Client ID 填入下方</li>
              </ol>
              <div className="mt-3">
                <label className="block text-sm font-medium text-slate-700 mb-1">Google Client ID</label>
                <input
                  type="text"
                  value={cloudConfig.googleClientId || ''}
                  onChange={(e) => {
                    const newConfig = { ...cloudConfig, googleClientId: e.target.value };
                    setCloudConfig(newConfig);
                    saveCloudConfig(newConfig);
                    setConfigSaved(true);
                    setTimeout(() => setConfigSaved(false), 2000);
                  }}
                  placeholder="輸入 Google OAuth Client ID"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <p className="text-xs text-slate-500 mt-2">
                ⚠️ Google Drive 上傳功能需要額外實現 OAuth 認證流程，目前建議使用免費服務或自定義服務。
              </p>
            </div>
          )}

          {cloudConfig.provider === 'custom' && (
            <div className="space-y-3 p-4 bg-green-50 rounded-lg">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">上傳 API URL</label>
                <input
                  type="text"
                  value={cloudConfig.customUploadUrl || ''}
                  onChange={(e) => {
                    const newConfig = { ...cloudConfig, customUploadUrl: e.target.value };
                    setCloudConfig(newConfig);
                    saveCloudConfig(newConfig);
                    setConfigSaved(true);
                    setTimeout(() => setConfigSaved(false), 2000);
                  }}
                  placeholder="https://your-api.com/upload"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">API Key（可選）</label>
                <input
                  type="text"
                  value={cloudConfig.customApiKey || ''}
                  onChange={(e) => {
                    const newConfig = { ...cloudConfig, customApiKey: e.target.value };
                    setCloudConfig(newConfig);
                    saveCloudConfig(newConfig);
                    setConfigSaved(true);
                    setTimeout(() => setConfigSaved(false), 2000);
                  }}
                  placeholder="輸入 API Key（如果需要）"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <p className="text-xs text-slate-500">
                API 應返回 JSON 格式：<code className="bg-white px-1 rounded">{"{url: '文件URL'}"}</code>
              </p>
            </div>
          )}

          {cloudConfig.provider === 'free' && (
            <div className="p-4 bg-slate-50 rounded-lg">
              <p className="text-sm text-slate-600">
                使用免費的臨時文件存儲服務（0x0.st, file.io, tmpfiles.org 等）。<br/>
                無需配置，但服務可能不穩定。建議大文件使用自定義雲端服務。
              </p>
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between">
          {configSaved && (
            <div className="text-xs text-green-600 flex items-center gap-1">
              <Check className="w-3 h-3" /> 配置已保存
            </div>
          )}
          <div className="flex gap-3 ml-auto">
            <button
              onClick={() => {
                saveCloudConfig(cloudConfig);
                setConfigSaved(true);
                setTimeout(() => {
                  setConfigSaved(false);
                  onClose();
                }, 500);
              }}
              className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
            >
              保存並關閉
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
            >
              關閉
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CloudSettings;

