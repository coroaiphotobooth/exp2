
import React from 'react';
import { CyberPanel } from '../HUD';

interface OfflinePageProps {
  onAdmin: () => void;
}

export const OfflinePage: React.FC<OfflinePageProps> = ({ onAdmin }) => {
  return (
    <div className="page-container page-offline absolute inset-0 flex items-center justify-center bg-black p-8">
        <CyberPanel title="SYSTEM OFFLINE" className="w-full max-w-md p-10 text-center relative z-10 border-red-900/30 bg-black/80">
            <h1 className="text-4xl font-cyber text-gray-500 mb-6">SESSION ENDED</h1>
            <div className="w-16 h-1 bg-red-900/50 mx-auto mb-6"></div>
            <p className="text-gray-400 font-mono mb-10 leading-relaxed">
                This experience is currently closed or preparing for the next event schedule.
            </p>
            <div className="text-[10px] text-cyan-900 font-mono tracking-widest">POWERED BY COROAI</div>
            
            <div className="mt-12">
                <button onClick={onAdmin} className="opacity-0 hover:opacity-100 text-[10px] text-gray-700 tracking-widest uppercase transition-opacity">
                    Admin Access
                </button>
            </div>
        </CyberPanel>
    </div>
  );
};
