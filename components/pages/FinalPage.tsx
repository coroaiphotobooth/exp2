
import React, { useState } from 'react';
import { CyberPanel, LoadingRing } from '../HUD';
import { AnalysisResult } from '../../types';
import { getLocalConfig } from '../../services/storageService';

interface FinalPageProps {
  originalImage: string;
  generatedImage: string;
  analysis: AnalysisResult;
  qrCode: string;
  onReset: () => void;
  onDownload: () => void;
  uploadStatus: string;
}

export const FinalPage: React.FC<FinalPageProps> = ({ 
  originalImage, generatedImage, analysis, qrCode, onReset, onDownload, uploadStatus 
}) => {
  const [activeImage, setActiveImage] = useState<'AI'|'ORIG'>('AI');

  // Get Aspect Ratio Config
  const config = getLocalConfig();
  const ratioConfig = config.aspectRatio || '3:4';
  const cssRatio = ratioConfig.replace(':', '/');

  // Use explicit fields or fallbacks
  const headline = analysis.headlineText || analysis.profession;
  const subhead = analysis.subheadlineText || analysis.visualCharacter;
  const narration = analysis.narrationText || analysis.faceAnalysis;

  return (
    <div className="page-container page-final absolute inset-0 grid grid-cols-1 lg:grid-cols-12 gap-6 p-4 md:p-8 pt-24 animate-slide-in-bottom overflow-y-auto">
        
        {/* LEFT: MAIN IMAGE DISPLAY (Larger Area: Col Span 8) */}
        <div className="lg:col-span-8 flex flex-col items-center justify-center gap-4 h-full">
            <CyberPanel 
                noPadding 
                // Removed max-w-lg, allowed full width of column, added max-height constraint
                className="w-full h-full max-h-[75vh] relative overflow-hidden group shadow-[0_0_50px_rgba(6,182,212,0.2)]"
                style={{ aspectRatio: cssRatio }}
            >
                 {/* 
                    UPDATED: Added Padding container + object-contain 
                    Adds space Left, Right, Top (and bottom for balance) to ensure image is fully visible (frame effect)
                 */}
                 <div className="w-full h-full p-4 md:p-8 bg-black/40 flex items-center justify-center relative">
                    <img 
                        src={activeImage === 'AI' ? generatedImage : originalImage} 
                        alt="Result" 
                        className="w-full h-full object-contain drop-shadow-2xl rounded-sm"
                    />
                 </div>

                 {/* Floating Buttons Bottom */}
                 <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-4 z-20">
                     <button 
                        onClick={() => setActiveImage('AI')}
                        className={`px-6 py-2 rounded-full font-bold text-xs tracking-widest backdrop-blur-md border shadow-lg transition-all ${activeImage === 'AI' ? 'bg-cyan-500/80 border-cyan-400 text-black scale-105' : 'bg-black/60 border-white/10 text-gray-400'}`}
                     >
                        AI RESULT
                     </button>
                     <button 
                        onClick={() => setActiveImage('ORIG')}
                        className={`px-6 py-2 rounded-full font-bold text-xs tracking-widest backdrop-blur-md border shadow-lg transition-all ${activeImage === 'ORIG' ? 'bg-cyan-500/80 border-cyan-400 text-black scale-105' : 'bg-black/60 border-white/10 text-gray-400'}`}
                     >
                        ORIGINAL
                     </button>
                 </div>
            </CyberPanel>
            <div className="text-center">
                <h2 className="text-3xl font-cyber text-white">{headline}</h2>
                <p className="text-cyan-400 font-mono text-sm tracking-wider">{analysis.name}</p>
            </div>
        </div>

        {/* RIGHT: DETAILS & ACTIONS (Smaller Area: Col Span 4) */}
        <div className="lg:col-span-4 flex flex-col gap-4 h-full">
            
            {/* Compact Analysis Box - Increased Dimensions */}
            <CyberPanel title="ANALYSIS SUMMARY" className="min-h-[160px] max-h-[40vh] overflow-y-auto custom-scrollbar">
                <p className="font-mono text-xs md:text-sm text-gray-300 leading-relaxed">
                    {narration}
                </p>
                <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap gap-2">
                    <span className="bg-white/5 border border-white/10 px-2 py-1 rounded text-[10px] text-cyan-200">
                        {subhead}
                    </span>
                </div>
            </CyberPanel>

            {/* Compact Actions Box */}
            <CyberPanel title="DOWNLOAD & SAVE" noPadding className="flex-1 bg-[#0b101b]">
                <div className="p-4 flex flex-col items-center justify-center gap-4 h-full">
                     {/* Smaller QR */}
                     <div className="w-32 h-32 bg-white p-2 rounded-xl shrink-0 shadow-lg">
                        {qrCode ? (
                            <img src={qrCode} alt="QR" className="w-full h-full object-contain" />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center bg-black/10">
                                <LoadingRing />
                            </div>
                        )}
                     </div>
                     
                     <div className="flex flex-col gap-2 w-full">
                        <div className="text-[10px] text-center font-mono text-gray-400 mb-1">
                            {uploadStatus === 'DONE' ? 'SCAN QR TO DOWNLOAD' : 'UPLOADING TO CLOUD...'}
                        </div>
                        
                        <button 
                            onClick={onDownload}
                            className="w-full py-3 bg-cyan-900/40 hover:bg-cyan-800/60 border border-cyan-500/30 rounded-xl flex items-center justify-center gap-3 group transition-all"
                        >
                            <span className="text-xl text-cyan-400 group-hover:scale-110 transition-transform">↓</span>
                            <span className="font-bold text-cyan-100 tracking-widest text-xs">SAVE TO DEVICE</span>
                        </button>
                        
                        <button 
                            onClick={onReset}
                            className="w-full py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl flex items-center justify-center gap-3 group transition-all"
                        >
                            <span className="text-lg text-gray-400 group-hover:rotate-180 transition-transform">↻</span>
                            <span className="font-bold text-white tracking-widest text-xs">NEW SESSION</span>
                        </button>
                     </div>
                </div>
            </CyberPanel>
        </div>
    </div>
  );
};
