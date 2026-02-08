
import React, { useRef, useEffect, useState } from 'react';
import { CyberPanel, BiometricScanner } from '../HUD';
import { playCountdownBlip, playShutter } from '../../services/soundService';
import { getLocalConfig } from '../../services/storageService';

interface CapturePageProps {
  onCapture: (imageSrc: string) => void;
  onError: () => void;
}

export const CapturePage: React.FC<CapturePageProps> = ({ onCapture, onError }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [counting, setCounting] = useState(false);
  const [count, setCount] = useState(3);
  const [cameraReady, setCameraReady] = useState(false);
  const [frozenImage, setFrozenImage] = useState<string | null>(null);

  // Get Config for Ratio
  const config = getLocalConfig();
  const ratioStr = config.aspectRatio || '3:4';
  const [rW, rH] = ratioStr.split(':').map(Number);
  const targetRatio = rW / rH;

  useEffect(() => {
    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            // Prefer high resolution to allow for good crops on any aspect ratio
            video: { width: { ideal: 1920 }, height: { ideal: 1080 }, facingMode: "user" } 
        });
        if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.onloadedmetadata = () => setCameraReady(true);
        }
      } catch (err) {
        console.error(err);
        onError();
      }
    };
    startCamera();
    
    return () => {
      if (videoRef.current && videoRef.current.srcObject) {
        (videoRef.current.srcObject as MediaStream).getTracks().forEach(track => track.stop());
      }
    };
  }, [onError]);

  useEffect(() => {
    if (counting) {
      if (count > 0) {
        playCountdownBlip(false);
        const timer = setTimeout(() => setCount(c => c - 1), 1000);
        return () => clearTimeout(timer);
      } else {
        playCountdownBlip(true);
        capture();
      }
    }
  }, [counting, count]);

  const startCountdown = () => {
    setCount(3);
    setCounting(true);
  };

  const capture = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      
      const vW = video.videoWidth;
      const vH = video.videoHeight;
      const videoRatio = vW / vH;

      // 1. Calculate Crop Area (Center Crop matching targetRatio)
      let cropW, cropH, cropX, cropY;

      if (videoRatio > targetRatio) {
          // Video is wider than target -> Crop Width to match height
          cropH = vH;
          cropW = vH * targetRatio;
          cropX = (vW - cropW) / 2;
          cropY = 0;
      } else {
          // Video is taller/thinner than target -> Crop Height to match width
          cropW = vW;
          cropH = vW / targetRatio;
          cropX = 0;
          cropY = (vH - cropH) / 2;
      }

      // 2. Set Canvas Size (Max 1K logic for performance)
      const MAX_SIZE = 1200;
      let outW = cropW;
      let outH = cropH;

      // Scale down if needed
      if (outW > MAX_SIZE || outH > MAX_SIZE) {
          if (outW > outH) {
              const scale = MAX_SIZE / outW;
              outW = MAX_SIZE;
              outH = outH * scale;
          } else {
              const scale = MAX_SIZE / outH;
              outH = MAX_SIZE;
              outW = outW * scale;
          }
      }

      canvas.width = outW;
      canvas.height = outH;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        playShutter();
        
        // Mirror Effect logic: translate & scale
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        
        // Draw the cropped area resized to canvas
        ctx.drawImage(video, cropX, cropY, cropW, cropH, 0, 0, outW, outH);
        
        const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
        setFrozenImage(dataUrl);
        
        setTimeout(() => {
             onCapture(dataUrl);
        }, 1500); 
      }
    }
  };

  return (
    <div className="page-container page-capture absolute inset-0 flex items-center justify-center p-2 md:p-6 overflow-hidden">
      <canvas ref={canvasRef} className="hidden" />
      
      {/* 
        Main Capture Container 
        - Removes fixed max-width constraints to allow full expansion
        - Uses flex to center the aspect-ratio box
      */}
      <div className="relative w-full h-full flex items-center justify-center">
         
         {/* 
            ASPECT RATIO BOX
            - Controlled by SVG spacer
            - Max dimensions set to viewport minus padding to ensure visibility
            - 'relative' allows video to fill this box absolutely
         */}
         <div 
            className="relative overflow-hidden rounded-[1.5rem] border-2 border-cyan-500/50 shadow-[0_0_50px_rgba(6,182,212,0.3)] bg-black group"
            style={{ 
                maxHeight: '60vh', // Reduced to 60% screen height
                maxWidth: '90vw',
                // We let the SVG determine the actual width/height ratio
            }}
         >
            {/* SVG Spacer: Forces the parent div to adhere to the config ratio */}
            <svg 
                viewBox={`0 0 ${rW} ${rH}`} 
                style={{ 
                    height: '60vh', // Reduced to 60% screen height
                    width: 'auto',  
                    maxHeight: '100%', 
                    maxWidth: '100%', 
                    display: 'block' 
                }}
                className="opacity-0 pointer-events-none"
            />

            {/* Absolute Content Overlay (Video/Image) */}
            <div className="absolute inset-0 w-full h-full">
                {frozenImage ? (
                    <div className="relative w-full h-full">
                        <img src={frozenImage} className="w-full h-full object-cover" alt="Captured" />
                        <div className="absolute inset-0 bg-cyan-500/10 z-10 animate-pulse"></div>
                        <div className="absolute top-0 left-0 w-full h-2 bg-cyan-400 blur-md shadow-[0_0_20px_cyan] animate-[scanVertical_1.5s_linear_forwards] z-20"></div>
                    </div>
                ) : (
                    <video 
                        ref={videoRef} 
                        autoPlay muted playsInline 
                        // Object-cover ensures the video fills the aspect-ratio box (cropping excess)
                        className="w-full h-full object-cover transform scale-x-[-1]"
                    />
                )}

                {/* Overlays */}
                {!frozenImage && <BiometricScanner scanning={false} />}
                
                {/* HUD Corners */}
                <div className="absolute top-4 left-4 w-8 h-8 border-t-2 border-l-2 border-cyan-400/50 rounded-tl-lg"></div>
                <div className="absolute top-4 right-4 w-8 h-8 border-t-2 border-r-2 border-cyan-400/50 rounded-tr-lg"></div>
                <div className="absolute bottom-4 left-4 w-8 h-8 border-b-2 border-l-2 border-cyan-400/50 rounded-bl-lg"></div>
                <div className="absolute bottom-4 right-4 w-8 h-8 border-b-2 border-r-2 border-cyan-400/50 rounded-br-lg"></div>

                {/* Capture Button */}
                {!counting && cameraReady && !frozenImage && (
                    <div className="absolute bottom-8 left-0 right-0 flex flex-col items-center z-50 animate-slide-in-bottom">
                        <button 
                        onClick={startCountdown}
                        className="w-16 h-16 rounded-full border-4 border-white/30 bg-white/10 backdrop-blur-md flex items-center justify-center hover:bg-cyan-500/20 hover:border-cyan-400 hover:scale-110 transition-all shadow-soft-glow group"
                        >
                        <div className="w-12 h-12 bg-white rounded-full shadow-lg group-hover:scale-90 transition-transform"></div>
                        </button>
                    </div>
                )}

                {/* Countdown Overlay */}
                {counting && !frozenImage && (
                    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
                        <div className="text-[6rem] md:text-[8rem] font-cyber font-bold text-white animate-pulse drop-shadow-[0_0_50px_rgba(255,255,255,0.8)]">
                            {count}
                        </div>
                    </div>
                )}
            </div>
         </div>
      </div>
    </div>
  );
};
