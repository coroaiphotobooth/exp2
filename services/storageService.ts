import QRCode from 'qrcode';
import { FinalResult, GoogleDriveResponse, AppConfig, TTSMessages, Experience, GalleryItem, AppTiming, OverlayConfig, ElevenLabsSettings } from '../types';

// CHANGING KEY FORCES A FACTORY RESET ON ALL DEVICES
// Updated to v9 for Theme Config
const STORAGE_KEY = 'neon_id_config_v9_theme';

// --- DEFAULTS ---

export const DEFAULT_PROMPT_INSTRUCTION = `KAMU ADALAH AI ANALYST UNTUK PHOTOBOOTH AI.
TEMA: "ANALISA WAJAH DAN KEPRIBADIAN USER SECARA KREATIF".`;

export const DEFAULT_TTS_INSTRUCTION = `GAYA BICARA & TEKS OUTPUT:
Gunakan Bahasa Indonesia yang santai, akrab, dan sedikit humoris.`;

export const DEFAULT_IMAGE_INSTRUCTION = `TASK: Generate a photorealistic image based on this person's analysis.`;

export const DEFAULT_START_TITLE = "IMAGINE AI EXPERIENCE";

export const DEFAULT_TTS_MESSAGES: TTSMessages = {
  searching: "Menganalisis aura wajah anda...",
  foundPrefix: "Hasil analisis menunjukkan kecocokan dengan",
  generating: "Sedang memvisualisasikan anda sebagai",
  resultIntro: "Inilah hasil transformasi anda sebagai",
  closing: "Silakan scan QR code untuk menyimpan hasil foto ini."
};

export const DEFAULT_TIMING: AppTiming = {
  typewriterDelay: 50,  // 50ms per character
  matchingMin: 6000,    // 6 seconds min for "Searching"
  generatingMin: 5000,  // 5 seconds min for "Generating" spinner
  revealMin: 8000       // 8 seconds min for "Result" reveal
};

export const DEFAULT_BACKGROUND_URL = "https://lh3.googleusercontent.com/pw/AP1GczPehmtvnU2JsBugCFOC43m8HGhHABCbevbsBgBBJ0Z6KQ9Q278FgJnzycN-xIkTAPOW63-MukGDxAo5boVtc-hg43tr3_Xyg5tJ35Z-6XGQIRmdD89ZuoZRLt-utQ8UPc1ajLDp8JKknzjlutAH6TNlXw=w1850-h1033-s-no-gm?authuser=0";

export const DEFAULT_OVERLAY_CONFIG: OverlayConfig = {
  enabled: true,
  primaryColor: '#06b6d4', // Cyan
  textColor: '#ffffff',    // White
  secondaryColor: '#94a3b8', // Slate 400
  gradientOpacity: 0.8,
  showFrameCorners: true,
  showName: true,
  showHeadline: true,
  showTechStats: true,
  showWatermark: true,
  watermarkText: "IMAGINE AI"
};

export const DEFAULT_ELEVENLABS_SETTINGS: ElevenLabsSettings = {
  speed: 1.0,
  stability: 0.5,
  similarityBoost: 0.75,
  style: 0.2,
  speakerBoost: true,
  optimizeLatency: 2
};

export const DEFAULT_CONFIG: AppConfig = {
  // NEW SCRIPT URL - AI EXPERIENCE SHEET
  scriptUrl: "https://script.google.com/macros/s/AKfycbwTq6uahevGe-ckdpYOOuCHCcaMB9xXqzMknSSorg2JiPgWCF6GjpQR2fJVSHItGcYDcQ/exec", 
  origFolderId: "",
  aiFolderId: "",
  
  customPrompt: DEFAULT_PROMPT_INSTRUCTION,
  imagePromptInstruction: DEFAULT_IMAGE_INSTRUCTION,
  ttsInstruction: DEFAULT_TTS_INSTRUCTION,
  ttsMessages: DEFAULT_TTS_MESSAGES,
  ttsMode: 'API', 
  ttsSpeed: 1.1, // Default speed
  aspectRatio: '3:4', 
  startScreenTitle: DEFAULT_START_TITLE,
  isAppLocked: false,
  
  // ElevenLabs Defaults
  elevenLabsApiKey: "",
  elevenLabsVoiceId: "21m00Tcm4TlvDq8ikWAM", // Default 'Rachel' or empty
  elevenLabsSettings: DEFAULT_ELEVENLABS_SETTINGS,

  // New Defaults
  appMode: 'EVENT',
  publicAccess: { enabled: true },
  eventBranding: { title: 'IMAGINE AI EXPERIENCE' },
  defaultExperienceId: '',
  experiences: [],
  
  // Timing
  timing: DEFAULT_TIMING,

  // Background
  background: {
      type: 'IMAGE',
      url: DEFAULT_BACKGROUND_URL
  },

  // Overlay
  overlay: DEFAULT_OVERLAY_CONFIG,

  // THEME DEFAULT (CYAN)
  themeColor: '#06b6d4',
  titleFontSize: 6, // rem (roughly 96px for lg screens)
  descFontSize: 1.125 // rem
};

