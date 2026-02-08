
import React, { useEffect } from 'react';
import { CyberPanel, TypewriterText } from '../HUD';
import { AnalysisResult } from '../../types';

interface RevealPageProps {
  analysis: AnalysisResult;
  onNext: () => void;
  minDuration?: number;
  minDisplayTime?: number; // Configurable visual duration
}

export const RevealPage: React.FC<RevealPageProps> = ({ analysis, onNext, minDuration = 0, minDisplayTime = 4000 }) => {
  useEffect(() => {
    // Wait for audio to finish, minimum X seconds for reading from config
    const waitTime = Math.max(minDuration, minDisplayTime);
    const timer = setTimeout(onNext, waitTime); 
    return () => clearTimeout(timer);
  }, [onNext, minDuration, minDisplayTime]);

  // Use explicit fields or legacy fallbacks
  const headline = analysis.headlineText || analysis.profession;
  const subhead = analysis.subheadlineText || analysis.visualCharacter;

  return (
    <div className="page-container page-reveal absolute inset-0 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-zoom-in-center">
       <CyberPanel className="w-full max-w-4xl p-10 flex flex-col items-center justify-center text-center gap-8 border-cyan-500/50 shadow-neon-halo">
           <div className="text-sm text-cyan-500 font-bold uppercase tracking-[0.4em] animate-pulse">
               OPTIMAL MATCH FOUND
           </div>
           
           <div className="text-5xl md:text-7xl font-cyber text-transparent bg-clip-text bg-gradient-to-b from-white to-cyan-300 drop-shadow-lg">
                <TypewriterText text={headline} delay={60} />
           </div>
           
           <div className="w-32 h-1 bg-gradient-to-r from-transparent via-cyan-500 to-transparent"></div>

           <div className="text-xl text-white/70 font-mono tracking-widest max-w-2xl">
               {subhead}
           </div>
       </CyberPanel>
    </div>
  );
};
