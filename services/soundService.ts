
import { generateSpeech } from './geminiService';
import { getCachedAudio, saveCachedAudio, getConfig } from './storageService';

// Web Audio API Context
let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let currentSource: AudioBufferSourceNode | null = null;

// Initialize Audio Context (Must be called after user interaction)
export const initAudio = () => {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.8; 
    masterGain.connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  unlockTTS();
};

const unlockTTS = () => {
  if (!window.speechSynthesis) return;
  const utterance = new SpeechSynthesisUtterance(" ");
  utterance.volume = 0; 
  window.speechSynthesis.speak(utterance);
};

// --- SYNTHESIZERS ---
const createOscillator = (type: OscillatorType, freq: number, duration: number, startTime: number = 0) => {
  if (!audioCtx || !masterGain) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime + startTime);
  gain.gain.setValueAtTime(0.1, audioCtx.currentTime + startTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + startTime + duration);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(audioCtx.currentTime + startTime);
  osc.stop(audioCtx.currentTime + startTime + duration);
};

export const playHover = () => { if (audioCtx) createOscillator('sine', 2000, 0.05); };
export const playClick = () => { if (audioCtx) createOscillator('square', 800, 0.1); };

export const playCountdownBlip = (isFinal: boolean = false) => {
  if (!audioCtx) return;
  const freq = isFinal ? 1200 : 800;
  createOscillator('triangle', freq, 0.2);
};

export const playShutter = () => {
  if (!audioCtx || !masterGain) return;
  const bufferSize = audioCtx.sampleRate * 0.2; 
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  const noise = audioCtx.createBufferSource();
  noise.buffer = buffer;
  const gain = audioCtx.createGain();
  gain.gain.setValueAtTime(0.5, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
  noise.connect(gain);
  gain.connect(masterGain);
  noise.start();
};

export const playLaserSwoosh = () => {
  if (!audioCtx || !masterGain) return;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(600, t);
  osc.frequency.exponentialRampToValueAtTime(200, t + 0.3);
  gain.gain.setValueAtTime(0.2, t);
  gain.gain.linearRampToValueAtTime(0, t + 0.3);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(t);
  osc.stop(t + 0.3);
};

export const playSuccess = () => {
    if (!audioCtx) return;
    [440, 554, 659, 880].forEach((freq, i) => {
        createOscillator('triangle', freq, 0.5, i * 0.1);
    });
};

// --- AUDIO HELPERS ---

const base64ToUint8Array = (base64: string) => {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

const simpleHash = (str: string) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return hash.toString();
};

// --- CORE TTS ROUTER ---

export const stopSpeech = () => {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (currentSource) {
        try { currentSource.stop(); } catch(e){}
        currentSource = null;
    }
};

/**
 * Main TTS Entry Point
 * Routes to either Browser SpeechSynthesis or API Audio (ElevenLabs/Gemini)
 */
export const playSmartTTS = async (text: string, staticKey?: string, overrideSpeed?: number): Promise<number> => {
    stopSpeech(); // Force stop previous
    const config = getConfig();
    const speed = overrideSpeed || config.ttsSpeed || 1.1;

    if (config.ttsMode === 'BROWSER') {
        return speakTextBrowser(text, speed);
    } else {
        return playApiTTS(text, staticKey, speed);
    }
};

// --- BROWSER TTS IMPLEMENTATION ---

const getVoices = (): Promise<SpeechSynthesisVoice[]> => {
  return new Promise((resolve) => {
    let voices = window.speechSynthesis.getVoices();
    if (voices.length) { resolve(voices); return; }
    window.speechSynthesis.onvoiceschanged = () => {
      voices = window.speechSynthesis.getVoices();
      resolve(voices);
    };
    setTimeout(() => resolve([]), 2000);
  });
};

const speakTextBrowser = async (text: string, speed: number): Promise<number> => {
  if (!window.speechSynthesis) return 0;

  return new Promise((resolve) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = speed;
      utterance.pitch = 1.0;
      
      const wordCount = text.split(' ').length;
      const baseDuration = (wordCount * 250) + 500; // rough estimate
      const estimatedDuration = baseDuration / speed;

      getVoices().then(voices => {
          const indoVoice = voices.find(v => v.lang === 'id-ID' || v.lang === 'id_ID') || 
                            voices.find(v => v.lang.toLowerCase().includes('indones')) ||
                            voices.find(v => v.name.toLowerCase().includes('indones'));

          if (indoVoice) utterance.voice = indoVoice;
          else utterance.lang = 'id-ID';
          
          utterance.volume = 1.0;
          window.speechSynthesis.speak(utterance);
          resolve(estimatedDuration);
      });
  });
};

