
import React from 'react';
import { HoloButton } from '../HUD';

interface WelcomePageProps {
  title: string;
  onStart: () => void;
  onAdmin: () => void;
  onGallery: () => void;
  titleSize?: number; // rem
  descSize?: number; // rem
}

export const WelcomePage: React.FC<WelcomePageProps> = ({ 
    title, onStart, onAdmin, onGallery,
    titleSize = 6, descSize = 1.125
}) => {
  
  const toggleFullScreen = () => {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(err => {
            console.error(`Error attempting to enable full-screen mode: ${err.message}`);
        });
    } else {
        if (document.exitFullscreen) {
            document.exitFullscreen();
        }
    }
  };

  return (
    <div className="page-container page-welcome absolute inset-0 flex flex-col items-center justify-center animate-zoom-in-center">
      
      {/* Top Left - Gallery */}
      <div className="absolute top-6 left-6 z-50">
        <div onClick={onGallery} className="glass-panel px-4 py-3 rounded-full cursor-pointer hover:bg-white/10 transition-all flex items-center gap-2 group">
             <div className="w-2 h-2 rounded-full bg-cyan-500/50 group-hover:bg-cyan-400"></div>
             <span className="text-[10px] font-bold tracking-widest text-cyan-200">GALLERY</span>
        </div>
      </div>

      {/* Top Right - Actions */}
      <div className="absolute top-6 right-6 z-50 flex gap-4">
        {/* Full Screen Toggle */}
        <div onClick={toggleFullScreen} className="glass-panel px-4 py-3 rounded-full cursor-pointer hover:bg-white/10 transition-all flex items-center gap-2 group">
             <div className="w-2 h-2 rounded-full bg-green-500/50 group-hover:bg-green-400"></div>
             <span className="text-[10px] font-bold tracking-widest text-green-200">FULL SCREEN</span>
        </div>

        {/* Admin */}
        <div onClick={onAdmin} className="glass-panel px-4 py-3 rounded-full cursor-pointer hover:bg-white/10 transition-all flex items-center gap-2 group">
             <div className="w-2 h-2 rounded-full bg-red-500/50 group-hover:bg-red-400"></div>
             <span className="text-[10px] font-bold tracking-widest text-red-200">SYSTEM CONFIG</span>
        </div>
      </div>

      {/* Main Content - No Box, just Text & Button */}
      <div className="flex flex-col items-center justify-center gap-10 max-w-4xl w-full mx-4 z-10 text-center">
        
        <h1 
            className="font-cyber text-transparent bg-clip-text bg-gradient-to-b from-white to-cyan-400 leading-tight animate-neon-flicker"
            style={{ fontSize: `${titleSize}rem` }}
        >
          {title || "IMAGINE AI"}
        </h1>
        
        <p 
            className="text-cyan-200/80 font-mono tracking-[0.2em] max-w-2xl drop-shadow-md"
            style={{ fontSize: `${descSize}rem` }}
        >
          DISCOVER YOUR ALTERNATE REALITY POWERED BY ARTIFICIAL INTELLIGENCE
        </p>
        
        <div className="mt-8">
            <HoloButton onClick={onStart} className="px-20 py-6 text-xl shadow-[0_0_50px_rgba(var(--c-rgb-500),0.4)] hover:shadow-[0_0_80px_rgba(var(--c-rgb-500),0.6)]">
            START SESSION
            </HoloButton>
        </div>

      </div>
    </div>
  );
};
