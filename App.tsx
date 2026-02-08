
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { CyberPanel, HoloButton } from './components/HUD';
import { AdminPanel } from './components/AdminPanel';
import { AppState, AnalysisResult, TTSMessages, Experience, AppTiming } from './types';
import { analyzeFaceAndProfession, generateProfessionImage } from './services/geminiService';
import { generateQRCode, uploadDataToDrive, getLocalConfig, fetchCloudConfig, saveLocalConfig, DEFAULT_START_TITLE, DEFAULT_TTS_MESSAGES, DEFAULT_TIMING, DEFAULT_BACKGROUND_URL, DEFAULT_CONFIG } from './services/storageService';
import { overlayAnalysisOnImage } from './services/imageCompositor';
import { initAudio, playSuccess, stopSpeech, playLaserSwoosh, prefetchTTS, playSmartTTS } from './services/soundService';

// PAGE IMPORTS
import { WelcomePage } from './components/pages/WelcomePage';
import { ExperienceSelectPage } from './components/pages/ExperienceSelectPage';
import { NamePage } from './components/pages/NamePage';
import { CapturePage } from './components/pages/CapturePage';
import { AnalysisPage } from './components/pages/AnalysisPage';
import { MatchingPage } from './components/pages/MatchingPage';
import { RevealPage } from './components/pages/RevealPage';
import { GeneratingPage } from './components/pages/GeneratingPage';
import { FinalPage } from './components/pages/FinalPage';
import { OfflinePage } from './components/pages/OfflinePage';
import { ErrorPage } from './components/pages/ErrorPage';
import { GalleryPage } from './components/pages/GalleryPage';

// Color Util
const hexToRgb = (hex: string) => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
    } : { r: 6, g: 182, b: 212 };
};

const adjustBrightness = (col: {r: number, g: number, b: number}, percent: number) => {
    return {
        r: Math.min(255, Math.max(0, col.r + (255 - col.r) * (percent / 100))),
        g: Math.min(255, Math.max(0, col.g + (255 - col.g) * (percent / 100))),
        b: Math.min(255, Math.max(0, col.b + (255 - col.b) * (percent / 100)))
    };
};

const darkenColor = (col: {r: number, g: number, b: number}, percent: number) => {
    return {
        r: Math.min(255, Math.max(0, col.r * (1 - percent / 100))),
        g: Math.min(255, Math.max(0, col.g * (1 - percent / 100))),
        b: Math.min(255, Math.max(0, col.b * (1 - percent / 100)))
    };
};

const rgbToHex = (c: {r: number, g: number, b: number}) => "#" + 
    ((1 << 24) + (Math.round(c.r) << 16) + (Math.round(c.g) << 8) + Math.round(c.b)).toString(16).slice(1);

