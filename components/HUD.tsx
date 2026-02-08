
import React, { useState, useEffect, useRef } from 'react';
import { playHover, playClick } from '../services/soundService';

// --- MAIN PANEL COMPONENT ---
export const CyberPanel: React.FC<{ 
  children: React.ReactNode; 
  className?: string; 
  title?: string;
  variant?: 'default' | 'alert' | 'processing';
  noPadding?: boolean;
  style?: React.CSSProperties;
}> = ({ children, className = '', title, variant = 'default', noPadding = false, style }) => {
  
  const isAlert = variant === 'alert';
  const shapeClass = "rounded-[2.5rem] rounded-tr-lg rounded-bl-lg";
  // Updated to use dynamic theme color (cyan-500) with transparency for border
  const borderColor = isAlert ? 'border-red-500/30' : 'border-cyan-500/30';
  const glowShadow = isAlert 
    ? 'shadow-[0_0_50px_-10px_rgba(239,68,68,0.4)]' 
    : 'shadow-soft-glow';
    
  const bgStyle = isAlert 
    ? 'bg-gradient-to-br from-red-950/80 to-black/90' 
    : 'glass-panel';

  return (
    <div className={`relative flex flex-col ${shapeClass} ${bgStyle} ${glowShadow} ${borderColor} overflow-hidden transition-all duration-700 ${className}`} style={style}>
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-cyan-200/20 to-transparent opacity-50"></div>
      {!isAlert && (
         <div className="absolute -top-20 -right-20 w-64 h-64 bg-cyan-500/10 rounded-full blur-[80px] pointer-events-none"></div>
      )}
      {title && (
         // Header background updated to dynamic theme tint (cyan-900/20)
         <div className="relative z-10 flex items-center justify-between px-6 py-4 border-b border-cyan-500/20 bg-cyan-900/20 shrink-0">
             <div className="flex items-center gap-3">
                <div className={`w-2 h-2 rounded-full ${isAlert ? 'bg-red-500 shadow-[0_0_10px_red]' : 'bg-cyan-400 shadow-[0_0_10px_cyan]'} animate-pulse`}></div>
                <span className={`font-cyber text-xs md:text-sm tracking-[0.2em] font-medium ${isAlert ? 'text-red-300' : 'text-cyan-200'} uppercase opacity-80`}>
                  {title}
                </span>
             </div>
             <div className="flex gap-1.5 opacity-30">
                 <div className="w-1.5 h-1.5 rounded-full bg-cyan-200"></div>
                 <div className="w-1.5 h-1.5 rounded-full bg-cyan-200"></div>
                 <div className="w-1.5 h-1.5 rounded-full bg-cyan-200"></div>
             </div>
         </div>
      )}
      <div className={`relative z-10 flex-1 flex flex-col ${noPadding ? '' : 'p-6'}`}>
        {children}
      </div>
    </div>
  );
};

// --- BUTTONS ---
export const HoloButton: React.FC<{ 
  onClick: () => void; 
  children: React.ReactNode; 
  disabled?: boolean;
  className?: string; 
  variant?: 'primary' | 'danger' 
}> = ({ onClick, children, disabled, className, variant = 'primary' }) => {
  const baseStyle = "relative overflow-hidden group px-8 py-4 rounded-full font-cyber text-sm tracking-[0.15em] font-bold uppercase transition-all duration-300 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed border border-white/10 shadow-lg backdrop-blur-md";
  const variantStyle = variant === 'danger' 
    ? 'bg-red-950/40 text-red-200 hover:bg-red-500 hover:text-white hover:shadow-[0_0_30px_rgba(239,68,68,0.6)] hover:border-red-400' 
    : 'bg-cyan-950/40 text-cyan-200 hover:bg-cyan-500 hover:text-black hover:shadow-[0_0_30px_rgba(6,182,212,0.6)] hover:border-cyan-400';

  const handleClick = () => { playClick(); onClick(); }

  return (
    <button onClick={handleClick} onMouseEnter={playHover} disabled={disabled} className={`${baseStyle} ${variantStyle} ${className}`}>
      <div className="relative z-10 flex items-center justify-center gap-3">{children}</div>
    </button>
  );
};

// --- NEW EXPERIENCE CARD ---
export const ExperienceCard: React.FC<{
  title: string;
  description: string;
  icon: string;
  onClick: () => void;
}> = ({ title, description, icon, onClick }) => {
  return (
    <button 
      onClick={() => { playClick(); onClick(); }}
      onMouseEnter={playHover}
      className="relative group bg-cyan-950/40 border border-cyan-500/20 hover:border-cyan-400 rounded-2xl p-6 text-left transition-all duration-300 hover:bg-cyan-900/60 hover:scale-[1.02] flex flex-col gap-3 shadow-lg"
    >
      <div className="text-4xl group-hover:scale-110 transition-transform duration-300 mb-2">{icon}</div>
      <div className="font-cyber font-bold text-white text-lg tracking-wide group-hover:text-cyan-400">{title}</div>
      <div className="text-xs text-cyan-200/70 font-mono leading-relaxed">{description}</div>
      <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
        <div className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_10px_cyan]"></div>
      </div>
    </button>
  );
}

