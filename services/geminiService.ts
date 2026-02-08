
import { GoogleGenAI, GenerateContentResponse, Modality } from "@google/genai";
import { AnalysisResult, Experience, Result } from '../types';
import { getConfig, DEFAULT_PROMPT_INSTRUCTION, DEFAULT_IMAGE_INSTRUCTION, DEFAULT_TTS_INSTRUCTION, DEFAULT_ELEVENLABS_SETTINGS } from './storageService';

const getApiKey = (): string | undefined => {
  try { if (typeof process !== 'undefined' && process.env?.API_KEY) return process.env.API_KEY; } catch (e) {}
  try { 
    // @ts-ignore
    if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_KEY) return import.meta.env.VITE_API_KEY; 
  } catch (e) {}
  try { if (typeof process !== 'undefined' && process.env?.REACT_APP_API_KEY) return process.env.REACT_APP_API_KEY; } catch (e) {}
  return undefined;
};

// SECURE: Get ElevenLabs Key from Environment
const getElevenLabsKey = (): string | undefined => {
  try { 
    // @ts-ignore
    if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_ELEVENLABS_API_KEY) {
        // @ts-ignore
        return import.meta.env.VITE_ELEVENLABS_API_KEY;
    }
  } catch (e) {}
  
  // Legacy Fallback (Not recommended, but keeps backward compat if set via old Admin)
  const config = getConfig();
  return config.elevenLabsApiKey;
};

const apiKey = getApiKey();
const ai = new GoogleGenAI({ apiKey: apiKey || "MISSING_KEY" });

const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> => {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`Request Timeout (${ms}ms) - AI unresponsive`)), ms);
        promise.then(val => { clearTimeout(timer); resolve(val); })
               .catch(err => { clearTimeout(timer); reject(err); });
    });
};

const cleanJsonString = (str: string): string => {
  if (!str) return "{}";
  let cleaned = str;
  if (cleaned.includes('```json')) {
    cleaned = cleaned.replace(/```json/g, '').replace(/```/g, '');
  } else if (cleaned.includes('```')) {
    cleaned = cleaned.replace(/```/g, '');
  }
  return cleaned.trim();
};

// Helper: Convert ArrayBuffer to Base64
const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
};

export interface TTSResponse {
    audio: string;       // Base64 encoded audio
    format: 'mp3' | 'pcm'; // Audio format
}

// --- MODIFIED TTS FUNCTION ---
export const generateSpeech = async (text: string): Promise<TTSResponse | null> => {
  const config = getConfig();
  const xiApiKey = getElevenLabsKey(); // Use secure getter

  // 1. PRIORITY: ELEVENLABS (If Key & Voice ID exist)
  if (xiApiKey && config.elevenLabsVoiceId) {
      try {
          console.log("[TTS] Using ElevenLabs...");
          const voiceId = config.elevenLabsVoiceId;
          const xiSettings = config.elevenLabsSettings || DEFAULT_ELEVENLABS_SETTINGS;

          // Add Latency optimization via query param
          const url = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?optimize_streaming_latency=${xiSettings.optimizeLatency || 2}`;
          
          const response = await fetch(url, {
              method: 'POST',
              headers: {
                  'xi-api-key': xiApiKey,
                  'Content-Type': 'application/json',
                  'Accept': 'audio/mpeg' // Explicitly request MP3
              },
              body: JSON.stringify({
                  text: text,
                  model_id: "eleven_multilingual_v2", // Best for Indonesian
                  voice_settings: {
                      stability: xiSettings.stability,
                      similarity_boost: xiSettings.similarityBoost,
                      style: xiSettings.style,
                      use_speaker_boost: xiSettings.speakerBoost,
                      speed: xiSettings.speed // Requested feature (0.7-1.2)
                  }
              })
          });

          if (!response.ok) {
              const err = await response.json();
              console.warn("ElevenLabs Error:", err);
              throw new Error("ElevenLabs API Failed");
          }

          const audioBuffer = await response.arrayBuffer();
          // ElevenLabs returns MP3 by default
          return {
              audio: arrayBufferToBase64(audioBuffer),
              format: 'mp3'
          };

      } catch (e) {
          console.warn("[TTS] ElevenLabs failed, falling back to Gemini...", e);
          // Fall through to Gemini
      }
  }

  // 2. FALLBACK: GEMINI
  if (!apiKey) return null;
  try {
    console.log("[TTS] Using Gemini...");
    const response: GenerateContentResponse = await withTimeout(ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
        },
      },
    }), 20000); 

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
        // Gemini returns Raw PCM (24kHz Mono)
        return {
            audio: base64Audio,
            format: 'pcm'
        };
    }
    return null;
  } catch (e) {
    console.error("Gemini TTS Error:", e);
    return null;
  }
};

