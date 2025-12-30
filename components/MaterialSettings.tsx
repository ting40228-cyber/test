import React, { useState, useEffect } from 'react';
import { Package, Plus, X, Check } from 'lucide-react';
import { getMaterialConfig, saveMaterialConfig, MaterialConfig } from '../utils/materialConfig';

interface MaterialSettingsProps {
  isOpen: boolean;
  onClose: () => void;
}

const MaterialSettings: React.FC<MaterialSettingsProps> = ({ isOpen, onClose }) => {
  const [materialConfig, setMaterialConfig] = useState<MaterialConfig>(getMaterialConfig());
  const [newMaterial, setNewMaterial] = useState('');
  const [configSaved, setConfigSaved] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMaterialConfig(getMaterialConfig());
    }
  }, [isOpen]);

  const handleAddMaterial = () => {
    if (newMaterial.trim() && !materialConfig.materials.includes(newMaterial.trim())) {
      const updatedMaterials = [...materialConfig.materials, newMaterial.trim()];
      const newConfig = { ...materialConfig, materials: updatedMaterials };
      setMaterialConfig(newConfig);
      saveMaterialConfig(newConfig);
      setNewMaterial('');
      setConfigSaved(true);
      setTimeout(() => setConfigSaved(false), 2000);
    }
  };

  const handleRemoveMaterial = (material: string) => {
    const updatedMaterials = materialConfig.materials.filter(m => m !== material);
    const newConfig = { ...materialConfig, materials: updatedMaterials };
    setMaterialConfig(newConfig);
    saveMaterialConfig(newConfig);
    setConfigSaved(true);
    setTimeout(() => setConfigSaved(false), 2000);
  };

  const handleReorder = (index: number, direction: 'up' | 'down') => {
    const materials = [...materialConfig.materials];
    if (direction === 'up' && index > 0) {
      [materials[index], materials[index - 1]] = [materials[index - 1], materials[index]];
    } else if (direction === 'down' && index < materials.length - 1) {
      [materials[index], materials[index + 1]] = [materials[index + 1], materials[index]];
    }
    const newConfig = { ...materialConfig, materials };
    setMaterialConfig(newConfig);
    saveMaterialConfig(newConfig);
    setConfigSaved(true);
    setTimeout(() => setConfigSaved(false), 2000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-[#2d2d2d]/50 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white/95 backdrop-blur-sm rounded-2xl p-6 max-w-2xl w-full mx-4 shadow-md max-h-[90vh] overflow-y-auto border border-[#e8e6e0]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-semibold flex items-center gap-2 text-[#2d2d2d]">
            <div className="w-5 h-5 rounded-lg bg-[#fef7ed] flex items-center justify-center">
              <Package className="w-4 h-4 text-[#d97706]" />
            </div>
            材質設定
          </h3>
          <button
            onClick={onClose}
            className="p-1 hover:bg-[#f5f5f0] rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-[#8a8a8a]" />
          </button>
        </div>
        
        <div className="space-y-4">
          {/* 新增材質 */}
          <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
            <label className="block text-sm font-medium text-slate-700 mb-2">新增材質</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newMaterial}
                onChange={(e) => setNewMaterial(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    handleAddMaterial();
                  }
                }}
                placeholder="輸入材質名稱"
                className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
              />
              <button
                onClick={handleAddMaterial}
                className="px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors flex items-center gap-2"
              >
                <Plus className="w-4 h-4" /> 新增
              </button>
            </div>
          </div>

          {/* 材質列表 */}
          <div className="p-4 bg-slate-50 rounded-lg border border-slate-200">
            <label className="block text-sm font-medium text-slate-700 mb-3">材質列表</label>
            {materialConfig.materials.length === 0 ? (
              <div className="text-sm text-slate-500 text-center py-4">尚無材質，請新增</div>
            ) : (
              <div className="space-y-2">
                {materialConfig.materials.map((material, index) => (
                  <div
                    key={material}
                    className="flex items-center gap-2 p-3 bg-white rounded-lg border border-slate-200 hover:border-orange-300 transition-colors"
                  >
                    <div className="flex-1 text-sm font-medium text-slate-700">{material}</div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleReorder(index, 'up')}
                        disabled={index === 0}
                        className="px-2 py-1 text-xs bg-slate-100 text-slate-600 rounded hover:bg-slate-200 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                        title="上移"
                      >
                        ↑
                      </button>
                      <button
                        onClick={() => handleReorder(index, 'down')}
                        disabled={index === materialConfig.materials.length - 1}
                        className="px-2 py-1 text-xs bg-slate-100 text-slate-600 rounded hover:bg-slate-200 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                        title="下移"
                      >
                        ↓
                      </button>
                      <button
                        onClick={() => handleRemoveMaterial(material)}
                        className="px-2 py-1 text-xs bg-red-100 text-red-600 rounded hover:bg-red-200 transition-colors"
                        title="刪除"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 提示 */}
          <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
            <p className="text-xs text-blue-700">
              💡 提示：材質會按照列表順序顯示在 PDF 轉 JPG 工具中。您可以調整順序或新增/刪除材質。
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between">
          {configSaved && (
            <div className="text-xs text-green-600 flex items-center gap-1">
              <Check className="w-3 h-3" /> 配置已保存
            </div>
          )}
          <div className="flex gap-3 ml-auto">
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

export default MaterialSettings;