// --- SCANNER ---
export const BiometricScanner: React.FC<{ scanning: boolean }> = ({ scanning }) => (
  <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden rounded-[2rem]">
    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[75%] h-[65%] border border-cyan-500/30 rounded-[2rem] transition-all duration-700 shadow-2xl">
      {scanning && (
        <div className="absolute w-full h-[40px] bg-gradient-to-b from-transparent via-cyan-400/30 to-transparent blur-md animate-scan-vertical"></div>
      )}
      <div className="absolute -top-px -left-px w-8 h-8 border-t-2 border-l-2 border-cyan-400 rounded-tl-2xl"></div>
      <div className="absolute -top-px -right-px w-8 h-8 border-t-2 border-r-2 border-cyan-400 rounded-tr-2xl"></div>
      <div className="absolute -bottom-px -left-px w-8 h-8 border-b-2 border-l-2 border-cyan-400 rounded-bl-2xl"></div>
      <div className="absolute -bottom-px -right-px w-8 h-8 border-b-2 border-r-2 border-cyan-400 rounded-br-2xl"></div>
      <div className="absolute -top-12 left-1/2 -translate-x-1/2 flex gap-2 items-center bg-black/60 backdrop-blur-md px-4 py-2 rounded-full border border-cyan-500/30">
         <div className={`w-2 h-2 rounded-full ${scanning ? 'bg-red-500 animate-ping' : 'bg-cyan-500'}`}></div>
         <span className="font-mono text-[10px] text-cyan-100 tracking-widest">{scanning ? "ANALYZING BIOMETRICS" : "READY"}</span>
      </div>
    </div>
  </div>
);

export const LoadingRing = () => (
  <div className="relative w-16 h-16 flex items-center justify-center">
     <div className="absolute inset-0 border-4 border-cyan-900/30 rounded-full"></div>
     <div className="absolute inset-0 border-4 border-t-cyan-400 border-r-transparent border-b-transparent border-l-transparent rounded-full animate-spin"></div>
     <div className="absolute inset-2 border-4 border-t-transparent border-r-purple-500/70 border-b-transparent border-l-transparent rounded-full animate-spin" style={{ animationDirection: 'reverse', animationDuration: '2s' }}></div>
  </div>
);

// --- MATRIX LOADER (NEW) ---
export const MatrixLoader: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = canvas.width = canvas.parentElement?.clientWidth || 300;
    let height = canvas.height = canvas.parentElement?.clientHeight || 300;

    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789$#@%&*";
    const fontSize = 14;
    const columns = Math.floor(width / fontSize);
    const drops = new Array(columns).fill(1);

    const draw = () => {
      // Semi-transparent black to create trail effect
      ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
      ctx.fillRect(0, 0, width, height);

      // Use a fixed cyan color for matrix text as it needs to be visible
      // But we can try to use a var if we read it from style, but simpler to use hex that matches default cyan
      ctx.fillStyle = '#06b6d4'; 
      ctx.font = `${fontSize}px monospace`;

      for (let i = 0; i < drops.length; i++) {
        const text = chars.charAt(Math.floor(Math.random() * chars.length));
        ctx.fillText(text, i * fontSize, drops[i] * fontSize);

        if (drops[i] * fontSize > height && Math.random() > 0.975) {
          drops[i] = 0;
        }
        drops[i]++;
      }
    };

    const interval = setInterval(draw, 33);
    
    const handleResize = () => {
         width = canvas.width = canvas.parentElement?.clientWidth || 300;
         height = canvas.height = canvas.parentElement?.clientHeight || 300;
    };
    window.addEventListener('resize', handleResize);

    return () => {
        clearInterval(interval);
        window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden rounded-2xl bg-black/80">
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full opacity-60" />
        <div className="absolute inset-0 flex flex-col items-center justify-center z-10">
            <div className="bg-black/80 border border-cyan-500/50 px-8 py-4 backdrop-blur-sm rounded-lg shadow-[0_0_30px_rgba(6,182,212,0.3)]">
                <h2 className="text-2xl md:text-3xl font-cyber text-cyan-400 animate-pulse tracking-[0.2em] text-center">
                    ANALYSIS LOADING
                </h2>
                <div className="h-1 w-full bg-cyan-900/50 mt-2 rounded-full overflow-hidden">
                    <div className="h-full bg-cyan-400 animate-[slideOutRightFast_2s_infinite_linear]"></div>
                </div>
            </div>
        </div>
    </div>
  );
};

export const TypewriterText: React.FC<{ text: string; delay?: number; className?: string; onComplete?: () => void }> = ({ text, delay = 30, className = "", onComplete }) => {
  const [displayedText, setDisplayedText] = useState('');
  
  useEffect(() => {
    let i = 0;
    setDisplayedText(''); 
    
    // Safety check for empty text
    if (!text) {
        if(onComplete) onComplete();
        return;
    }

    const interval = setInterval(() => {
      // Append character at current index
      setDisplayedText((prev) => prev + text.charAt(i));
      i++;
      
      if (i >= text.length) {
        clearInterval(interval);
        // DO NOT add onComplete to dependency array. 
        // This is an intentional effect break to prevent re-renders loops when parent updates state in onComplete.
        if (onComplete) onComplete();
      }
    }, delay);
    
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, delay]); // Only restart if text or delay changes

  return <span className={className}>{displayedText}</span>;
};