const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // -- GLOBAL STATE --
  const [appState, setAppState] = useState<AppState>(AppState.WELCOME);
  const [showAdmin, setShowAdmin] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string>("");

  // -- AUTH STATE --
  const [isAppAccessGranted, setIsAppAccessGranted] = useState(() => !getLocalConfig().isAppLocked);
  const [showPinModal, setShowPinModal] = useState(() => getLocalConfig().isAppLocked);
  const [pinTarget, setPinTarget] = useState<'ADMIN' | 'APP_ACCESS'>(() => getLocalConfig().isAppLocked ? 'APP_ACCESS' : 'ADMIN');
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState(false);

  // -- SESSION DATA --
  const [userName, setUserName] = useState<string>("");
  const [activeExperiences, setActiveExperiences] = useState<Experience[]>([]);
  const [selectedExperience, setSelectedExperience] = useState<Experience | undefined>(undefined);
  const [appMode, setAppMode] = useState<'EVENT' | 'PUBLIC'>('EVENT');
  
  // -- ASYNC DATA HOLDERS --
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string>("");
  const [uploadStatus, setUploadStatus] = useState<string>("PENDING");
  
  // -- AUDIO SYNC STATE --
  const [pageDuration, setPageDuration] = useState<number>(0);

  // -- UI CONFIG --
  const [startTitle, setStartTitle] = useState(DEFAULT_START_TITLE);
  const [ttsMessages, setTTSMessages] = useState<TTSMessages>(DEFAULT_TTS_MESSAGES);
  const [appTiming, setAppTiming] = useState<AppTiming>(DEFAULT_TIMING);
  const [bgConfig, setBgConfig] = useState({ type: 'IMAGE', url: DEFAULT_BACKGROUND_URL });
  
  // -- THEME STATE --
  const [themeColor, setThemeColor] = useState(DEFAULT_CONFIG.themeColor || '#06b6d4');
  const [titleFontSize, setTitleFontSize] = useState(DEFAULT_CONFIG.titleFontSize || 6);
  const [descFontSize, setDescFontSize] = useState(DEFAULT_CONFIG.descFontSize || 1.125);

  // --- CONFIG SYNC ---
  const refreshConfig = () => {
    const local = getLocalConfig();
    setStartTitle(local.eventBranding?.title || local.startScreenTitle || DEFAULT_START_TITLE);
    setTTSMessages(local.ttsMessages || DEFAULT_TTS_MESSAGES);
    setAppMode(local.appMode);
    setAppTiming(local.timing || DEFAULT_TIMING);
    // @ts-ignore
    setBgConfig(local.background || { type: 'IMAGE', url: DEFAULT_BACKGROUND_URL });
    
    setThemeColor(local.themeColor || '#06b6d4');
    setTitleFontSize(local.titleFontSize || 6);
    setDescFontSize(local.descFontSize || 1.125);

    const mode = local.appMode;
    const available = local.experiences
        .filter(e => e.active)
        .filter(e => {
            if (mode === 'EVENT') return e.visibility === 'EVENT_ONLY' || e.visibility === 'BOTH';
            if (mode === 'PUBLIC') return e.visibility === 'PUBLIC_ONLY' || e.visibility === 'BOTH';
            return true;
        })
        .sort((a,b) => a.order - b.order);
    
    setActiveExperiences(available);

    if (mode === 'EVENT') {
        // Find default, OR fallback to first available
        let defaultExp = available.find(e => e.id === local.defaultExperienceId);
        if (!defaultExp && available.length > 0) {
            defaultExp = available[0];
        }
        setSelectedExperience(defaultExp);
    } else {
        // Public Mode: Check Expiry
        if (local.publicAccess) {
             if (!local.publicAccess.enabled) {
                 setAppState(AppState.OFFLINE);
             } else if (local.publicAccess.expiresAt && new Date() > new Date(local.publicAccess.expiresAt)) {
                 setAppState(AppState.OFFLINE);
             }
        }
    }
  };

  // --- THEME APPLICATOR ---
  useEffect(() => {
    if (!themeColor) return;
    const root = document.documentElement;
    const baseRgb = hexToRgb(themeColor);
    
    // Generate Palette
    const palette = {
        50: adjustBrightness(baseRgb, 95),
        100: adjustBrightness(baseRgb, 85),
        200: adjustBrightness(baseRgb, 70),
        300: adjustBrightness(baseRgb, 40),
        400: adjustBrightness(baseRgb, 15), // Slightly lighter than base
        500: baseRgb, // BASE
        600: darkenColor(baseRgb, 10),
        700: darkenColor(baseRgb, 20),
        800: darkenColor(baseRgb, 30),
        900: darkenColor(baseRgb, 50),
        950: darkenColor(baseRgb, 70),
    };

    // Apply to CSS Vars
    Object.entries(palette).forEach(([key, val]) => {
        root.style.setProperty(`--c-${key}`, rgbToHex(val));
    });
    
    // Apply RGB vars for transparency utilities
    root.style.setProperty(`--c-rgb-500`, `${palette[500].r}, ${palette[500].g}, ${palette[500].b}`);
    root.style.setProperty(`--c-rgb-400`, `${palette[400].r}, ${palette[400].g}, ${palette[400].b}`);
    
    // EXPOSE DARKER SHADES FOR BACKGROUND TINTS
    root.style.setProperty(`--c-rgb-900`, `${palette[900].r}, ${palette[900].g}, ${palette[900].b}`);
    root.style.setProperty(`--c-rgb-950`, `${palette[950].r}, ${palette[950].g}, ${palette[950].b}`);

  }, [themeColor]);

  useEffect(() => {
    refreshConfig();
    const checkCloud = async () => {
        const local = getLocalConfig();
        if (local.scriptUrl && local.scriptUrl.includes("script.google.com")) {
            const cloud = await fetchCloudConfig(local.scriptUrl);
            if (cloud) {
                const merged = { ...local, ...cloud };
                if (merged.isAppLocked === false) { setIsAppAccessGranted(true); setShowPinModal(false); }
                else if (merged.isAppLocked === true && !local.isAppLocked) { setIsAppAccessGranted(false); setPinTarget('APP_ACCESS'); setShowPinModal(true); }
                saveLocalConfig(merged);
                refreshConfig();
            }
        }
    };
    checkCloud();
  }, [showAdmin]);

  // --- AUTH HANDLERS ---
  const handlePinSubmit = () => {
    if (pinInput === "321654") {
      setPinInput(""); setPinError(false); setShowPinModal(false);
      if (pinTarget === 'ADMIN') setShowAdmin(true);
      else if (pinTarget === 'APP_ACCESS') { setIsAppAccessGranted(true); playSuccess(); }
    } else {
      setPinError(true); setPinInput(""); setTimeout(() => setPinError(false), 2000);
    }
  };
  const requestAdmin = () => { setPinTarget('ADMIN'); setPinInput(""); setShowPinModal(true); };

  // --- FLOW HANDLERS ---
  
  const handleStartSession = () => {
      initAudio();
      if (appMode === 'PUBLIC') {
          setAppState(AppState.EXPERIENCE_SELECTION);
      } else {
          setAppState(AppState.NAME_INPUT);
      }
  };

  const handleExperienceSelected = (exp: Experience) => {
      setSelectedExperience(exp);
      setAppState(AppState.NAME_INPUT);
  };

  const handleNameSubmitted = (name: string) => {
      setUserName(name);
      setAppState(AppState.CAPTURE);
  };

  const handleCaptureComplete = async (imageSrc: string) => {
      setCapturedImage(imageSrc);
      setAppState(AppState.ANALYSIS);
      playLaserSwoosh();
      
      try {
          const rawBase64 = imageSrc.split(',')[1];
          const analysis = await analyzeFaceAndProfession(rawBase64, userName, selectedExperience);
          setAnalysisResult(analysis);
          
          // --- TTS Logic: Queue Prefetch ---
          // 1. Searching
          const searchingMsg = selectedExperience?.tts?.searching || ttsMessages.searching;
          
          // 2. Found (Prefix + Title)
          const foundPrefix = selectedExperience?.tts?.result || ttsMessages.foundPrefix;
          const headline = analysis.headlineText || analysis.profession;
          const foundMsg = `${foundPrefix} ${headline}`;
          
          // 3. Generating (Prefix + Title)
          const genPrefix = selectedExperience?.tts?.generating || ttsMessages.generating;
          const generatingMsg = `${genPrefix} ${headline}`;

          // 4. Finished (Prefix + Title) - NEW FIELD
          const finishPrefix = selectedExperience?.tts?.finished || ttsMessages.resultIntro;
          const finishMsg = `${finishPrefix} ${headline}`;

          const narrate = analysis.narrationText || "";

          // Prefetch queue
          prefetchTTS(searchingMsg); 
          if(narrate) prefetchTTS(narrate);
          prefetchTTS(foundMsg);
          prefetchTTS(generatingMsg);
          prefetchTTS(finishMsg);

          generateProfessionImage(rawBase64, analysis)
            .then(async (rawImg) => {
                 const finalComposite = await overlayAnalysisOnImage(rawImg, analysis);
                 setGeneratedImage(finalComposite);
            })
            .catch(e => console.error("BG Gen Error", e));

      } catch (e: any) {
          console.error(e);
          setErrorMsg(e.message || "Analysis Failed");
          setAppState(AppState.ERROR);
      }
  };

  const handleAnalysisNext = async () => {
      playLaserSwoosh();
      
      // Use Custom Searching Message if available
      const msg = selectedExperience?.tts?.searching || ttsMessages.searching;
      
      // Calculate duration BEFORE switching state
      const duration = await playSmartTTS(msg);
      setPageDuration(duration); // Store duration for MatchingPage
      
      setAppState(AppState.MATCHING);
  };

  const handleMatchingNext = async () => {
      playSuccess();
      
      // Combine "Found Prefix" + Prompt Name
      const prefix = selectedExperience?.tts?.result || ttsMessages.foundPrefix;
      let textToSpeak = prefix;

      if (analysisResult) {
         const headline = analysisResult.headlineText || analysisResult.profession;
         textToSpeak = `${prefix} ${headline}`;
      }
      
      const duration = await playSmartTTS(textToSpeak);
      setPageDuration(duration); // Store duration for RevealPage
      setAppState(AppState.REVEAL);
  };

  const handleRevealNext = async () => {
      if (analysisResult) {
          const headline = analysisResult.headlineText || analysisResult.profession;
          // Use Custom Generating Prefix
          const prefix = selectedExperience?.tts?.generating || ttsMessages.generating;
          
          const duration = await playSmartTTS(`${prefix} ${headline}`);
          setPageDuration(duration); // Store duration for GeneratingPage
          setAppState(AppState.GENERATING);
      } else {
          setAppState(AppState.GENERATING);
      }
  };

  const handleGenerationNext = async () => {
      playSuccess();
      setAppState(AppState.FINAL);
      
      if (capturedImage && generatedImage && analysisResult) {
          setUploadStatus("UPLOADING");
          uploadDataToDrive({
              originalImage: capturedImage,
              aiImage: generatedImage,
              analysis: analysisResult,
              qrCodeUrl: "",
              timestamp: new Date().toISOString()
          }).then(async (res) => {
              if (res.success && res.aiUrl) {
                  setQrCode(await generateQRCode(res.aiUrl));
                  setUploadStatus("DONE");
              } else {
                  setUploadStatus("ERROR");
              }
          });
      }
      
      // Final Page only says Closing Message
      setTimeout(() => playSmartTTS(ttsMessages.closing), 1000);
  };

  const handleReset = () => {
      stopSpeech();
      setCapturedImage(null);
      setAnalysisResult(null);
      setGeneratedImage(null);
      setQrCode("");
      setUploadStatus("PENDING");
      if (appMode === 'PUBLIC') setSelectedExperience(undefined);
      setAppState(AppState.WELCOME);
  };

  const handleDownload = () => {
      if (!generatedImage) return;
      const link = document.createElement('a');
      link.href = generatedImage;
      const professionName = analysisResult?.headlineText || analysisResult?.profession || 'result';
      link.download = `neon_id_${professionName.replace(/\s+/g, '_')}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };

  // --- HELPER: CONSTRUCT RESULT TTS STRING ---
  const getFinishMessage = () => {
      const finishPrefix = selectedExperience?.tts?.finished || ttsMessages.resultIntro;
      const headline = analysisResult?.headlineText || analysisResult?.profession || "";
      return `${finishPrefix} ${headline}`;
  };

  // --- RENDER ROUTER ---
  
  if (!isAppAccessGranted && showPinModal) {
      return (
        <div className="relative w-screen h-[100dvh] bg-black text-white font-sans flex items-center justify-center">
             <CyberPanel title="KIOSK LOCKED" variant={pinError ? "alert" : "default"} className="w-full max-w-sm p-6">
                <div className="flex flex-col gap-4 items-center">
                    <div className="text-xs text-cyan-500 font-bold uppercase tracking-widest text-center">SYSTEM LOCKED <br/> ENTER PIN TO ACCESS</div>
                    <input type="password" value={pinInput} onChange={(e) => setPinInput(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl text-center p-3 text-2xl font-cyber text-white tracking-[0.5em] focus:border-cyan-400 focus:outline-none" placeholder="******" autoFocus maxLength={6} onKeyDown={(e) => e.key === 'Enter' && handlePinSubmit()} />
                    {pinError && <div className="text-red-500 text-xs font-bold animate-pulse">ACCESS DENIED</div>}
                    <HoloButton onClick={handlePinSubmit} className="w-full">UNLOCK SYSTEM</HoloButton>
                </div>
            </CyberPanel>
        </div>
      );
  }

  return (
    <div className="relative w-screen h-[100dvh] bg-cyber-black text-white font-sans select-none overflow-hidden">
       
       {/* DYNAMIC BACKGROUND */}
       <div className="absolute inset-0 z-0">
           {bgConfig.type === 'VIDEO' ? (
               <video 
                  src={bgConfig.url} 
                  autoPlay loop muted playsInline 
                  className="w-full h-full object-cover opacity-40"
               />
           ) : (
               <div 
                  className="w-full h-full bg-cover bg-center opacity-40" 
                  style={{ backgroundImage: `url('${bgConfig.url}')` }} 
               />
           )}
       </div>

       <div className="absolute inset-0 z-0 bg-gradient-to-t from-black via-[#0b1221]/80 to-transparent"></div>
       <canvas ref={canvasRef} className="hidden" />

       {showAdmin && <AdminPanel onClose={() => setShowAdmin(false)} />}
       
       {showPinModal && isAppAccessGranted && (
        <div className="absolute inset-0 z-[100] bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
           <CyberPanel title="SECURITY CLEARANCE" variant={pinError ? "alert" : "default"} className="w-full max-w-sm p-6">
              <input type="password" value={pinInput} onChange={(e) => setPinInput(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl text-center p-3 text-2xl font-cyber text-white tracking-[0.5em]" placeholder="******" autoFocus maxLength={6} onKeyDown={(e) => e.key === 'Enter' && handlePinSubmit()} />
              <div className="flex w-full gap-2 mt-4">
                <HoloButton onClick={handlePinSubmit} className="flex-1">UNLOCK</HoloButton>
                <button onClick={() => setShowPinModal(false)} className="px-4 text-xs text-red-400 hover:text-red-200">CANCEL</button>
              </div>
           </CyberPanel>
        </div>
       )}

       <div className="relative z-10 w-full h-full">
           {appState === AppState.OFFLINE && <OfflinePage onAdmin={requestAdmin} />}
           
           {appState === AppState.WELCOME && (
               <WelcomePage 
                 title={startTitle} 
                 onStart={handleStartSession} 
                 onAdmin={requestAdmin} 
                 onGallery={() => setAppState(AppState.GALLERY)}
                 // THEME PROPS
                 titleSize={titleFontSize}
                 descSize={descFontSize}
               />
           )}

           {appState === AppState.GALLERY && (
               <GalleryPage onBack={() => setAppState(AppState.WELCOME)} />
           )}

           {appState === AppState.EXPERIENCE_SELECTION && <ExperienceSelectPage experiences={activeExperiences} onSelect={handleExperienceSelected} />}
           {appState === AppState.NAME_INPUT && <NamePage onSubmit={handleNameSubmitted} />}
           {appState === AppState.CAPTURE && <CapturePage onCapture={handleCaptureComplete} onError={() => { setErrorMsg("Camera Error"); setAppState(AppState.ERROR); }} />}
           
           {appState === AppState.ANALYSIS && capturedImage && (
               <AnalysisPage 
                 imageSrc={capturedImage} 
                 analysis={analysisResult} 
                 onNext={handleAnalysisNext}
                 typingSpeed={appTiming.typewriterDelay} 
               />
           )}

           {appState === AppState.MATCHING && (
               <MatchingPage 
                  onNext={handleMatchingNext} 
                  minDuration={pageDuration} 
                  minDisplayTime={appTiming.matchingMin}
               />
           )}
           
           {appState === AppState.REVEAL && analysisResult && (
               <RevealPage 
                   analysis={analysisResult} 
                   onNext={handleRevealNext} 
                   minDuration={pageDuration}
                   minDisplayTime={appTiming.revealMin} 
               />
           )}
           
           {appState === AppState.GENERATING && (
               <GeneratingPage 
                  isReady={!!generatedImage} 
                  generatedImage={generatedImage} 
                  onNext={handleGenerationNext} 
                  minDuration={pageDuration}
                  speakText={getFinishMessage()}
                  minLoadTime={appTiming.generatingMin}
                  minShowTime={appTiming.revealMin} // Re-using reveal min for the final show delay
               />
           )}

           {appState === AppState.FINAL && capturedImage && generatedImage && analysisResult && (
               <FinalPage 
                  originalImage={capturedImage}
                  generatedImage={generatedImage}
                  analysis={analysisResult}
                  qrCode={qrCode}
                  uploadStatus={uploadStatus}
                  onDownload={handleDownload}
                  onReset={handleReset}
               />
           )}

           {appState === AppState.ERROR && <ErrorPage message={errorMsg} onRetry={handleReset} />}
       </div>

       <footer className="absolute bottom-0 w-full py-2 z-0 flex justify-center opacity-30 pointer-events-none">
         <p className="text-[10px] text-cyan-400 font-mono tracking-[0.2em]">POWERED BY COROAI.APP</p>
       </footer>
    </div>
  );
};

export default App;
