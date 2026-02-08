
import React, { useEffect, useState } from 'react';
import { CyberPanel, HoloButton, LoadingRing } from '../HUD';
import { GalleryItem } from '../../types';
import { fetchGalleryData, getLocalConfig, generateQRCode, deleteGalleryItem, clearGallery } from '../../services/storageService';

interface GalleryPageProps {
  onBack: () => void;
}

// Helper: Fix Google Drive URLs for direct embedding
const getEmbeddableUrl = (url: string) => {
    if (!url) return '';
    if (url.startsWith('data:')) return url; // Base64
    
    // Extract ID
    let id = '';
    const match1 = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/); // drive.google.com/file/d/ID
    if (match1) id = match1[1];
    
    const match2 = url.match(/[?&]id=([a-zA-Z0-9_-]+)/); // id=ID
    if (!id && match2) id = match2[1];
    
    // Check if url is just an ID (simple heuristic: no spaces, decent length)
    if (!id && !url.includes('/') && url.length > 20) {
        id = url;
    }

    if (id) {
        // Use Google's direct content hosting domain
        return `https://lh3.googleusercontent.com/d/${id}=w1000`;
    }
    
    return url;
};

export const GalleryPage: React.FC<GalleryPageProps> = ({ onBack }) => {
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<GalleryItem | null>(null);
  const [qrCode, setQrCode] = useState<string>('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      const config = getLocalConfig();
      if (config.scriptUrl) {
          try {
              const galleryItems = await fetchGalleryData(config.scriptUrl);
              // Sort new to old
              setItems(galleryItems.reverse());
          } catch (e) {
              console.error("Gallery load error", e);
          }
      }
      setLoading(false);
    };
    loadData();
  }, []);

  useEffect(() => {
      const genQr = async () => {
          if (selectedItem?.aiUrl) {
              setQrCode(await generateQRCode(selectedItem.aiUrl));
          } else {
              setQrCode('');
          }
      };
      if (selectedItem) genQr();
  }, [selectedItem]);

  const downloadImage = (url: string, name: string) => {
      const link = document.createElement('a');
      link.href = url; // Note: This might open in new tab if cross-origin
      link.target = "_blank";
      link.download = `neon_id_${name}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };

  const handleDelete = async (id: string, e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      
      if (!window.confirm("DELETE THIS PHOTO?\n\nThis will remove the record from the database sheet only.")) return;

      setIsDeleting(true);
      const config = getLocalConfig();
      const success = await deleteGalleryItem(config.scriptUrl, id);

      if (success) {
          setItems(prev => prev.filter(i => i.id !== id));
          if (selectedItem?.id === id) setSelectedItem(null);
      } else {
          alert("Failed to delete item. Please check script configuration.");
      }
      setIsDeleting(false);
  };

  const handleClearAll = async () => {
      const msg = "⚠️ DANGER: CLEAR ALL DATABASE RECORDS?\n\nThis will wipe the Google Sheet database.\nPhotos in Google Drive will remain safe.\n\nAre you sure?";
      if (!window.confirm(msg)) return;
      if (!window.confirm("Final Confirmation: ERASE ALL HISTORY?")) return;

      setIsClearing(true);
      const config = getLocalConfig();
      const success = await clearGallery(config.scriptUrl);

      if (success) {
          setItems([]);
          setSelectedItem(null);
          alert("Database Cleared Successfully.");
      } else {
          alert("Failed to clear database. Ensure your App Script handles 'CLEAR_GALLERY' action.");
      }
      setIsClearing(false);
  };

  return (
    <div className="page-container page-gallery absolute inset-0 bg-black/90 z-50 overflow-hidden flex flex-col">
       {/* Header */}
       <div className="flex items-center justify-between p-6 border-b border-white/10 bg-black/40 backdrop-blur-md z-10">
           <div className="flex items-center gap-4">
               <button onClick={onBack} className="text-cyan-400 hover:text-white font-cyber text-2xl">←</button>
               <h2 className="text-2xl font-cyber text-white tracking-widest">SESSION GALLERY</h2>
           </div>
           
           <div className="flex items-center gap-6">
                <button 
                    onClick={handleClearAll}
                    disabled={isClearing || items.length === 0}
                    className="flex items-center gap-2 px-4 py-2 bg-red-900/20 border border-red-500/30 hover:bg-red-900/50 hover:border-red-400 rounded transition-all text-[10px] font-bold text-red-400 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {isClearing ? <LoadingRing /> : 'TRASH ICON'}
                    <span>{isClearing ? 'WIPING DB...' : 'CLEAR DATABASE'}</span>
                </button>
                <div className="text-xs font-mono text-gray-500 border-l border-white/10 pl-6">
                    {items.length} RECORDS
                </div>
           </div>
       </div>

       {/* Grid */}
       <div className="flex-1 overflow-y-auto p-6">
           {loading ? (
               <div className="flex items-center justify-center h-full">
                   <LoadingRing />
               </div>
           ) : items.length === 0 ? (
               <div className="flex flex-col items-center justify-center h-full text-gray-500 font-mono">
                   NO RECORDS FOUND
               </div>
           ) : (
               <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                   {items.map(item => (
                       <div 
                         key={item.id} 
                         onClick={() => setSelectedItem(item)}
                         className="aspect-[3/4] relative group cursor-pointer overflow-hidden rounded-xl border border-white/5 hover:border-cyan-500/50 transition-all bg-white/5"
                       >
                           <img 
                              src={getEmbeddableUrl(item.aiUrl)} 
                              alt={item.name} 
                              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" 
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                  (e.target as HTMLImageElement).src = 'https://placehold.co/400x600/111/444?text=IMG+ERROR';
                              }}
                           />
                           
                           {/* Quick Delete Overlay Button */}
                           <button 
                                onClick={(e) => handleDelete(item.id, e)}
                                className="absolute top-2 right-2 w-8 h-8 bg-black/60 hover:bg-red-600 rounded-full flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-all z-20 border border-white/20"
                                title="Delete from Sheet"
                           >
                               ×
                           </button>

                           <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3">
                               <div className="text-white font-bold text-sm truncate">{item.name}</div>
                               <div className="text-cyan-400 text-xs truncate">{item.profession}</div>
                           </div>
                       </div>
                   ))}
               </div>
           )}
       </div>

       {/* Detail Modal */}
       {selectedItem && (
           <div className="absolute inset-0 z-50 bg-black/95 backdrop-blur-xl flex items-center justify-center p-4 animate-zoom-in-center">
               <div className="w-full max-w-5xl h-[90vh] grid grid-cols-1 md:grid-cols-2 gap-6 relative">
                    <button 
                        onClick={() => setSelectedItem(null)} 
                        className="absolute top-0 right-0 md:-top-10 md:-right-10 text-white hover:text-red-500 z-50 text-xl font-bold p-4"
                    >
                        CLOSE X
                    </button>

                    {/* Image */}
                    <CyberPanel noPadding className="h-[50vh] md:h-full relative">
                        <img 
                            src={getEmbeddableUrl(selectedItem.aiUrl)} 
                            className="w-full h-full object-contain bg-black" 
                            referrerPolicy="no-referrer"
                        />
                    </CyberPanel>

                    {/* Info */}
                    <div className="flex flex-col gap-4 overflow-y-auto">
                        <CyberPanel title="IDENTITY RECORD" className="space-y-4">
                            <div>
                                <div className="text-xs text-cyan-500 font-bold uppercase">NAME</div>
                                <div className="text-2xl font-cyber text-white">{selectedItem.name}</div>
                            </div>
                            <div>
                                <div className="text-xs text-cyan-500 font-bold uppercase">PROFESSION</div>
                                <div className="text-xl font-mono text-white">{selectedItem.profession}</div>
                            </div>
                            <div>
                                <div className="text-xs text-cyan-500 font-bold uppercase">TIMESTAMP</div>
                                <div className="text-sm font-mono text-gray-400">{new Date(selectedItem.timestamp).toLocaleString()}</div>
                            </div>
                            <div className="pt-4 border-t border-white/10">
                                <p className="text-sm text-gray-300 font-mono leading-relaxed">
                                    {selectedItem.analysis.faceAnalysis}
                                </p>
                            </div>
                        </CyberPanel>

                        <CyberPanel title="ACTIONS" className="flex-1 bg-cyan-950/10">
                            <div className="flex flex-col items-center gap-6 h-full justify-center">
                                <div className="w-32 h-32 bg-white p-2 rounded-xl">
                                    {qrCode ? <img src={qrCode} className="w-full h-full" /> : <LoadingRing />}
                                </div>
                                <HoloButton onClick={() => downloadImage(selectedItem.aiUrl, selectedItem.name)} className="w-full">
                                    DOWNLOAD IMAGE
                                </HoloButton>
                                <button 
                                    onClick={() => handleDelete(selectedItem.id)}
                                    disabled={isDeleting}
                                    className="w-full py-3 bg-red-900/30 text-red-400 border border-red-500/30 rounded font-bold text-xs hover:bg-red-600 hover:text-white transition-all"
                                >
                                    {isDeleting ? 'DELETING...' : 'DELETE RECORD'}
                                </button>
                            </div>
                        </CyberPanel>
                    </div>
               </div>
           </div>
       )}
    </div>
  );
};
