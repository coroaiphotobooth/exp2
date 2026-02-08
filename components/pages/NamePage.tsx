
import React, { useState } from 'react';
import { CyberPanel, HoloButton } from '../HUD';
import { playSuccess } from '../../services/soundService';

interface NamePageProps {
  onSubmit: (name: string) => void;
}

export const NamePage: React.FC<NamePageProps> = ({ onSubmit }) => {
  const [name, setName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = () => {
    if (name.trim() && !isSubmitting) {
      setIsSubmitting(true);
      playSuccess(); // Audio feedback
      
      // 2 Second Delay before moving to Capture
      setTimeout(() => {
        onSubmit(name);
      }, 2000);
    }
  };

  return (
    <div className="page-container page-name absolute inset-0 flex flex-col items-center justify-center p-4 animate-slide-in-bottom">
      <CyberPanel title="IDENTITY VERIFICATION" className="w-full max-w-lg p-8 md:p-12">
         <div className="flex flex-col gap-10 items-center">
            <div className="w-full relative">
               <div className="text-xs text-cyan-400 font-bold mb-4 uppercase tracking-widest text-center">Subject Codename</div>
               <input 
                 type="text" 
                 value={name}
                 onChange={(e) => setName(e.target.value)}
                 disabled={isSubmitting}
                 className={`w-full bg-white/5 border border-white/10 rounded-2xl text-center p-6 text-3xl md:text-4xl font-cyber text-white focus:border-cyan-400 focus:outline-none focus:bg-white/10 transition-all uppercase placeholder-white/20 ${isSubmitting ? 'opacity-50 cursor-not-allowed' : ''}`}
                 placeholder="ENTER NAME"
                 autoFocus
                 onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
               />
            </div>
            <HoloButton onClick={handleSubmit} className="w-full" disabled={!name.trim() || isSubmitting}>
              {isSubmitting ? "PROCESSING..." : "CONFIRM IDENTITY"}
            </HoloButton>
         </div>
      </CyberPanel>
    </div>
  );
};
