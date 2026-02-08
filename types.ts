
export enum AppState {
  WELCOME = 'WELCOME',
  GALLERY = 'GALLERY', // New State
  OFFLINE = 'OFFLINE',
  EXPERIENCE_SELECTION = 'EXPERIENCE_SELECTION',
  NAME_INPUT = 'NAME_INPUT',
  CAPTURE = 'CAPTURE',
  ANALYSIS = 'ANALYSIS', 
  MATCHING = 'MATCHING', 
  REVEAL = 'REVEAL',     
  GENERATING = 'GENERATING', 
  FINAL = 'FINAL',
  ERROR = 'ERROR'
}

export interface AnalysisResult {
  name: string; 
  
  // Legacy Fields (Kept for Sheet Compatibility)
  faceAnalysis: string; 
  profession: string; 
  location: string; 
  visualCharacter: string; 
  reason: string;
  prompt: string;

  // New Explicit Experience Fields
  narrationText?: string;       // The script spoken by TTS and shown in Analysis
  headlineText?: string;        // Main Reveal Title (e.g. "TUKANG BAKSO")
  subheadlineText?: string;     // Secondary Reveal Text (e.g. "Aura Ramah")
  
  // Metadata
  rawObservations?: string[];
  imagePromptFinal?: string;
  
  // New Result-Based Flow Fields
  pickedResultId?: string;
  pickedResultLabel?: string;
  pickedResultRefImage?: string; // New: Pass reference image to generation
}

export interface GalleryItem {
  id: string;
  timestamp: string;
  name: string;
  profession: string;
  originalUrl: string;
  aiUrl: string;
  analysis: AnalysisResult;
}

export interface FinalResult {
  originalImage: string; 
  aiImage: string; 
  analysis: AnalysisResult;
  qrCodeUrl: string;
  timestamp: string;
  folderConfig?: {
    origFolderId?: string;
    aiFolderId?: string;
  }
}

export interface GoogleDriveResponse {
  success: boolean;
  folderUrl?: string;
  originalUrl?: string;
  aiUrl?: string;
  error?: string;
}

export interface TTSMessages {
  searching: string;
  foundPrefix: string;
  generating: string;
  resultIntro: string;
  closing: string;
}

export type AppMode = 'EVENT' | 'PUBLIC';

// --- NEW RESULT MODEL ---
export interface Result {
  id: string;          // Unique ID
  label: string;       // Prompt Name (e.g. "Cyberpunk Warrior")
  active: boolean;
  imagePrompt: string; // The text prompt
  referenceImage?: string; // Base64 of the reference/style image
  
  revealText?: string; // Text shown on "Match Found"
  ttsText?: string;    // Custom narration for this specific result
}

export interface Experience {
  id: string;
  title: string;
  description: string;
  icon: string;
  active: boolean;
  visibility: 'EVENT_ONLY' | 'PUBLIC_ONLY' | 'BOTH';
  order: number;
  
  // Custom TTS Flow for this Experience
  tts?: {
    searching?: string;   // "Mencarikan jodoh untuk anda..."
    result?: string;      // "Jodoh anda adalah..." (Before Prompt Name)
    generating?: string;  // "Sedang melukis..." (Before Prompt Name)
    finished?: string;    // "Inilah hasil..." (Before Prompt Name when done)
  };
  
  analysis: {
    systemPrompt: string; 
  };
  
  // Result Manager
  results: Result[];

  // Templates (Fallbacks)
  reveal: {
    narrationTemplate: string;
    headlineTemplate: string;
    subheadlineTemplate: string;
  };

  image: {
    promptTemplate: string;
  };
}

// --- NEW TIMING CONFIG ---
export interface AppTiming {
  typewriterDelay: number; // ms per char (Analysis Page)
  matchingMin: number;     // ms (Matching Page duration)
  generatingMin: number;   // ms (Loading phase duration)
  revealMin: number;       // ms (Result/Reveal phase duration)
}

// --- BACKGROUND CONFIG ---
export interface BackgroundConfig {
  type: 'IMAGE' | 'VIDEO';
  url: string; // URL or Base64
}

// --- OVERLAY CONFIG (NEW) ---
export interface OverlayConfig {
  enabled: boolean;
  primaryColor: string;    // Main HUD Color (Cyan default)
  textColor: string;       // Text Color (White default)
  secondaryColor: string;  // Accent/Shadow (Darker Cyan)
  
  gradientOpacity: number; // 0.0 to 1.0 (How dark the bottom fade is)
  
  showFrameCorners: boolean; // The brackets
  showName: boolean;
  showHeadline: boolean;     // Profession
  showTechStats: boolean;    // Right side logs
  showWatermark: boolean;    // "IMAGINE AI"
  
  watermarkText: string;     // Custom text for watermark
}

// --- ELEVENLABS SETTINGS (NEW) ---
export interface ElevenLabsSettings {
  speed: number;              // 0.70 - 1.20
  stability: number;          // 0.00 - 1.00
  similarityBoost: number;    // 0.00 - 1.00
  style: number;              // 0.00 - 1.00
  speakerBoost: boolean;      // Toggle
  optimizeLatency: number;    // 0-4
}

export interface AppConfig {
  scriptUrl: string;
  origFolderId?: string;
  aiFolderId?: string;
  
  // Legacy fields
  customPrompt?: string; 
  imagePromptInstruction?: string; 
  ttsInstruction?: string; 
  
  ttsMessages: TTSMessages; 
  ttsMode: 'API' | 'BROWSER'; 
  ttsSpeed?: number; // Default playback rate
  // UPDATED ASPECT RATIOS
  aspectRatio?: '1:1' | '3:4' | '4:3' | '9:16' | '16:9' | '2:3' | '3:2'; 
  startScreenTitle?: string; 
  isAppLocked: boolean;

  // ElevenLabs Configuration
  elevenLabsApiKey?: string;
  elevenLabsVoiceId?: string;
  elevenLabsSettings: ElevenLabsSettings; // NEW

  // New Fields
  appMode: AppMode;
  publicAccess: {
    enabled: boolean;
    expiresAt?: string;
  };
  eventBranding: {
    title: string;
    clientBrand?: string;
  };
  defaultExperienceId?: string;
  experiences: Experience[];

  // TIMING CALIBRATION
  timing: AppTiming;

  // BACKGROUND
  background: BackgroundConfig;

  // OVERLAY (NEW)
  overlay: OverlayConfig;

  // THEMING
  themeColor?: string; // Hex Code
  titleFontSize?: number; // rem multiplier or pixels
  descFontSize?: number; // rem multiplier or pixels
}