// --- VARIABLE HELPER ---
const replaceTemplate = (template: string, vars: Record<string, string>): string => {
    if (!template) return "";
    let result = template;
    for (const [key, value] of Object.entries(vars)) {
        const regex = new RegExp(`{${key}}`, 'gi');
        result = result.replace(regex, value || "");
    }
    return result;
};

// --- MAIN ANALYSIS ---
export const analyzeFaceAndProfession = async (base64Image: string, userName: string, experience?: Experience): Promise<AnalysisResult> => {
  if (!apiKey) throw new Error("API Key is missing.");
  const config = getConfig();

  // Global Fallback if no experience
  if (!experience) {
     return analyzeFaceLegacy(base64Image, userName);
  }

  // --- NEW FLOW: DIRECT RESULTS ---
  if (experience.results && experience.results.length > 0) {
      return analyzeWithResults(base64Image, userName, experience, config);
  }

  throw new Error("Configuration Error: Experience has no results defined.");
};


// ==========================================================
// NEW FLOW: Result Based (Raw Prompts)
// ==========================================================
const analyzeWithResults = async (base64Image: string, userName: string, experience: Experience, config: any): Promise<AnalysisResult> => {
    const activeResults = experience.results?.filter(r => r.active) || [];
    if (activeResults.length === 0) throw new Error("Configuration Error: No active results in experience.");

    // Build the selection list for the System Prompt
    const resultsList = activeResults.map(r => `- ID: "${r.id}", Label: "${r.label}"`).join('\n');

    // CONSTRUCT SYSTEM PROMPT
    const systemPrompt = `
      CONTEXT: You are an AI analyzing a user in a photobooth experience.
      USER NAME: "${userName}"
      
      PART 1: SELECTION
      Analyze the image and choose the single best matching Result ID from this list:
      ${resultsList}

      PART 2: ANALYSIS NARRATION (IMPORTANT)
      Generate a creative analysis of the user based on the following CUSTOM INSTRUCTIONS. 
      This text will be spoken to the user.
      
      CUSTOM INSTRUCTIONS:
      "${experience.analysis.systemPrompt}"
      
      OUTPUT FORMAT (Strict JSON):
      {
         "pickedResultId": "Must be exactly one of the IDs listed in PART 1",
         "analysisText": "The full analysis narration based on the CUSTOM INSTRUCTIONS in PART 2.",
         "headline": "A short 2-3 word description of the USER'S PERSONALITY VIBE (e.g. 'Energi Positif' or 'Tatapan Tajam'). This is NOT the Result Label.",
         "observations": ["Visual trait 1", "Visual trait 2"]
      }
    `;

    console.log(`[Result Engine] Analyzing... Experience: ${experience.title}`);
    
    const response: GenerateContentResponse = await withTimeout(ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: {
          parts: [
            { inlineData: { mimeType: 'image/jpeg', data: base64Image } },
            { text: systemPrompt }
          ]
        },
        config: { responseMimeType: "application/json" }
    }), 45000);

    const parsed = JSON.parse(cleanJsonString(response.text || "{}"));
    
    // 1. Validate Picked Result
    let pickedId = parsed.pickedResultId;
    let result = activeResults.find(r => r.id === pickedId);
    
    if (!result) {
        console.warn(`[Result Engine] Invalid ID returned: ${pickedId}. Fallback to first active result.`);
        result = activeResults[0];
        pickedId = result.id;
    }

    const observations = parsed.observations || ["Analisis visual selesai"];
    const aiGeneratedNarration = parsed.analysisText || "Analisis selesai. Melanjutkan proses.";
    const aiArchetype = parsed.headline || "Unik"; 

    // 2. Prepare Variables
    const variables: Record<string, string> = {
        name: userName,
        observations: observations.join(', '),
        eventTitle: config.eventBranding?.title || "Event",
        clientBrand: config.eventBranding?.clientBrand || "CoroAI",
        resultLabel: result.label,
        item: result.label, // Alias for convenience
        archetype: aiArchetype // Maps AI's "headline" to {archetype}
    };

    // 3. Determine Final Texts
    const narrationText = aiGeneratedNarration; 
    let headlineText = result.label; 

    if (result.revealText) {
        headlineText = replaceTemplate(result.revealText, variables);
    } else if (experience.reveal && experience.reveal.headlineTemplate) {
        headlineText = replaceTemplate(experience.reveal.headlineTemplate, variables);
    }

    const subTemplate = experience.reveal?.subheadlineTemplate || "{archetype}";
    const subheadlineText = replaceTemplate(subTemplate, variables);
    
    // 4. Construct Final Image Prompt (RAW from Result)
    const finalImagePrompt = replaceTemplate(result.imagePrompt, variables);

    return {
        name: userName,
        narrationText: narrationText, 
        headlineText: headlineText, 
        subheadlineText: subheadlineText,
        imagePromptFinal: finalImagePrompt,
        pickedResultId: result.id,
        pickedResultLabel: result.label,
        pickedResultRefImage: result.referenceImage, 
        rawObservations: observations,
        faceAnalysis: narrationText,
        profession: result.label,
        location: config.eventBranding?.title || "Experience",
        visualCharacter: aiArchetype,
        reason: aiArchetype,
        prompt: finalImagePrompt
    };
};