// --- INDEXED DB HELPER ---
const DB_NAME = 'NeonAudioCache';
const DB_VERSION = 1;
const STORE_NAME = 'tts_cache';

const openDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

export const getCachedAudio = async (key: string, textHash: string): Promise<any | null> => {
  try {
    const db = await openDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const result = req.result;
        // Verify hash match to ensure text content hasn't changed for this key
        if (result && result.hash === textHash) resolve(result.data);
        else resolve(null);
      };
      req.onerror = () => resolve(null);
    });
  } catch (e) {
    console.error("IDB Get Error", e);
    return null;
  }
};

export const saveCachedAudio = async (key: string, textHash: string, data: any): Promise<void> => {
  try {
    const db = await openDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    // Store generic data object (supports {audio: string, format: string})
    store.put({ key, hash: textHash, data: data });
  } catch (e) {
    console.error("IDB Save Error", e);
  }
};

// --- LOCAL STORAGE HELPERS ---

export const getLocalConfig = (): AppConfig => {
  try {
    const config = localStorage.getItem(STORAGE_KEY);
    if (config) {
      const parsed = JSON.parse(config);
      const merged: AppConfig = { ...DEFAULT_CONFIG, ...parsed };
      
      // Ensure specific fields are robust
      if (!merged.ttsMessages) merged.ttsMessages = DEFAULT_TTS_MESSAGES;
      if (!merged.publicAccess) merged.publicAccess = { enabled: true };
      if (!merged.appMode) merged.appMode = 'EVENT';
      if (!merged.experiences) merged.experiences = [];
      if (!merged.eventBranding) merged.eventBranding = { title: DEFAULT_START_TITLE };
      // Ensure Voice Defaults if migration
      if (!merged.elevenLabsVoiceId) merged.elevenLabsVoiceId = "";
      if (!merged.ttsSpeed) merged.ttsSpeed = 1.1;
      
      // Ensure ElevenLabs Settings
      if (!merged.elevenLabsSettings) merged.elevenLabsSettings = DEFAULT_ELEVENLABS_SETTINGS;

      // Ensure Timing Defaults
      if (!merged.timing) merged.timing = DEFAULT_TIMING;
      
      // Ensure Background Defaults
      if (!merged.background) merged.background = DEFAULT_CONFIG.background;

      // Ensure Theme Defaults
      if (!merged.themeColor) merged.themeColor = DEFAULT_CONFIG.themeColor;
      if (!merged.titleFontSize) merged.titleFontSize = DEFAULT_CONFIG.titleFontSize;
      if (!merged.descFontSize) merged.descFontSize = DEFAULT_CONFIG.descFontSize;

      // Ensure Overlay Defaults
      if (!merged.overlay) merged.overlay = DEFAULT_OVERLAY_CONFIG;

      return merged;
    }
  } catch (e) { console.error("Config read error", e); }
  return DEFAULT_CONFIG;
};

export const getConfig = getLocalConfig;

export const saveLocalConfig = (config: AppConfig): void => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(config)); } 
  catch (e) { console.error("Config save error", e); }
};

// --- CLOUD STORAGE HELPERS ---

export const fetchCloudConfig = async (scriptUrl: string): Promise<Partial<AppConfig> | null> => {
  if (!scriptUrl || !scriptUrl.includes("/exec")) return null;

  try {
    const response = await fetch(scriptUrl, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action: "GET_CONFIG" })
    });

    const data = await response.json();
    if (data && data.ok && data.config) {
       if (data.config.isAppLocked === "false") data.config.isAppLocked = false;
       if (data.config.isAppLocked === "true") data.config.isAppLocked = true;
       return data.config;
    }
  } catch (e) {
    console.warn("Failed to fetch cloud config:", e);
  }
  return null;
};

export const saveCloudConfig = async (config: AppConfig): Promise<boolean> => {
  const scriptUrl = config.scriptUrl;
  if (!scriptUrl || !scriptUrl.includes("/exec")) return false;

  try {
    const response = await fetch(scriptUrl, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({
        action: "SAVE_CONFIG",
        config: config
      })
    });
    
    const res = await response.json();
    return res.ok;
  } catch (e) {
    console.error("Cloud Save Failed:", e);
    return false;
  }
};

export const fetchGalleryData = async (scriptUrl: string): Promise<GalleryItem[]> => {
  if (!scriptUrl || !scriptUrl.includes("/exec")) return [];
  try {
    const response = await fetch(scriptUrl, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action: "GET_GALLERY" })
    });
    const data = await response.json();
    if (data.ok && Array.isArray(data.items)) {
        return data.items;
    }
    return [];
  } catch (e) {
      console.error("Gallery Fetch Failed", e);
      return [];
  }
}

