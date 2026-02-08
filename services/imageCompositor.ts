
import { AnalysisResult } from '../types';
import { getConfig, DEFAULT_OVERLAY_CONFIG } from './storageService';

/**
 * Loads an image from a base64 string
 */
const loadImage = (src: string): Promise<HTMLImageElement> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
};

/**
 * Helper to truncate text to a specific word count
 */
const truncateWords = (text: string, maxWords: number): string => {
  if (!text) return "-";
  const words = text.split(' ');
  if (words.length <= maxWords) return text;
  return words.slice(0, maxWords).join(' ');
};

/**
 * Helper to clean up the log text
 */
const getCleanLogText = (analysis: AnalysisResult): string => {
  if (analysis.narrationText) return analysis.narrationText;
  if (analysis.reason && analysis.reason.length > 5) return analysis.reason;
  let text = analysis.faceAnalysis || "Analysis Complete.";
  text = text.replace(/^(Halo|Hai|Hello)\s+[\w\s]+[,.!]\s*/i, '');
  return text;
};

/**
 * Draws the "Lab Analysis" HUD overlay onto the image
 * DYNAMIC VERSION: Supports any aspect ratio and limits to 1K resolution
 * UPDATED: Uses Config for colors and visibility
 */
export const overlayAnalysisOnImage = async (
  base64Image: string,
  analysis: AnalysisResult
): Promise<string> => {
  const img = await loadImage(base64Image.startsWith('data:') ? base64Image : `data:image/jpeg;base64,${base64Image}`);
  
  // Get Configuration
  const config = getConfig();
  const overlay = config.overlay || DEFAULT_OVERLAY_CONFIG;

  // 1. Determine Output Size (Max 1K on long edge)
  const MAX_DIM = 1024;
  let width = img.width;
  let height = img.height;

  // Scale down if image from AI is too large (optimization)
  if (width > MAX_DIM || height > MAX_DIM) {
      const ratio = width / height;
      if (ratio > 1) {
          width = MAX_DIM;
          height = Math.round(MAX_DIM / ratio);
      } else {
          height = MAX_DIM;
          width = Math.round(MAX_DIM * ratio);
      }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error("Could not get canvas context");

  // 2. Draw Image
  ctx.drawImage(img, 0, 0, width, height);

  // If overlay is disabled globally, just return image
  if (!overlay.enabled) {
      return canvas.toDataURL('image/jpeg', 0.90);
  }

  // 3. Setup Layout Scaling Factor
  // We base font sizes on the width, assuming 1024 is standard.
  const s = width / 1024; 

  // 4. Dark Gradient Overlay (Bottom 40%)
  const gradient = ctx.createLinearGradient(0, height * 0.60, 0, height);
  // Hex to RGBA helper for opacity
  const getRgba = (hex: string, alpha: number) => {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  };

  gradient.addColorStop(0, 'rgba(0,0,0,0)');
  gradient.addColorStop(0.3, getRgba('#000000', overlay.gradientOpacity));
  gradient.addColorStop(1, getRgba('#000000', Math.min(1, overlay.gradientOpacity + 0.15)));
  
  ctx.fillStyle = gradient;
  ctx.fillRect(0, height * 0.5, width, height * 0.5);

  // 5. HUD Graphics (Frame)
  if (overlay.showFrameCorners) {
    ctx.strokeStyle = overlay.primaryColor;
    ctx.lineWidth = 4 * s;
    ctx.shadowColor = overlay.primaryColor;
    ctx.shadowBlur = 15 * s;

    const m = 40 * s; // margin
    const cl = 80 * s; // corner length

    // Corners
    ctx.beginPath(); ctx.moveTo(m, m + cl); ctx.lineTo(m, m); ctx.lineTo(m + cl, m); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(width - m, m + cl); ctx.lineTo(width - m, m); ctx.lineTo(width - m - cl, m); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(m, height - m - cl); ctx.lineTo(m, height - m); ctx.lineTo(m + cl, height - m); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(width - m, height - m - cl); ctx.lineTo(width - m, height - m); ctx.lineTo(width - m - cl, height - m); ctx.stroke();
    
    ctx.shadowBlur = 0; 
  }

  // 6. Text Layout Config
  const m = 40 * s;
  const contentBottom = height - m - (30 * s); 
  const leftColX = m + (20 * s);
  const rightColX = width - m - (20 * s);
  
  // LEFT SIDE: NAME & TITLE
  ctx.textAlign = 'left';

  let currentY = contentBottom;

  // HEADLINE / PROFESSION
  if (overlay.showHeadline) {
      const headline = (analysis.headlineText || analysis.profession).toUpperCase();
      let profSize = 40 * s;
      ctx.font = `bold ${profSize}px "Share Tech Mono", monospace`;
      ctx.fillStyle = overlay.primaryColor; 
      
      const maxNameW = width * 0.55;
      let profW = ctx.measureText(headline).width;
      while(profW > maxNameW && profSize > 20 * s) {
          profSize -= 2 * s;
          ctx.font = `bold ${profSize}px "Share Tech Mono", monospace`;
          profW = ctx.measureText(headline).width;
      }
      ctx.fillText(headline, leftColX, currentY);
      currentY -= (60 * s); // Move up
  }

  // NAME
  if (overlay.showName) {
      let nameFontSize = 90 * s;
      ctx.font = `bold ${nameFontSize}px "Rajdhani", sans-serif`;
      ctx.fillStyle = overlay.textColor;
      ctx.shadowColor = overlay.primaryColor;
      ctx.shadowBlur = 10 * s;
      
      const maxNameW = width * 0.55;
      let nameW = ctx.measureText(analysis.name.toUpperCase()).width;
      while (nameW > maxNameW && nameFontSize > 40 * s) {
          nameFontSize -= 5 * s;
          ctx.font = `bold ${nameFontSize}px "Rajdhani", sans-serif`;
          nameW = ctx.measureText(analysis.name.toUpperCase()).width;
      }
      
      ctx.fillText(analysis.name.toUpperCase(), leftColX, currentY);
      ctx.shadowBlur = 0;
      
      // Decoration
      if (overlay.showFrameCorners) {
          ctx.fillStyle = overlay.primaryColor;
          ctx.fillRect(leftColX, currentY + (10 * s), 80 * s, 3 * s);
          ctx.font = `${16 * s}px "Share Tech Mono", monospace`;
          ctx.fillText("SUBJECT IDENTITY", leftColX, currentY - nameFontSize + (15 * s));
      }
  }

  // RIGHT SIDE: LOGS
  if (overlay.showTechStats) {
      ctx.textAlign = 'right';
      
      // METADATA
      const aura = (analysis.subheadlineText || analysis.visualCharacter || "UNKNOWN").toUpperCase();
      const shortAura = truncateWords(aura, 3);
      
      ctx.font = `bold ${20 * s}px "Share Tech Mono", monospace`;
      ctx.fillStyle = overlay.secondaryColor;
      ctx.fillText(`AURA: ${shortAura}`, rightColX, contentBottom - (120 * s));

      // LOG TEXT
      ctx.font = `${18 * s}px "Rajdhani", sans-serif`; 
      ctx.fillStyle = overlay.textColor; // Slightly dim white normally, but use textColor config
      
      const logText = getCleanLogText(analysis);
      const words = logText.split(' ');
      const maxRightW = width * 0.35;
      const lineHeight = 24 * s;
      let line = '';
      let y = contentBottom - (90 * s);
      let lineCount = 0;
      
      for (let n = 0; n < words.length; n++) {
        const testLine = line + words[n] + ' ';
        const testW = ctx.measureText(testLine).width;
        if (testW > maxRightW && n > 0) {
          if(lineCount < 4) { // Max 4 lines
             ctx.fillText(line, rightColX, y);
             line = words[n] + ' ';
             y += lineHeight;
             lineCount++;
          }
        } else {
          line = testLine;
        }
      }
      if(lineCount < 4) ctx.fillText(line, rightColX, y);

      // DECORATION RIGHT
      if (overlay.showFrameCorners) {
        ctx.fillStyle = overlay.primaryColor;
        ctx.fillRect(rightColX - (150 * s), y + (10 * s), 150 * s, 2 * s);
      }
  }

  // WATERMARKS
  if (overlay.showWatermark) {
      ctx.textAlign = 'left';
      ctx.font = `bold ${24 * s}px "Orbitron", sans-serif`;
      ctx.fillStyle = overlay.textColor;
      ctx.shadowColor = overlay.primaryColor;
      ctx.shadowBlur = 8 * s;
      ctx.fillText(overlay.watermarkText || "IMAGINE AI", m + (15 * s), m + (30 * s)); 
      ctx.shadowBlur = 0;
  }

  return canvas.toDataURL('image/jpeg', 0.90);
};
