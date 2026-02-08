
import React, { useEffect, useState } from 'react';
import { LoadingRing, CyberPanel } from '../HUD';
import { playSmartTTS } from '../../services/soundService';
import { getLocalConfig } from '../../services/storageService';

interface GeneratingPageProps {
  onNext: () => void;
  isReady: boolean;        // Image API is done
  generatedImage: string | null; // The resulting image
  minDuration?: number;    // Duration of "Sedang melukis..." TTS
  speakText?: string;      // "Inilah hasil..." text to speak on Reveal
  
  // Configurable Timings
  minLoadTime?: number;
  minShowTime?: number;
}

export const GeneratingPage: React.FC<GeneratingPageProps> = ({ 
  onNext, isReady, generatedImage, 
  minDuration = 0, speakText,
  minLoadTime = 5000, minShowTime = 8000
}) => {
  const [startTime] = useState(Date.now());
  const [phase, setPhase] = useState<'LOADING' | 'REVEAL'>('LOADING');

  // Get Aspect Ratio Config
  const config = getLocalConfig();
  const ratioConfig = config.aspectRatio || '3:4';
  const cssRatio = ratioConfig.replace(':', '/');

  // PHASE 1: LOADING -> Wait for Audio & API
  useEffect(() => {
    if (isReady && phase === 'LOADING') {
       const elapsed = Date.now() - startTime;
       
       // Logic Update:
       // 1. Wait for Audio (minDuration)
       // 2. Wait for Visual Suspense (minLoadTime from config)
       const minVisualTime = minLoadTime;
       
       const remainingAudio = Math.max(0, minDuration - elapsed);
       const remainingVisual = Math.max(0, minVisualTime - elapsed);

       // Take the longer of the two to ensure pacing isn't rushed
       const totalWait = Math.max(remainingAudio, remainingVisual);
       
       // Wait until audio finishes + suspense time, then switch to REVEAL phase
       const timer = setTimeout(() => {
           setPhase('REVEAL');
       }, totalWait);

       return () => clearTimeout(timer);
    }
  }, [isReady, minDuration, startTime, phase, minLoadTime]);

  // PHASE 2: REVEAL -> Speak Result, Show Image, then Next
  useEffect(() => {
      if (phase === 'REVEAL') {
          const runRevealSequence = async () => {
              // 1. Play the "Inilah hasil..." audio
              let audioDuration = 0;
              if (speakText) {
                  audioDuration = await playSmartTTS(speakText);
              }

              // 2. Wait logic for Reveal
              // Ensure we wait for the audio to finish completely
              // PLUS add a buffer (2s) or rely on Min Show Time from Config
              const bufferAfterAudio = 2000;
              const displayTime = Math.max(minShowTime, audioDuration + bufferAfterAudio);
              
              const timer = setTimeout(onNext, displayTime);
              return () => clearTimeout(timer);
          };

          runRevealSequence();
      }
  }, [phase, onNext, speakText, minShowTime]);

  return (
    <div className="page-container page-generating absolute inset-0 flex items-center justify-center p-4">
       
       {/* PHASE 1: LOADING SPINNER */}
       {phase === 'LOADING' && (
           <div className="flex flex-col items-center gap-8 animate-pulse">
               <div className="scale-150">
                   <LoadingRing />
               </div>
               <h2 className="text-2xl md:text-4xl font-cyber text-purple-300 tracking-widest text-center mt-8">
                   {isReady ? "FINALIZING DETAILS..." : "CREATING YOUR ALTERNATE REALITY..."}
               </h2>
               <div className="text-white/30 font-mono text-xs max-w-md text-center">
                   SYNTHESIZING PIXELS • ENHANCING DETAILS • APPLYING STYLE
               </div>
           </div>
       )}

       {/* PHASE 2: IMAGE REVEAL (PRE-FINAL) */}
       {phase === 'REVEAL' && generatedImage && (
           <div className="w-full h-full flex flex-col items-center justify-center animate-zoom-in-center">
               <CyberPanel 
                   noPadding 
                   className="relative w-full max-w-5xl shadow-[0_0_100px_rgba(6,182,212,0.4)] border-cyan-400/50"
                   style={{ 
                       aspectRatio: cssRatio,
                       maxHeight: '80vh',
                       maxWidth: '90vw'
                   }}
                >
                   {/* Padded Container to ensure full visibility */}
                   <div className="w-full h-full p-6 md:p-8 flex items-center justify-center bg-black/20">
                       <img 
                           src={generatedImage} 
                           alt="Generated Preview" 
                           className="w-full h-full object-contain rounded-lg drop-shadow-2xl" 
                       />
                   </div>
                   
                   {/* Flash Overlay Effect */}
                   <div className="absolute inset-0 bg-white/10 animate-pulse rounded-[2.5rem] pointer-events-none"></div>

                   <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black via-black/60 to-transparent p-6 flex flex-col items-center">
                       <h2 className="text-3xl font-cyber text-white tracking-[0.2em] drop-shadow-md text-center">
                           GENERATION COMPLETE
                       </h2>
                   </div>
               </CyberPanel>
           </div>
       )}

    </div>
  );
};
