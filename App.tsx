
import React, { useState } from 'react';
import { Layout, Printer, BookOpen, Settings, Info, Calculator, Image as ImageIcon, FileText, Grid } from 'lucide-react';
import PdfAnalyzer from './components/PdfAnalyzer';
import FlipbookViewer from './components/FlipbookViewer';
import PriceQuoter from './components/PriceQuoter';
import PdfToImageConverter from './components/PdfToImageConverter';
import PdfImposition from './components/PdfImposition';
import CloudSettings from './components/CloudSettings';

// LOGO 顯示組件
const LogoDisplay: React.FC = () => {
  const [logoSrc, setLogoSrc] = useState<string>('/logo.png');
  const [showFallback, setShowFallback] = useState(false);

  // 嘗試載入不同格式的 LOGO
  const tryLoadLogo = (src: string) => {
    const img = new Image();
    img.onload = () => {
      setLogoSrc(src);
      setShowFallback(false);
    };
    img.onerror = () => {
      // 嘗試下一個格式
      if (src === '/logo.png') {
        tryLoadLogo('/logo.jpg');
      } else if (src === '/logo.jpg') {
        tryLoadLogo('/logo.svg');
      } else {
        // 所有格式都失敗
        setShowFallback(true);
      }
    };
    img.src = src;
  };

  React.useEffect(() => {
    tryLoadLogo('/logo.png');
  }, []);

  if (showFallback) {
    // 如果所有格式都失敗，顯示預設圖標
    return (
      <div className="p-2 bg-[#fed7aa] rounded-xl shadow-sm flex-shrink-0">
        <Printer className="w-6 h-6 text-[#d97706]" />
      </div>
    );
  }

  return (
    <div className="w-10 h-10 rounded-xl overflow-hidden flex items-center justify-center bg-white shadow-sm flex-shrink-0 border border-[#e8e6e0]">
      <img 
        src={logoSrc} 
        alt="公司 LOGO" 
        className="w-full h-full object-contain"
        onError={() => {
          // 如果當前圖片載入失敗，嘗試其他格式
          if (logoSrc === '/logo.png') {
            tryLoadLogo('/logo.jpg');
          } else if (logoSrc === '/logo.jpg') {
            tryLoadLogo('/logo.svg');
          } else {
            setShowFallback(true);
          }
        }}
      />
    </div>
  );
};

export enum Module {
  ANALYZER = 'analyzer',
  QUOTER = 'quoter',
  FLIPBOOK = 'flipbook',
  CONVERTER = 'converter',
  IMPOSITION = 'imposition'
}

const App: React.FC = () => {
  // 檢測是否為分享連結模式
  const urlParams = new URLSearchParams(window.location.search);
  const isSharedView = urlParams.has('pdf') || urlParams.has('id') || urlParams.has('cloud');
  
  const [activeModule, setActiveModule] = useState<Module>(isSharedView ? Module.FLIPBOOK : Module.ANALYZER);
  const [showCloudSettings, setShowCloudSettings] = useState(false);
  
  const [sharedData, setSharedData] = useState<{totalPages: number, colorCount: number, bwCount: number, spine: number} | null>(null);

  const handleTransferToQuote = (data: {totalPages: number, colorCount: number, bwCount: number, spine: number}) => {
    setSharedData(data);
    setActiveModule(Module.QUOTER);
  };

  const navItems = [
    { id: Module.ANALYZER, label: '印前自動分析', icon: Layout },
    { id: Module.QUOTER, label: '智慧報價系統', icon: Calculator },
    { id: Module.FLIPBOOK, label: '電子書預覽', icon: BookOpen },
    { id: Module.CONVERTER, label: 'PDF 轉 JPG 工具', icon: ImageIcon },
    { id: Module.IMPOSITION, label: 'PDF 拼板工具', icon: Grid },
  ];

  // 如果是分享模式，只顯示電子書預覽
  if (isSharedView) {
    return (
      <div className="h-screen bg-[#faf9f6] overflow-hidden">
        <FlipbookViewer isSharedView={true} />
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-[#faf9f6] overflow-hidden text-[#2d2d2d]">
      {/* Sidebar */}
      <aside className="w-64 bg-white/60 backdrop-blur-sm border-r border-[#e8e6e0] flex flex-col shadow-sm">
        <div className="p-8 border-b border-[#e8e6e0]/50">
          <div className="flex items-center gap-3">
            <LogoDisplay />
            <h1 className="font-bold text-lg tracking-tight text-[#2d2d2d]">影城數位</h1>
          </div>
          <p className="text-[9px] font-medium text-[#8a8a8a] mt-2 uppercase tracking-[0.2em]">Pro Printing Suite v4.0</p>
        </div>
        
        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveModule(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl transition-all duration-200 font-medium text-sm group ${
                activeModule === item.id 
                ? 'bg-[#fef7ed] text-[#d97706] shadow-sm' 
                : 'text-[#6b6b6b] hover:bg-[#f5f5f0] hover:text-[#2d2d2d]'
              }`}
            >
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                activeModule === item.id 
                ? 'bg-[#fed7aa] text-[#d97706]' 
                : 'bg-[#f5f5f0] text-[#8a8a8a] group-hover:bg-[#e8e6e0]'
              }`}>
                <item.icon className="w-4 h-4" />
              </div>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-6 border-t border-[#e8e6e0]/50 bg-[#faf9f6]/50">
          <button
            onClick={() => setShowCloudSettings(true)}
            className="w-full p-4 bg-white/80 rounded-2xl border border-[#e8e6e0] flex items-center gap-3 hover:bg-white transition-colors shadow-sm"
          >
            <div className="w-8 h-8 rounded-xl bg-[#e8f0f5] flex items-center justify-center">
              <Settings className="w-4 h-4 text-[#5b8fa3]" />
            </div>
            <div className="flex-1 text-left">
              <div className="text-[10px] font-medium text-[#6b6b6b] uppercase tracking-wider">管理設定</div>
              <div className="text-xs text-[#8a8a8a] mt-0.5">雲端服務配置</div>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto bg-[#faf9f6] relative">
        <header className="sticky top-0 z-50 bg-white/60 backdrop-blur-md border-b border-[#e8e6e0]/50 px-12 py-6 flex justify-between items-center">
          <h2 className="text-base font-semibold text-[#2d2d2d]">
            {navItems.find(n => n.id === activeModule)?.label}
          </h2>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2 text-[10px] font-medium text-[#8a8a8a]">
              <Info className="w-4 h-4" /> 系統運行正常
            </div>
          </div>
        </header>

        <div className="p-12 max-w-[1600px] mx-auto">
          {activeModule === Module.ANALYZER && <PdfAnalyzer onTransfer={handleTransferToQuote} />}
          {activeModule === Module.QUOTER && <PriceQuoter initialData={sharedData} />}
          {activeModule === Module.FLIPBOOK && <FlipbookViewer />}
          {activeModule === Module.CONVERTER && <PdfToImageConverter />}
          {activeModule === Module.IMPOSITION && <PdfImposition />}
        </div>
      </main>

      {/* 雲端設置對話框 */}
      <CloudSettings isOpen={showCloudSettings} onClose={() => setShowCloudSettings(false)} />
    </div>
  );
};

export default App;
