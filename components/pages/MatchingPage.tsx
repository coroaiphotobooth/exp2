
import React, { useEffect, useState } from 'react';
import { CyberPanel } from '../HUD';

interface MatchingPageProps {
  onNext: () => void;
  minDuration?: number; // Duration of the playing TTS
  minDisplayTime?: number; // Configurable visual duration
}

export const MatchingPage: React.FC<MatchingPageProps> = ({ onNext, minDuration = 0, minDisplayTime = 6000 }) => {
  const [logs, setLogs] = useState<string[]>([]);
  
  // Timer Logic
  useEffect(() => {
    const waitTime = Math.max(minDuration, minDisplayTime);
    const timer = setTimeout(onNext, waitTime); 
    return () => clearTimeout(timer);
  }, [onNext, minDuration, minDisplayTime]);

  // Data Log Animation Logic
  useEffect(() => {
      const interval = setInterval(() => {
          const hex = Math.random().toString(16).substring(2, 8).toUpperCase();
          const id = Math.floor(Math.random() * 9000) + 1000;
          const status = Math.random() > 0.7 ? "MATCH_FAIL" : "SCANNING";
          const newLog = `ID_${id}::${hex} > ${status}...`;
          
          setLogs(prev => [newLog, ...prev].slice(0, 8)); // Keep last 8 lines
      }, 150);
      return () => clearInterval(interval);
  }, []);

  return (
    <div className="page-container page-matching absolute inset-0 flex items-center justify-center p-4 bg-black overflow-hidden">
      
      {/* Background Grid Layer */}
      <div className="absolute inset-0 opacity-20 pointer-events-none z-0">
          <div className="w-full h-full grid grid-cols-8 md:grid-cols-12 grid-rows-8 gap-1">
              {Array.from({ length: 96 }).map((_, i) => (
                  <div 
                    key={i} 
                    className="bg-cyan-500/10 border border-cyan-500/20"
                    style={{ 
                        opacity: Math.random() > 0.8 ? 0.8 : 0.1,
                        animation: `pulse ${Math.random() * 2 + 1}s infinite` 
                    }}
                  ></div>
              ))}
          </div>
      </div>

      <div className="relative z-10 w-full max-w-5xl flex flex-col md:flex-row items-center justify-center gap-10">
         
         {/* LEFT: Radar Scanner */}
         <div className="relative w-64 h-64 md:w-80 md:h-80 flex items-center justify-center">
             {/* Outer Rings */}
             <div className="absolute inset-0 border border-cyan-500/30 rounded-full"></div>
             <div className="absolute inset-4 border border-dashed border-cyan-500/50 rounded-full animate-spin-slow"></div>
             <div className="absolute inset-12 border border-cyan-500/20 rounded-full animate-spin-reverse"></div>
             
             {/* Crosshairs */}
             <div className="absolute inset-0 flex items-center justify-center">
                 <div className="w-full h-px bg-cyan-500/30"></div>
                 <div className="h-full w-px bg-cyan-500/30 absolute"></div>
             </div>

             {/* Scanner Sweep */}
             <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-transparent via-cyan-500/20 to-transparent animate-spin" style={{ clipPath: 'polygon(50% 50%, 100% 0, 100% 50%)' }}></div>
             
             {/* Center Pulse */}
             <div className="w-4 h-4 bg-cyan-400 rounded-full animate-ping"></div>
             
             <div className="absolute -bottom-10 text-cyan-400 font-mono text-sm tracking-widest animate-pulse">
                 SCANNING DB...
             </div>
         </div>

         {/* RIGHT: Data Terminal & Status */}
         <div className="flex flex-col gap-6 w-full max-w-md">
             <div>
                <h2 className="text-3xl md:text-5xl font-cyber text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 to-white animate-neon-flicker mb-2">
                    SEARCHING
                </h2>
                <div className="h-1 w-full bg-gray-800 rounded-full overflow-hidden">
                    <div className="h-full bg-cyan-400 animate-[slideOutRightFast_1.5s_linear_infinite]"></div>
                </div>
             </div>

             {/* Terminal Window */}
             <CyberPanel noPadding className="h-48 bg-black/80 border-cyan-900/50 font-mono text-xs p-4 flex flex-col justify-end">
                 {logs.map((log, i) => (
                     <div key={i} className={`truncate ${i === 0 ? 'text-white font-bold' : 'text-cyan-800'}`}>
                         {i === 0 && <span className="mr-2 text-cyan-400">►</span>}
                         {log}
                     </div>
                 ))}
             </CyberPanel>
             
             <div className="flex justify-between text-xs font-mono text-cyan-600">
                 <span>SECTOR: 7G</span>
                 <span>TARGETS: 14,023</span>
                 <span className="animate-pulse text-cyan-400">ACTIVE</span>
             </div>
         </div>

      </div>
    </div>
  );
};