export const deleteGalleryItem = async (scriptUrl: string, id: string): Promise<boolean> => {
  if (!scriptUrl || !scriptUrl.includes("/exec")) return false;
  try {
    const response = await fetch(scriptUrl, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action: "DELETE_IMAGE", id: id })
    });
    const data = await response.json();
    return data.ok;
  } catch (e) {
    console.error("Delete Failed", e);
    return false;
  }
}

export const clearGallery = async (scriptUrl: string): Promise<boolean> => {
  if (!scriptUrl || !scriptUrl.includes("/exec")) return false;
  try {
    const response = await fetch(scriptUrl, {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ action: "CLEAR_GALLERY" })
    });
    const data = await response.json();
    return data.ok;
  } catch (e) {
    console.error("Clear Gallery Failed", e);
    return false;
  }
}

// --- UTILS ---

// Heavy compression for Reference Images stored in Config to avoid size limits
export const compressReferenceImage = (base64Str: string, maxWidth = 600, quality = 0.6): Promise<string> => {
    return compressImage(base64Str, maxWidth, quality);
}

const compressImage = (base64Str: string, maxWidth = 1200, quality = 0.7): Promise<string> => {
  return new Promise((resolve) => {
    if (!base64Str) { resolve(""); return; }
    const img = new Image();
    img.src = base64Str.startsWith('data:') ? base64Str : `data:image/jpeg;base64,${base64Str}`;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;
      if (width > maxWidth) { height = Math.round((height * maxWidth) / width); width = maxWidth; }
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);
        // Return only the data part if comma exists
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl); 
      } else resolve(base64Str);
    };
    img.onerror = () => resolve(base64Str);
  });
};

const fetchWithRetry = async (url: string, options: RequestInit, retries = 2): Promise<Response> => {
    try { return await fetch(url, options); } 
    catch (err) {
        if (retries > 0) { await new Promise(r => setTimeout(r, 2500)); return fetchWithRetry(url, options, retries - 1); }
        throw err;
    }
};

export const uploadDataToDrive = async (data: FinalResult): Promise<GoogleDriveResponse> => {
  const config = getLocalConfig();
  const scriptUrl = config.scriptUrl ? config.scriptUrl.trim() : "";
  if (!scriptUrl.includes("script.google.com")) return { success: false, error: "Invalid Configuration" };

  try {
    const [compressedOrig, compressedAI] = await Promise.all([
      compressImage(data.originalImage, 1200, 0.7),
      compressImage(data.aiImage, 1200, 0.7)
    ]);
    const cleanBase64 = (str: string) => str.includes(',') ? str.split(',')[1] : str;

    const initPayload = {
      action: "INIT_SESSION",
      timestamp: data.timestamp,
      name: (data.analysis.name || "Anonymous").replace(/[^\w\s]/gi, ''),
      location: data.analysis.location || "-",
      profession: data.analysis.profession || "-",
      visualCharacter: data.analysis.visualCharacter || "-",
      reason: data.analysis.reason || "-",
      analysisData: data.analysis // Send full analysis to save to sheet for Gallery reconstruction
    };

    const initRes = await fetchWithRetry(scriptUrl, {
      method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(initPayload)
    });

    if (!initRes.ok) throw new Error("Init Session Failed");
    const initJson = await initRes.json();
    if (!initJson.ok || !initJson.id) throw new Error(initJson.error || "Failed to get Session ID");

    const sessionId = initJson.id;
    
    // Parallel Uploads
    const aiPayload = { action: "UPLOAD_IMAGE", id: sessionId, type: "AI", folderId: config.aiFolderId, image: cleanBase64(compressedAI) };
    const origPayload = { action: "UPLOAD_IMAGE", id: sessionId, type: "ORIGINAL", folderId: config.origFolderId, image: cleanBase64(compressedOrig) };

    const aiPromise = fetchWithRetry(scriptUrl, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(aiPayload) });
    fetch(scriptUrl, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(origPayload) }).catch(console.warn);

    const aiRes = await aiPromise;
    const aiJson = await aiRes.json();
    if (!aiJson.ok) throw new Error("AI Image Upload Failed: " + aiJson.error);

    return { success: true, aiUrl: aiJson.url };

  } catch (error: any) {
    console.error("Upload Sequence Failed:", error);
    return { success: false, error: error.message || "Network Error" };
  }
};

export const generateQRCode = async (text: string): Promise<string> => {
  try {
    if (!text || text === "") return "";
    const target = text.startsWith('http') ? text : `https://${text}`;
    return await QRCode.toDataURL(target, { color: { dark: '#22d3ee', light: '#000000' }, width: 400, margin: 2, errorCorrectionLevel: 'Q' });
  } catch (err) { return ''; }
};