// --- API TTS IMPLEMENTATION ---

export const prefetchTTS = async (text: string, staticKey?: string): Promise<void> => {
    const config = getConfig();
    if (config.ttsMode !== 'API') return;

    try {
        // Create hash including settings to invalidate cache on config change
        const settingsStr = config.ttsMode === 'API' && config.elevenLabsVoiceId 
            ? JSON.stringify(config.elevenLabsSettings || {}) + (config.elevenLabsVoiceId || '')
            : '';
            
        const hash = simpleHash(text + settingsStr);
        const cached = await getCachedAudio(staticKey || hash, hash);
        if (!cached) {
            console.log(`[TTS Prefetch] Generating: ${text.substring(0, 15)}...`);
            const data = await generateSpeech(text);
            if (data) {
                saveCachedAudio(staticKey || hash, hash, data);
            }
        }
    } catch (e) {
        console.warn("Prefetch Failed", e);
    }
};

const playApiTTS = async (text: string, staticKey: string | undefined, speed: number): Promise<number> => {
    const config = getConfig();
    // Create hash including settings to invalidate cache on config change
    const settingsStr = config.ttsMode === 'API' && config.elevenLabsVoiceId 
        ? JSON.stringify(config.elevenLabsSettings || {}) + (config.elevenLabsVoiceId || '')
        : '';
        
    const hash = simpleHash(text + settingsStr);
    const lookupKey = staticKey || hash;

    try {
        // 1. Check Cache
        let data = await getCachedAudio(lookupKey, hash);

        // 2. If Miss, Generate
        if (!data) {
            console.log(`[TTS] Generating API Audio...`);
            data = await generateSpeech(text);
            if (data) {
                saveCachedAudio(lookupKey, hash, data);
            }
        }

        if (data) {
            if (data.format === 'mp3') {
                return await playMp3Audio(data.audio, speed);
            } else {
                return await playPcmAudio(data.audio, speed);
            }
        }

    } catch (e) {
        console.warn("[TTS] API playback failed, falling back to browser", e);
    }

    // Fallback
    return speakTextBrowser(text, speed);
};

// MP3 Decoder (For ElevenLabs)
const playMp3Audio = async (base64: string, speed: number): Promise<number> => {
    if (!audioCtx || !masterGain) return 0;
    try {
        const arrayBuffer = base64ToUint8Array(base64).buffer;
        
        // Decode MP3 to AudioBuffer
        const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
        
        if (currentSource) { try { currentSource.stop(); } catch(e){} }

        currentSource = audioCtx.createBufferSource();
        currentSource.buffer = audioBuffer;
        currentSource.playbackRate.value = speed;
        currentSource.connect(masterGain);
        currentSource.start();

        return (audioBuffer.duration / speed) * 1000;
    } catch (e) {
        console.error("MP3 Decode Error", e);
        return 0;
    }
};

// PCM Decoder (For Gemini)
const playPcmAudio = async (base64: string, speed: number): Promise<number> => {
    if (!audioCtx || !masterGain) return 0;
    try {
        const bytes = base64ToUint8Array(base64);
        // Gemini uses 24kHz Mono Raw PCM
        const sampleRate = 24000;
        const numChannels = 1;
        const dataInt16 = new Int16Array(bytes.buffer);
        const frameCount = dataInt16.length / numChannels;
        const buffer = audioCtx.createBuffer(numChannels, frameCount, sampleRate);
        
        for (let channel = 0; channel < numChannels; channel++) {
            const channelData = buffer.getChannelData(channel);
            for (let i = 0; i < frameCount; i++) {
                channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
            }
        }

        if (currentSource) { try { currentSource.stop(); } catch(e){} }

        currentSource = audioCtx.createBufferSource();
        currentSource.buffer = buffer;
        currentSource.playbackRate.value = speed;
        currentSource.connect(masterGain);
        currentSource.start();

        return (buffer.duration / speed) * 1000;
    } catch (e) {
        console.error("PCM Decode Error", e);
        return 0;
    }
};

// Alias for backwards compatibility if needed, but prefer playSmartTTS
export const playTTS = playSmartTTS;
