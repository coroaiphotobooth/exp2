
import React, { useState, useEffect, useRef } from 'react';
import { HoloButton, CyberPanel } from './HUD';
import { AppConfig, Experience, TTSMessages, Result, OverlayConfig, ElevenLabsSettings } from '../types';
import { getLocalConfig, saveLocalConfig, saveCloudConfig, fetchCloudConfig, compressReferenceImage, DEFAULT_TIMING, DEFAULT_CONFIG, DEFAULT_OVERLAY_CONFIG, DEFAULT_ELEVENLABS_SETTINGS } from '../services/storageService';
import { playSmartTTS } from '../services/soundService';

interface AdminPanelProps { onClose: () => void; }

type Tab = 'GENERAL' | 'THEME' | 'OVERLAY' | 'EXPERIENCES';

export const AdminPanel: React.FC<AdminPanelProps> = ({ onClose }) => {
  const [config, setConfig] = useState<AppConfig>(() => getLocalConfig());
  const [status, setStatus] = useState<{ msg: string; type: 'idle' | 'success' | 'error' | 'loading' }>({ msg: '', type: 'idle' });
  const [activeTab, setActiveTab] = useState<Tab>('GENERAL');
  
  // Validation Warnings
  const [warnings, setWarnings] = useState<string[]>([]);
  
  // Check Env Vars
  // @ts-ignore
  const hasElevenLabsEnv = typeof import.meta !== 'undefined' && import.meta.env?.VITE_ELEVENLABS_API_KEY ? true : false;

  // Experience Editor State
  const [editingExpId, setEditingExpId] = useState<string | null>(null);
  const editingExp = config.experiences?.find(e => e.id === editingExpId);
  const [editingResultId, setEditingResultId] = useState<string | null>(null);

  // Background Upload Ref
  const bgFileInputRef = useRef<HTMLInputElement>(null);

  // Auto-Sync
  useEffect(() => {
    const sync = async () => {
      if (config.scriptUrl && config.scriptUrl.includes("script.google.com")) {
        setStatus({ msg: 'Syncing...', type: 'loading' });
        const cloudConfig = await fetchCloudConfig(config.scriptUrl);
        if (cloudConfig) {
          setConfig(prev => ({ ...prev, ...cloudConfig }));
          setStatus({ msg: 'Synced.', type: 'success' });
        } else {
            setStatus({ msg: 'Cloud offline.', type: 'idle' });
        }
      }
    };
    sync();
  }, []);

  // Validation Effect
  useEffect(() => {
      const warns: string[] = [];
      
      // Check Default Experience
      if (config.appMode === 'EVENT') {
          const defaultExp = config.experiences.find(e => e.id === config.defaultExperienceId);
          if (!defaultExp && config.experiences.length > 0) warns.push("Default Experience not selected.");
          else if (defaultExp && !defaultExp.active) warns.push(`Default Experience '${defaultExp.title}' is INACTIVE.`);
      }

      // Check Experiences structure
      config.experiences.forEach(e => {
          if (e.active) {
               const activeResults = e.results?.filter(r => r.active) || [];
               if (activeResults.length === 0) warns.push(`Experience '${e.title}' has NO ACTIVE RESULTS. It will fail.`);
          }
      });
      
      if (!hasElevenLabsEnv && config.ttsMode === 'API' && config.elevenLabsVoiceId) {
          warns.push("ElevenLabs Voice ID is set, but API Key is missing from Environment Variables.");
      }

      setWarnings(warns);
  }, [config, hasElevenLabsEnv]);

  const handleSave = async () => {
    setStatus({ msg: 'Saving...', type: 'loading' });
    saveLocalConfig(config);
    const success = await saveCloudConfig(config);
    setStatus({ msg: success ? 'Saved & Synced.' : 'Saved Locally Only.', type: success ? 'success' : 'error' });
  };

  const updateConfig = (key: keyof AppConfig, val: any) => setConfig(p => ({ ...p, [key]: val }));

  const updateTiming = (key: keyof typeof DEFAULT_TIMING, val: number) => {
      setConfig(prev => ({
          ...prev,
          timing: { ...prev.timing, [key]: val }
      }));
  };
  
  const updateOverlay = (key: keyof OverlayConfig, val: any) => {
      setConfig(prev => ({
          ...prev,
          overlay: { ...(prev.overlay || DEFAULT_OVERLAY_CONFIG), [key]: val }
      }));
  };

  const updateElevenLabs = (key: keyof ElevenLabsSettings, val: any) => {
      setConfig(prev => ({
          ...prev,
          elevenLabsSettings: {
              ...(prev.elevenLabsSettings || DEFAULT_ELEVENLABS_SETTINGS),
              [key]: val
          }
      }));
  };

  const testVoice = () => {
      // We must save local config first so the service picks it up
      saveLocalConfig(config);
      playSmartTTS("Halo, ini tes suara CoroAI. Bagaimana menurut anda?", undefined, 1.0);
  };

  const handleBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          // Limit 1.5MB
          if (file.size > 1.5 * 1024 * 1024) {
              alert("Image too large. Max size is 1.5MB.");
              return;
          }

          const reader = new FileReader();
          reader.onload = (event) => {
              const base64 = event.target?.result as string;
              setConfig(prev => ({
                  ...prev,
                  background: { type: 'IMAGE', url: base64 }
              }));
          };
          reader.readAsDataURL(file);
      }
  };

  // --- EXPERIENCE HELPERS ---
  const addExperience = () => {
      const newId = `exp_${Date.now()}`;
      const newExp: Experience = {
          id: newId,
          title: 'New Experience',
          description: 'Description here',
          icon: '✨',
          active: false,
          visibility: 'BOTH',
          order: config.experiences.length + 1,
          tts: { searching: '', result: '', generating: '', finished: '' },
          analysis: { systemPrompt: 'Analyze the users face, expression, and accessories. Determine the vibe and choose the best matching Result ID from the list.' },
          reveal: { narrationTemplate: '{archetype}', headlineTemplate: '{item}', subheadlineTemplate: '{archetype}' },
          image: { promptTemplate: 'Portrait of {name} as {item}.' },
          results: [] 
      };
      
      setConfig(prev => ({
          ...prev,
          experiences: [...prev.experiences, newExp]
      }));
      setEditingExpId(newId);
  };

  const deleteExperience = (id: string) => {
      const expToDelete = config.experiences.find(x => x.id === id);
      if (!expToDelete) return; 

      if(window.confirm(`⚠️ WARNING: DELETE EXPERIENCE PERMANENTLY?\n\nTitle: "${expToDelete.title}"\n\nThis will remove it from the database.`)) {
          setConfig(prev => {
              const newExps = prev.experiences.filter(exp => exp.id !== id);
              return { ...prev, experiences: newExps };
          });
          if (editingExpId === id) setEditingExpId(null);
      }
  };

  const updateExpField = (id: string, field: keyof Experience, val: any) => {
      setConfig(prev => ({
          ...prev,
          experiences: prev.experiences.map(e => e.id === id ? { ...e, [field]: val } : e)
      }));
  };
  
  const updateNestedExp = (id: string, section: 'analysis' | 'reveal' | 'image' | 'tts', field: string, val: string) => {
       setConfig(prev => ({
           ...prev,
           experiences: prev.experiences.map(e => {
               if(e.id !== id) return e;
               // @ts-ignore
               return { ...e, [section]: { ...e[section], [field]: val } };
           })
       }));
  };

  // --- RESULTS MANAGER HELPERS ---
  const addResult = (expId: string) => {
      const newResult: Result = {
          id: `prompt_${Date.now()}`,
          label: 'New Prompt',
          active: true,
          imagePrompt: 'Photorealistic portrait of {name}...',
          referenceImage: ''
      };
      setConfig(prev => ({
          ...prev,
          experiences: prev.experiences.map(e => {
              if (e.id === expId) {
                  return { ...e, results: [...(e.results || []), newResult] };
              }
              return e;
          })
      }));
      setEditingResultId(newResult.id);
  };

  const updateResult = (expId: string, resultId: string, field: keyof Result, val: any) => {
      setConfig(prev => ({
          ...prev,
          experiences: prev.experiences.map(e => {
              if (e.id === expId) {
                  const newResults = (e.results || []).map(r => r.id === resultId ? { ...r, [field]: val } : r);
                  return { ...e, results: newResults };
              }
              return e;
          })
      }));
  };

  const deleteResult = (expId: string, resultId: string) => {
       if(!window.confirm("Delete this prompt permanently?")) return;
       setConfig(prev => ({
          ...prev,
          experiences: prev.experiences.map(e => {
              if (e.id === expId) {
                  return { ...e, results: (e.results || []).filter(r => r.id !== resultId) };
              }
              return e;
          })
      }));
      if(editingResultId === resultId) setEditingResultId(null);
  };

  const handleRefImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, expId: string, resultId: string) => {
      if (e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          const reader = new FileReader();
          reader.onload = async (event) => {
              const base64 = event.target?.result as string;
              // Compress to save config space
              const compressed = await compressReferenceImage(base64, 600, 0.6);
              updateResult(expId, resultId, 'referenceImage', compressed);
          };
          reader.readAsDataURL(file);
      }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-xl overflow-y-auto">
      <div className="min-h-full p-4 md:p-8 font-mono max-w-6xl mx-auto">
          
        <div className="flex justify-between items-center mb-6 border-b border-cyan-500/20 bg-cyan-900/20 p-4 rounded-lg">
            <h1 className="text-2xl font-cyber text-white tracking-widest">ADMIN CONSOLE</h1>
            <div className="flex gap-4">
                 <div className={`px-4 py-1 rounded text-xs font-bold ${status.type === 'success' ? 'bg-green-500/20 text-green-400' : 'bg-gray-800 text-gray-400'}`}>
                     {status.msg || 'READY'}
                 </div>
                 <HoloButton onClick={handleSave} className="!py-2 !px-4 text-xs">SAVE CHANGES</HoloButton>
                 <button onClick={onClose} className="text-red-400 hover:text-white font-bold text-xl px-4">X</button>
            </div>
        </div>

        {/* TABS */}
        <div className="flex gap-2 mb-6 flex-wrap">
            {['GENERAL', 'THEME', 'OVERLAY', 'EXPERIENCES'].map((t) => (
                <button 
                  key={t}
                  onClick={() => setActiveTab(t as Tab)} 
                  className={`px-6 py-3 text-sm font-bold tracking-widest rounded-t-lg ${activeTab === t ? 'bg-cyan-900/40 text-cyan-400 border-t border-x border-cyan-500/50' : 'bg-black/40 text-gray-500 hover:text-white'}`}
                >
                    {t}
                </button>
            ))}
        </div>

        {/* === GENERAL TAB === */}
        {activeTab === 'GENERAL' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-slide-in-bottom">
                
                {/* CONFIG HEALTH */}
                {warnings.length > 0 && (
                    <CyberPanel title="CONFIGURATION WARNINGS" variant="alert" className="col-span-1 md:col-span-2">
                        <ul className="list-disc list-inside text-xs text-red-200 space-y-1">
                            {warnings.map((w, i) => <li key={i}>{w}</li>)}
                        </ul>
                    </CyberPanel>
                )}
                
                {/* 1. OUTPUT SETTINGS (NEW) */}
                <CyberPanel title="OUTPUT & FORMAT" className="space-y-4">
                     <div>
                        <label className="text-xs text-cyan-400 font-bold block mb-1">IMAGE ASPECT RATIO</label>
                        <select 
                            value={config.aspectRatio || '3:4'}
                            onChange={(e) => updateConfig('aspectRatio', e.target.value)}
                            className="w-full bg-black border border-white/20 rounded p-2 text-white text-sm font-mono"
                        >
                            <option value="1:1">1:1 (Square)</option>
                            <option value="3:4">3:4 (Portrait Standard)</option>
                            <option value="4:3">4:3 (Landscape Standard)</option>
                            <option value="9:16">9:16 (Story / Phone Full)</option>
                            <option value="16:9">16:9 (Cinematic)</option>
                            <option value="2:3">2:3 (Classic Portrait)</option>
                            <option value="3:2">3:2 (Classic Landscape)</option>
                        </select>
                        <p className="text-[10px] text-gray-500 mt-1">Controls Camera Capture Crop and AI Output Generation.</p>
                    </div>
                </CyberPanel>

                {/* 2. APP MODE */}
                <CyberPanel title="APP MODE & ACCESS" className="space-y-4">
                    <div className="flex items-center justify-between">
                        <label className="text-xs text-gray-400 font-bold">OPERATING MODE</label>
                        <div className="flex bg-black rounded p-1">
                            <button onClick={() => updateConfig('appMode', 'EVENT')} className={`px-4 py-1 text-xs font-bold rounded ${config.appMode === 'EVENT' ? 'bg-cyan-500 text-black' : 'text-gray-500'}`}>EVENT</button>
                            <button onClick={() => updateConfig('appMode', 'PUBLIC')} className={`px-4 py-1 text-xs font-bold rounded ${config.appMode === 'PUBLIC' ? 'bg-cyan-500 text-black' : 'text-gray-500'}`}>PUBLIC</button>
                        </div>
                    </div>
                    
                    <div className="flex items-center justify-between">
                        <label className="text-xs text-gray-400 font-bold">PUBLIC ACCESS</label>
                        <button onClick={() => updateConfig('publicAccess', { ...config.publicAccess, enabled: !config.publicAccess.enabled })} 
                            className={`px-3 py-1 text-xs font-bold rounded border ${config.publicAccess.enabled ? 'border-green-500 text-green-400' : 'border-red-500 text-red-400'}`}>
                            {config.publicAccess.enabled ? 'ENABLED' : 'DISABLED'}
                        </button>
                    </div>

                    <div>
                        <label className="text-xs text-gray-400 font-bold block mb-1">PUBLIC EXPIRY (ISO DATE)</label>
                        <input 
                            type="text" 
                            value={config.publicAccess.expiresAt || ''}
                            onChange={(e) => updateConfig('publicAccess', { ...config.publicAccess, expiresAt: e.target.value })}
                            placeholder="YYYY-MM-DDTHH:mm:ss"
                            className="w-full bg-black border border-white/20 rounded p-2 text-white text-xs"
                        />
                    </div>
                     <div className="flex items-center justify-between pt-2 border-t border-cyan-500/20">
                        <label className="text-xs text-gray-400 font-bold">KIOSK LOCK</label>
                        <button onClick={() => updateConfig('isAppLocked', !config.isAppLocked)} 
                            className={`px-3 py-1 text-xs font-bold rounded border ${config.isAppLocked ? 'border-red-500 text-red-400' : 'border-green-500 text-green-400'}`}>
                            {config.isAppLocked ? 'LOCKED' : 'UNLOCKED'}
                        </button>
                    </div>
                </CyberPanel>

                {/* 3. BACKGROUND SETTINGS */}
                <CyberPanel title="BACKGROUND SETTINGS" className="space-y-4">
                    <div>
                        <label className="text-xs text-gray-400 font-bold block mb-1">BACKGROUND TYPE</label>
                        <div className="flex bg-black rounded p-1">
                            <button 
                                onClick={() => setConfig(prev => ({ ...prev, background: { ...prev.background, type: 'IMAGE' } }))}
                                className={`px-4 py-1 text-xs font-bold rounded ${config.background?.type === 'IMAGE' ? 'bg-cyan-500 text-black' : 'text-gray-500'}`}
                            >
                                IMAGE
                            </button>
                            <button 
                                onClick={() => setConfig(prev => ({ ...prev, background: { ...prev.background, type: 'VIDEO' } }))}
                                className={`px-4 py-1 text-xs font-bold rounded ${config.background?.type === 'VIDEO' ? 'bg-purple-500 text-black' : 'text-gray-500'}`}
                            >
                                VIDEO
                            </button>
                        </div>
                    </div>

                    <div>
                        <label className="text-xs text-gray-400 font-bold block mb-1">
                            {config.background?.type === 'VIDEO' ? 'VIDEO URL (MP4)' : 'IMAGE URL (or Upload)'}
                        </label>
                        <input 
                            type="text" 
                            value={config.background?.url || ''}
                            onChange={(e) => setConfig(prev => ({ ...prev, background: { ...prev.background, url: e.target.value } }))}
                            className="w-full bg-black border border-white/20 rounded p-2 text-white text-xs font-mono break-all"
                            placeholder={config.background?.type === 'VIDEO' ? "https://..." : "https://... or Base64"}
                        />
                    </div>

                    {config.background?.type === 'IMAGE' && (
                        <div className="p-3 bg-white/5 rounded border border-white/10 flex flex-col items-center">
                            <span className="text-[10px] text-gray-500 mb-2">OR UPLOAD LOCAL FILE (MAX 1.5MB)</span>
                            <div className="relative overflow-hidden inline-block">
                                <button className="bg-cyan-900/40 border border-cyan-500/50 text-cyan-200 px-4 py-2 rounded text-xs hover:bg-cyan-800/40">
                                    CHOOSE FILE
                                </button>
                                <input 
                                    ref={bgFileInputRef}
                                    type="file" 
                                    accept="image/*"
                                    onChange={handleBgUpload}
                                    className="absolute inset-0 opacity-0 cursor-pointer"
                                />
                            </div>
                        </div>
                    )}
                </CyberPanel>

                {/* 4. TIMING & AUDIO SETTINGS */}
                <CyberPanel title="TIMING & AUDIO" className="space-y-4">
                    <p className="text-[10px] text-gray-500 mb-2">Adjust delays and configure TTS Engine.</p>
                    
                    {/* TTS MODE */}
                    <div className="mb-4 pb-4 border-b border-white/10">
                        <label className="text-xs text-gray-400 font-bold block mb-2">TTS ENGINE</label>
                        <div className="flex bg-black rounded p-1 mb-2">
                             <button onClick={() => updateConfig('ttsMode', 'API')} className={`flex-1 py-1 text-xs font-bold rounded ${config.ttsMode === 'API' ? 'bg-cyan-500 text-black' : 'text-gray-500'}`}>ELEVENLABS / GEMINI</button>
                             <button onClick={() => updateConfig('ttsMode', 'BROWSER')} className={`flex-1 py-1 text-xs font-bold rounded ${config.ttsMode === 'BROWSER' ? 'bg-cyan-500 text-black' : 'text-gray-500'}`}>BROWSER NATIVE</button>
                        </div>
                        
                        {config.ttsMode === 'API' && (
                            <div className="space-y-3 bg-white/5 p-3 rounded">
                                <div className="flex justify-between items-center">
                                    <span className="text-[10px] font-bold text-gray-300">ELEVENLABS API KEY</span>
                                    {hasElevenLabsEnv ? (
                                        <span className="text-[10px] bg-green-500/20 text-green-400 px-2 py-0.5 rounded border border-green-500/30">SECURED IN ENV</span>
                                    ) : (
                                        <span className="text-[10px] bg-red-500/20 text-red-400 px-2 py-0.5 rounded border border-red-500/30">MISSING ENV VAR</span>
                                    )}
                                </div>
                                <div className="text-[10px] text-gray-500 leading-tight">
                                    Key must be set in <code>VITE_ELEVENLABS_API_KEY</code>. Input removed from Admin for security.
                                </div>

                                <div>
                                    <label className="text-[10px] text-gray-400 block mb-1">VOICE ID</label>
                                    <input 
                                        type="text" 
                                        value={config.elevenLabsVoiceId || ''}
                                        onChange={(e) => updateConfig('elevenLabsVoiceId', e.target.value)}
                                        className="w-full bg-black border border-white/20 rounded p-1 text-xs text-white"
                                        placeholder="e.g. 21m00Tcm4TlvDq8ikWAM"
                                    />
                                </div>

                                {/* ELEVENLABS VOICE CONTROLS (NEW) */}
                                <div className="pt-2 border-t border-white/10 mt-2 space-y-4">
                                    <div className="flex justify-between items-center">
                                        <label className="text-[10px] text-cyan-400 font-bold">ELEVENLABS VOICE CONTROLS</label>
                                        <button onClick={testVoice} className="text-[10px] bg-cyan-900/60 border border-cyan-500/30 text-cyan-200 px-2 py-1 rounded hover:bg-cyan-500 hover:text-black transition-colors">TEST VOICE</button>
                                    </div>
                                    
                                    {/* Speed */}
                                    <div>
                                        <div className="flex justify-between items-center mb-1">
                                            <span className="text-[10px] text-gray-400">Speed (0.7-1.2)</span>
                                            <span className="text-[10px] text-white bg-black/50 px-1 rounded">{config.elevenLabsSettings?.speed || 1.0}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[8px] text-gray-600">Slower</span>
                                            <input type="range" min="0.70" max="1.20" step="0.01" 
                                                value={config.elevenLabsSettings?.speed || 1.0} 
                                                onChange={(e) => updateElevenLabs('speed', parseFloat(e.target.value))} 
                                                className="flex-1 accent-cyan-500 h-1 bg-white/10 rounded cursor-pointer" />
                                            <span className="text-[8px] text-gray-600">Faster</span>
                                        </div>
                                    </div>

                                    {/* Stability */}
                                    <div>
                                        <div className="flex justify-between items-center mb-1">
                                            <span className="text-[10px] text-gray-400">Stability</span>
                                            <span className="text-[10px] text-white bg-black/50 px-1 rounded">{config.elevenLabsSettings?.stability || 0.5}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[8px] text-gray-600">More Variable</span>
                                            <input type="range" min="0.0" max="1.0" step="0.01" 
                                                value={config.elevenLabsSettings?.stability || 0.5} 
                                                onChange={(e) => updateElevenLabs('stability', parseFloat(e.target.value))} 
                                                className="flex-1 accent-cyan-500 h-1 bg-white/10 rounded cursor-pointer" />
                                            <span className="text-[8px] text-gray-600">More Stable</span>
                                        </div>
                                    </div>

                                    {/* Similarity */}
                                    <div>
                                        <div className="flex justify-between items-center mb-1">
                                            <span className="text-[10px] text-gray-400">Similarity</span>
                                            <span className="text-[10px] text-white bg-black/50 px-1 rounded">{config.elevenLabsSettings?.similarityBoost || 0.75}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[8px] text-gray-600">Low</span>
                                            <input type="range" min="0.0" max="1.0" step="0.01" 
                                                value={config.elevenLabsSettings?.similarityBoost || 0.75} 
                                                onChange={(e) => updateElevenLabs('similarityBoost', parseFloat(e.target.value))} 
                                                className="flex-1 accent-cyan-500 h-1 bg-white/10 rounded cursor-pointer" />
                                            <span className="text-[8px] text-gray-600">High</span>
                                        </div>
                                    </div>

                                    {/* Style */}
                                    <div>
                                        <div className="flex justify-between items-center mb-1">
                                            <span className="text-[10px] text-gray-400">Style Exaggeration</span>
                                            <span className="text-[10px] text-white bg-black/50 px-1 rounded">{config.elevenLabsSettings?.style || 0.0}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-[8px] text-gray-600">None</span>
                                            <input type="range" min="0.0" max="1.0" step="0.01" 
                                                value={config.elevenLabsSettings?.style || 0.0} 
                                                onChange={(e) => updateElevenLabs('style', parseFloat(e.target.value))} 
                                                className="flex-1 accent-cyan-500 h-1 bg-white/10 rounded cursor-pointer" />
                                            <span className="text-[8px] text-gray-600">Exaggerated</span>
                                        </div>
                                    </div>

                                    <div className="flex justify-between items-center gap-4">
                                        <div className="flex-1 flex justify-between items-center bg-white/5 p-2 rounded">
                                             <label className="text-[10px] text-gray-400">Speaker Boost</label>
                                             <input type="checkbox" checked={config.elevenLabsSettings?.speakerBoost ?? true} onChange={(e) => updateElevenLabs('speakerBoost', e.target.checked)} className="accent-cyan-500" />
                                        </div>
                                        <div className="flex-1 flex flex-col gap-1">
                                             <label className="text-[8px] text-gray-500">Latency Optimization</label>
                                             <select 
                                                value={config.elevenLabsSettings?.optimizeLatency ?? 0}
                                                onChange={(e) => updateElevenLabs('optimizeLatency', parseInt(e.target.value))}
                                                className="bg-black border border-white/20 rounded text-[10px] text-white p-1"
                                             >
                                                 <option value={0}>0 - Default</option>
                                                 <option value={1}>1 - Normal</option>
                                                 <option value={2}>2 - Strong</option>
                                                 <option value={3}>3 - Max</option>
                                                 <option value={4}>4 - Ultra</option>
                                             </select>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Typewriter Speed */}
                    <div>
                        <div className="flex justify-between items-center mb-1">
                            <label className="text-xs text-cyan-400 font-bold">TYPEWRITER SPEED (Analysis)</label>
                            <span className="text-[10px] text-white font-mono bg-cyan-900/50 px-2 rounded">{config.timing?.typewriterDelay || 50}ms / char</span>
                        </div>
                        <input 
                            type="range" min="10" max="150" step="10"
                            value={config.timing?.typewriterDelay || 50}
                            onChange={(e) => updateTiming('typewriterDelay', parseInt(e.target.value))}
                            className="w-full accent-cyan-500 h-1 bg-white/20 rounded cursor-pointer"
                        />
                    </div>

                    {/* TTS Speed */}
                    <div>
                        <div className="flex justify-between items-center mb-1">
                            <label className="text-xs text-cyan-400 font-bold">TTS PLAYBACK RATE (Global)</label>
                            <span className="text-[10px] text-white font-mono bg-cyan-900/50 px-2 rounded">{config.ttsSpeed || 1.1}x</span>
                        </div>
                        <input 
                            type="range" min="0.5" max="2.0" step="0.1"
                            value={config.ttsSpeed || 1.1}
                            onChange={(e) => updateConfig('ttsSpeed', parseFloat(e.target.value))}
                            className="w-full accent-cyan-500 h-1 bg-white/20 rounded cursor-pointer"
                        />
                    </div>

                    {/* Matching Duration */}
                    <div>
                        <div className="flex justify-between items-center mb-1">
                            <label className="text-xs text-cyan-400 font-bold">MATCHING DURATION (Min)</label>
                            <span className="text-[10px] text-white font-mono bg-cyan-900/50 px-2 rounded">{(config.timing?.matchingMin || 6000) / 1000}s</span>
                        </div>
                        <input 
                            type="range" min="1000" max="15000" step="500"
                            value={config.timing?.matchingMin || 6000}
                            onChange={(e) => updateTiming('matchingMin', parseInt(e.target.value))}
                            className="w-full accent-cyan-500 h-1 bg-white/20 rounded cursor-pointer"
                        />
                    </div>

                    {/* Reveal Duration */}
                    <div>
                        <div className="flex justify-between items-center mb-1">
                            <label className="text-xs text-cyan-400 font-bold">REVEAL DURATION (Min)</label>
                            <span className="text-[10px] text-white font-mono bg-cyan-900/50 px-2 rounded">{(config.timing?.revealMin || 8000) / 1000}s</span>
                        </div>
                        <input 
                            type="range" min="1000" max="15000" step="500"
                            value={config.timing?.revealMin || 8000}
                            onChange={(e) => updateTiming('revealMin', parseInt(e.target.value))}
                            className="w-full accent-cyan-500 h-1 bg-white/20 rounded cursor-pointer"
                        />
                    </div>
                    
                    {/* Generating Duration */}
                    <div>
                        <div className="flex justify-between items-center mb-1">
                            <label className="text-xs text-cyan-400 font-bold">GENERATING SUSPENSE (Min)</label>
                            <span className="text-[10px] text-white font-mono bg-cyan-900/50 px-2 rounded">{(config.timing?.generatingMin || 5000) / 1000}s</span>
                        </div>
                        <input 
                            type="range" min="1000" max="20000" step="500"
                            value={config.timing?.generatingMin || 5000}
                            onChange={(e) => updateTiming('generatingMin', parseInt(e.target.value))}
                            className="w-full accent-cyan-500 h-1 bg-white/20 rounded cursor-pointer"
                        />
                    </div>
                </CyberPanel>

                {/* 5. BRANDING */}
                <CyberPanel title="EVENT BRANDING" className="space-y-4">
                     <div>
                        <label className="text-xs text-gray-400 font-bold block mb-1">EVENT TITLE</label>
                        <input 
                            type="text" 
                            value={config.eventBranding?.title || ''}
                            onChange={(e) => updateConfig('eventBranding', { ...config.eventBranding, title: e.target.value })}
                            className="w-full bg-black border border-white/20 rounded p-2 text-white text-sm"
                        />
                    </div>
                     <div>
                        <label className="text-xs text-gray-400 font-bold block mb-1">DEFAULT EXPERIENCE (EVENT MODE)</label>
                        <select 
                            value={config.defaultExperienceId || ''}
                            onChange={(e) => updateConfig('defaultExperienceId', e.target.value)}
                            className="w-full bg-black border border-white/20 rounded p-2 text-white text-sm"
                        >
                            <option value="">-- Select Default --</option>
                            {config.experiences.map(e => (
                                <option key={e.id} value={e.id}>{e.title}{e.active ? '' : ' (Inactive)'}</option>
                            ))}
                        </select>
                    </div>
                </CyberPanel>

                {/* 6. CLOUD STORAGE */}
                <CyberPanel title="CLOUD STORAGE CONFIG" className="space-y-4 col-span-1 md:col-span-2">
                    <p className="text-[10px] text-gray-500 mb-2">Configure Google Drive Folder IDs and Apps Script URL.</p>
                    <div>
                        <label className="text-xs text-cyan-400 font-bold block mb-1">APPS SCRIPT URL</label>
                        <input 
                            type="text" 
                            value={config.scriptUrl || ''}
                            onChange={(e) => updateConfig('scriptUrl', e.target.value)}
                            className="w-full bg-black border border-white/20 rounded p-2 text-white text-xs font-mono break-all"
                            placeholder="https://script.google.com/macros/s/..."
                        />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="text-xs text-gray-400 font-bold block mb-1">ORIGINAL IMAGE FOLDER ID</label>
                            <input 
                                type="text" 
                                value={config.origFolderId || ''}
                                onChange={(e) => updateConfig('origFolderId', e.target.value)}
                                className="w-full bg-black border border-white/20 rounded p-2 text-white text-xs font-mono"
                                placeholder="Folder ID for Capture"
                            />
                        </div>
                        <div>
                            <label className="text-xs text-gray-400 font-bold block mb-1">AI IMAGE FOLDER ID</label>
                            <input 
                                type="text" 
                                value={config.aiFolderId || ''}
                                onChange={(e) => updateConfig('aiFolderId', e.target.value)}
                                className="w-full bg-black border border-white/20 rounded p-2 text-white text-xs font-mono"
                                placeholder="Folder ID for Result"
                            />
                        </div>
                    </div>
                </CyberPanel>
                
                <div className="col-span-1 md:col-span-2">
                    <HoloButton onClick={handleSave} className="w-full">SAVE & SYNC CONFIG</HoloButton>
                </div>
            </div>
        )}

        {/* === THEME TAB === */}
        {activeTab === 'THEME' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-slide-in-bottom">
                <CyberPanel title="COLOR SCHEME" className="space-y-6">
                    <div>
                        <label className="text-xs text-gray-400 font-bold block mb-2">PRIMARY ACCENT COLOR</label>
                        <div className="flex gap-4 items-center">
                            <input 
                                type="color" 
                                value={config.themeColor || '#06b6d4'}
                                onChange={(e) => updateConfig('themeColor', e.target.value)}
                                className="w-16 h-16 rounded cursor-pointer border-0 bg-transparent"
                            />
                            <div className="flex flex-col">
                                <span className="font-mono text-white text-lg">{config.themeColor || '#06b6d4'}</span>
                                <span className="text-[10px] text-gray-500">Affects buttons, borders, and glows.</span>
                            </div>
                        </div>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                        {['#06b6d4', '#8b5cf6', '#ef4444', '#f59e0b', '#10b981', '#ec4899', '#ffffff'].map(c => (
                            <button 
                                key={c} 
                                onClick={() => updateConfig('themeColor', c)}
                                className="h-8 rounded border border-white/10 hover:scale-110 transition-transform"
                                style={{ backgroundColor: c }}
                            />
                        ))}
                    </div>
                </CyberPanel>

                <CyberPanel title="TYPOGRAPHY (HOME SCREEN)" className="space-y-6">
                     {/* Title Size */}
                    <div>
                        <div className="flex justify-between items-center mb-1">
                             <label className="text-xs text-gray-400 font-bold">TITLE FONT SIZE</label>
                             <span className="text-[10px] text-white font-mono bg-black/50 px-2 rounded">{config.titleFontSize || 6} rem</span>
                        </div>
                        <input 
                            type="range" min="2" max="10" step="0.5"
                            value={config.titleFontSize || 6}
                            onChange={(e) => updateConfig('titleFontSize', parseFloat(e.target.value))}
                            className="w-full accent-white h-1 bg-white/20 rounded cursor-pointer"
                        />
                    </div>

                    {/* Subtitle Size */}
                    <div>
                        <div className="flex justify-between items-center mb-1">
                             <label className="text-xs text-gray-400 font-bold">DESCRIPTION FONT SIZE</label>
                             <span className="text-[10px] text-white font-mono bg-black/50 px-2 rounded">{config.descFontSize || 1.125} rem</span>
                        </div>
                        <input 
                            type="range" min="0.5" max="3" step="0.125"
                            value={config.descFontSize || 1.125}
                            onChange={(e) => updateConfig('descFontSize', parseFloat(e.target.value))}
                            className="w-full accent-white h-1 bg-white/20 rounded cursor-pointer"
                        />
                    </div>
                    
                    <div className="p-4 bg-white/5 border border-white/10 rounded text-center">
                        <h1 className="font-cyber text-transparent bg-clip-text bg-gradient-to-b from-white to-gray-400" style={{ fontSize: `${(config.titleFontSize || 6)/2}rem` }}>
                            PREVIEW
                        </h1>
                        <p className="text-gray-400 font-mono" style={{ fontSize: `${(config.descFontSize || 1.125)}rem` }}>
                            Description text preview.
                        </p>
                    </div>
                </CyberPanel>

                <div className="col-span-1 md:col-span-2">
                    <HoloButton onClick={handleSave} className="w-full">APPLY & SAVE THEME</HoloButton>
                </div>
            </div>
        )}

        {/* === OVERLAY TAB === */}
        {activeTab === 'OVERLAY' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-slide-in-bottom">
                 <CyberPanel title="HUD OVERLAY SETTINGS" className="space-y-6">
                    <div className="flex items-center justify-between pb-4 border-b border-white/10">
                        <label className="text-xs text-cyan-400 font-bold">ENABLE OVERLAY</label>
                        <button onClick={() => updateOverlay('enabled', !config.overlay.enabled)} 
                            className={`px-3 py-1 text-xs font-bold rounded border ${config.overlay.enabled ? 'bg-green-500/20 border-green-500 text-green-400' : 'bg-red-500/20 border-red-500 text-red-400'}`}>
                            {config.overlay.enabled ? 'ON' : 'OFF'}
                        </button>
                    </div>

                    {/* Colors */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="text-[10px] text-gray-400 font-bold block mb-1">PRIMARY HUD COLOR</label>
                            <input type="color" value={config.overlay.primaryColor || '#06b6d4'} onChange={(e) => updateOverlay('primaryColor', e.target.value)} className="w-full h-8 bg-transparent cursor-pointer" />
                        </div>
                        <div>
                             <label className="text-[10px] text-gray-400 font-bold block mb-1">TEXT COLOR</label>
                            <input type="color" value={config.overlay.textColor || '#ffffff'} onChange={(e) => updateOverlay('textColor', e.target.value)} className="w-full h-8 bg-transparent cursor-pointer" />
                        </div>
                    </div>
                     <div>
                         <label className="text-[10px] text-gray-400 font-bold block mb-1">SECONDARY ACCENT</label>
                        <input type="color" value={config.overlay.secondaryColor || '#94a3b8'} onChange={(e) => updateOverlay('secondaryColor', e.target.value)} className="w-full h-8 bg-transparent cursor-pointer" />
                    </div>

                    {/* Gradient Opacity */}
                     <div>
                        <div className="flex justify-between items-center mb-1">
                            <label className="text-xs text-gray-400 font-bold">BOTTOM FADE OPACITY</label>
                            <span className="text-[10px] text-white font-mono bg-black/50 px-2 rounded">{config.overlay.gradientOpacity}</span>
                        </div>
                        <input 
                            type="range" min="0" max="1" step="0.1"
                            value={config.overlay.gradientOpacity}
                            onChange={(e) => updateOverlay('gradientOpacity', parseFloat(e.target.value))}
                            className="w-full accent-white h-1 bg-white/20 rounded cursor-pointer"
                        />
                    </div>
                 </CyberPanel>

                 <CyberPanel title="VISIBILITY TOGGLES" className="space-y-4">
                      {[
                          { key: 'showFrameCorners', label: 'SHOW FRAME CORNERS' },
                          { key: 'showName', label: 'SHOW NAME' },
                          { key: 'showHeadline', label: 'SHOW HEADLINE (PROFESSION)' },
                          { key: 'showTechStats', label: 'SHOW TECH STATS (RIGHT)' },
                          { key: 'showWatermark', label: 'SHOW WATERMARK' },
                      ].map(item => (
                          <div key={item.key} className="flex items-center justify-between">
                              <label className="text-xs text-gray-300 font-bold">{item.label}</label>
                              {/* @ts-ignore */}
                              <button onClick={() => updateOverlay(item.key, !config.overlay[item.key])} 
                                className={`w-10 h-5 rounded-full relative transition-colors ${config.overlay[item.key as keyof OverlayConfig] ? 'bg-cyan-500' : 'bg-gray-700'}`}>
                                  <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${config.overlay[item.key as keyof OverlayConfig] ? 'left-6' : 'left-1'}`}></div>
                              </button>
                          </div>
                      ))}
                      
                      <div className="pt-4 border-t border-white/10">
                          <label className="text-[10px] text-gray-400 font-bold block mb-1">WATERMARK TEXT</label>
                          <input 
                            type="text" 
                            value={config.overlay.watermarkText || ''}
                            onChange={(e) => updateOverlay('watermarkText', e.target.value)}
                            className="w-full bg-black border border-white/20 rounded p-2 text-white text-xs font-mono"
                          />
                      </div>
                 </CyberPanel>

                 <div className="col-span-1 md:col-span-2">
                    <HoloButton onClick={handleSave} className="w-full">SAVE OVERLAY SETTINGS</HoloButton>
                </div>
            </div>
        )}

        {/* === EXPERIENCES TAB === */}
        {activeTab === 'EXPERIENCES' && (
            <div className="grid grid-cols-12 gap-6 h-[80vh]">
                
                {/* LIST */}
                <div className="col-span-3 bg-black/40 border border-cyan-500/20 rounded-2xl overflow-hidden flex flex-col">
                    <div className="p-4 border-b border-cyan-500/20 flex justify-between items-center bg-cyan-900/10">
                        <span className="text-xs font-bold text-gray-400">EXPERIENCES</span>
                        <button onClick={addExperience} className="text-cyan-400 font-bold text-lg hover:scale-110 transition-transform">+</button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-2 space-y-2">
                        {config.experiences.sort((a,b) => a.order - b.order).map(e => (
                            <div 
                                key={e.id} 
                                onClick={() => setEditingExpId(e.id)}
                                className={`p-3 rounded-lg cursor-pointer border transition-all relative group ${editingExpId === e.id ? 'bg-cyan-900/30 border-cyan-500' : 'bg-black/30 border-transparent hover:bg-white/5'}`}
                            >
                                <div className="flex justify-between items-center">
                                    <span className="font-bold text-sm text-white truncate">{e.title}</span>
                                    <div className={`w-2 h-2 rounded-full ${e.active ? 'bg-green-500' : 'bg-red-500'}`}></div>
                                </div>
                                <div className="text-[10px] text-gray-500 mt-1 truncate">{e.id}</div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* EDITOR */}
                <div className="col-span-9 bg-black/40 border border-cyan-500/20 rounded-2xl overflow-hidden flex flex-col">
                    {editingExp ? (
                        <div className="flex-1 overflow-y-auto p-6 space-y-8">
                            {/* ... (Same Editor Content) ... */}
                            <div className="grid grid-cols-12 gap-4">
                                <div className="col-span-8 space-y-2">
                                    <label className="text-[10px] text-cyan-400 font-bold tracking-widest">EXPERIENCE NAME</label>
                                    <input value={editingExp.title} onChange={(e) => updateExpField(editingExp.id, 'title', e.target.value)} className="w-full bg-black border border-white/20 rounded p-2 text-white font-bold" />
                                    
                                    <label className="text-[10px] text-gray-400 font-bold tracking-widest block mt-2">DESCRIPTION</label>
                                    <input value={editingExp.description} onChange={(e) => updateExpField(editingExp.id, 'description', e.target.value)} className="w-full bg-black border border-white/20 rounded p-2 text-white text-xs" />
                                </div>
                                <div className="col-span-4 space-y-2 flex flex-col">
                                     <label className="text-[10px] text-gray-400 font-bold tracking-widest">STATUS & TYPE</label>
                                     <button onClick={() => updateExpField(editingExp.id, 'active', !editingExp.active)} className={`w-full px-3 py-2 text-xs font-bold rounded border ${editingExp.active ? 'bg-green-500/20 text-green-400 border-green-500' : 'bg-red-500/20 text-red-400 border-red-500'}`}>
                                        {editingExp.active ? 'ACTIVE' : 'INACTIVE'}
                                     </button>
                                     <select value={editingExp.visibility} onChange={(e) => updateExpField(editingExp.id, 'visibility', e.target.value)} className="w-full bg-black text-white text-xs p-2 border border-white/10 rounded">
                                         <option value="BOTH">TYPE: BOTH</option>
                                         <option value="EVENT_ONLY">TYPE: EVENT</option>
                                         <option value="PUBLIC_ONLY">TYPE: PUBLIC</option>
                                     </select>
                                     <button onClick={() => deleteExperience(editingExp.id)} className="mt-auto w-full bg-red-900/30 border border-red-500/50 text-red-400 hover:bg-red-600 hover:text-white px-3 py-2 rounded text-[10px] font-bold">
                                        DELETE EXPERIENCE
                                     </button>
                                </div>
                            </div>
                            
                            {/* ... (Rest of Editor: AI, TTS, Prompts) ... */}
                             <div className="border-t border-cyan-500/20 pt-4">
                                <h3 className="text-cyan-400 text-xs font-bold tracking-widest mb-2">AI ANALYSIS CONFIG (SYSTEM PROMPT)</h3>
                                <textarea 
                                    value={editingExp.analysis.systemPrompt}
                                    onChange={(e) => updateNestedExp(editingExp.id, 'analysis', 'systemPrompt', e.target.value)}
                                    className="w-full h-24 bg-black border border-white/20 rounded p-2 text-white text-xs font-mono"
                                />
                            </div>

                            <div className="border-t border-cyan-500/20 pt-4">
                                <h3 className="text-cyan-400 text-xs font-bold tracking-widest mb-2">CUSTOM TTS MESSAGES (OVERRIDE DEFAULTS)</h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-[10px] text-gray-500 font-bold block mb-1">SEARCHING PHASE</label>
                                        <input 
                                            value={editingExp.tts?.searching || ''} 
                                            onChange={(e) => updateNestedExp(editingExp.id, 'tts', 'searching', e.target.value)} 
                                            className="w-full bg-black border border-white/20 rounded p-2 text-white text-xs" 
                                            placeholder="e.g. Menganalisis wajah anda..."
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] text-gray-500 font-bold block mb-1">MATCH FOUND PREFIX</label>
                                        <input 
                                            value={editingExp.tts?.result || ''} 
                                            onChange={(e) => updateNestedExp(editingExp.id, 'tts', 'result', e.target.value)} 
                                            className="w-full bg-black border border-white/20 rounded p-2 text-white text-xs" 
                                            placeholder="e.g. Cocok dengan..."
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] text-gray-500 font-bold block mb-1">GENERATING PREFIX</label>
                                        <input 
                                            value={editingExp.tts?.generating || ''} 
                                            onChange={(e) => updateNestedExp(editingExp.id, 'tts', 'generating', e.target.value)} 
                                            className="w-full bg-black border border-white/20 rounded p-2 text-white text-xs" 
                                            placeholder="e.g. Sedang melukis..."
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] text-gray-500 font-bold block mb-1">FINISHED PREFIX</label>
                                        <input 
                                            value={editingExp.tts?.finished || ''} 
                                            onChange={(e) => updateNestedExp(editingExp.id, 'tts', 'finished', e.target.value)} 
                                            className="w-full bg-black border border-white/20 rounded p-2 text-white text-xs" 
                                            placeholder="e.g. Inilah hasil..."
                                        />
                                    </div>
                                </div>
                            </div>
                            
                             <div className="border-t border-cyan-500/20 pt-4 bg-cyan-900/5 -mx-6 px-6 pb-6">
                                <div className="flex justify-between items-center mb-4 pt-4">
                                    <h3 className="text-cyan-400 text-sm font-bold tracking-widest">PROMPT / RESULT MANAGER</h3>
                                    <button onClick={() => addResult(editingExp.id)} className="text-xs bg-cyan-500/20 hover:bg-cyan-500/40 text-cyan-200 px-3 py-1 rounded border border-cyan-500/30">+ ADD PROMPT</button>
                                </div>
                                <div className="space-y-3">
                                    {(editingExp.results || []).map(res => (
                                        <div key={res.id} className="bg-black/60 border border-cyan-500/30 rounded-lg overflow-hidden">
                                             <div 
                                              className="p-3 flex justify-between items-center cursor-pointer hover:bg-white/5 border-b border-cyan-500/20"
                                              onClick={() => setEditingResultId(editingResultId === res.id ? null : res.id)}
                                            >
                                                <div className="flex gap-3 items-center">
                                                    <div className={`w-2 h-2 rounded-full ${res.active ? 'bg-green-500' : 'bg-red-500'}`}></div>
                                                    <span className="font-bold text-white text-sm">{res.label}</span>
                                                </div>
                                                <div className="text-xs text-gray-500">{editingResultId === res.id ? 'CLOSE ▲' : 'EDIT ▼'}</div>
                                            </div>
                                            {editingResultId === res.id && (
                                                <div className="p-4 grid grid-cols-1 md:grid-cols-12 gap-6 bg-black/20">
                                                    <div className="col-span-8 space-y-3">
                                                        <div><label className="text-[10px] text-gray-500">PROMPT NAME</label><input value={res.label} onChange={(e) => updateResult(editingExp.id, res.id, 'label', e.target.value)} className="w-full bg-black border border-white/20 rounded p-1 text-sm text-white font-bold" /></div>
                                                        <div><label className="text-[10px] text-gray-500">PROMPT</label><textarea value={res.imagePrompt} onChange={(e) => updateResult(editingExp.id, res.id, 'imagePrompt', e.target.value)} className="w-full h-24 bg-black border border-white/20 rounded p-2 text-white text-xs font-mono" /></div>
                                                    </div>
                                                    <div className="col-span-4 flex flex-col gap-3">
                                                         <div>
                                                             <label className="text-[10px] text-gray-500 mb-1 block">REFERENCE IMAGE (Style/Pose)</label>
                                                             <div className="relative overflow-hidden w-full">
                                                                 <button className="w-full bg-cyan-900/30 text-cyan-400 text-[10px] py-2 border border-cyan-500/30 rounded hover:bg-cyan-800/40">
                                                                     {res.referenceImage ? 'CHANGE IMAGE' : 'UPLOAD REFERENCE'}
                                                                 </button>
                                                                 <input type="file" accept="image/*" onChange={(e) => handleRefImageUpload(e, editingExp.id, res.id)} className="absolute inset-0 opacity-0 cursor-pointer" />
                                                             </div>
                                                             {res.referenceImage && (
                                                                 <div className="mt-2 h-20 w-full bg-black rounded border border-white/10 relative group">
                                                                     <img src={res.referenceImage} className="w-full h-full object-contain" />
                                                                     <button onClick={() => updateResult(editingExp.id, res.id, 'referenceImage', '')} className="absolute top-1 right-1 bg-red-500 text-white w-4 h-4 rounded-full text-[10px] flex items-center justify-center opacity-0 group-hover:opacity-100">×</button>
                                                                 </div>
                                                             )}
                                                         </div>
                                                         <div className="flex gap-2 mt-auto">
                                                            <button onClick={() => updateResult(editingExp.id, res.id, 'active', !res.active)} className={`flex-1 py-1 rounded text-[10px] font-bold border ${res.active ? 'border-green-500 text-green-400' : 'border-red-500 text-red-400'}`}>{res.active ? 'ACTIVE' : 'OFF'}</button>
                                                            <button onClick={() => deleteResult(editingExp.id, res.id)} className="flex-1 bg-red-900/30 text-red-400 hover:bg-red-600 hover:text-white rounded text-[10px] font-bold border border-red-500/30">DELETE</button>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                             </div>

                        </div>
                    ) : (
                        <div className="flex-1 flex items-center justify-center text-gray-500 text-xs">SELECT AN EXPERIENCE TO EDIT</div>
                    )}
                </div>
            </div>
        )}

      </div>
    </div>
  );
};