const analyzeFaceLegacy = async (base64Image: string, userName: string): Promise<AnalysisResult> => {
    const config = getConfig();
    const systemInstruction = config.customPrompt || DEFAULT_PROMPT_INSTRUCTION;
    const ttsInstruction = config.ttsInstruction || DEFAULT_TTS_INSTRUCTION;

    const prompt = `
      Data Pengguna: Nama: ${userName}
      === MASTER LOGIC ===
      ${systemInstruction}
      === OUTPUT STYLE ===
      ${ttsInstruction}
      Output JSON: { "faceAnalysis": "...", "profession": "...", "location": "...", "visualCharacter": "...", "reason": "...", "prompt": "..." }
    `;

    const response: GenerateContentResponse = await withTimeout(ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: { parts: [{ inlineData: { mimeType: 'image/jpeg', data: base64Image } }, { text: prompt }] },
      config: { responseMimeType: "application/json" }
    }), 45000);

    const parsed = JSON.parse(cleanJsonString(response.text || "{}"));
    return { ...parsed, name: userName };
};

export const generateProfessionImage = async (base64Image: string, analysis: AnalysisResult): Promise<string> => {
  if (!apiKey) throw new Error("API Key Missing");
  const config = getConfig();
  
  const isLandscape = typeof window !== 'undefined' && window.innerWidth > window.innerHeight;
  let ratio = (config.aspectRatio === '3:4' || !config.aspectRatio) ? (isLandscape ? "3:2" : "2:3") : config.aspectRatio;

  let finalPrompt = analysis.imagePromptFinal || analysis.prompt;
  
  const extractImage = (resp: GenerateContentResponse): string | null => {
      if (resp.candidates && resp.candidates[0].content?.parts) {
        for (const part of resp.candidates[0].content.parts) {
          if (part.inlineData && part.inlineData.data) return part.inlineData.data;
        }
      }
      return null;
  };

  try {
    console.log("Generating Image... Prompt:", finalPrompt);
    const parts: any[] = [
        { inlineData: { mimeType: 'image/jpeg', data: base64Image } }
    ];
    if (analysis.pickedResultRefImage) {
        const cleanRef = analysis.pickedResultRefImage.replace(/^data:image\/\w+;base64,/, '');
        parts.push({ inlineData: { mimeType: 'image/jpeg', data: cleanRef } });
        console.log("Attached Reference Image to prompt.");
    }
    parts.push({ text: finalPrompt });

    try {
        const response: GenerateContentResponse = await withTimeout(ai.models.generateContent({
            model: 'gemini-2.5-flash-image', 
            contents: { parts: parts },
            config: { imageConfig: { aspectRatio: ratio } }
        }), 60000); 
        const img = extractImage(response);
        if (img) return img;
    } catch (e) { 
        console.warn("Primary Gen Failed, retrying text-only...", e); 
    }

    const responseFallback: GenerateContentResponse = await withTimeout(ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts: [{ text: `Photorealistic portrait: ${finalPrompt}` }] },
        config: { imageConfig: { aspectRatio: ratio } }
    }), 60000);

    const fallbackImg = extractImage(responseFallback);
    if (fallbackImg) return fallbackImg;

    throw new Error("AI Refused to generate image.");

  } catch (error) {
    console.error("Image Gen Error:", error);
    throw error;
  }
};
