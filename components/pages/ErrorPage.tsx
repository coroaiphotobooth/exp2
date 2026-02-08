
import React from 'react';
import { CyberPanel, HoloButton } from '../HUD';

interface ErrorPageProps {
  message: string;
  onRetry: () => void;
}

export const ErrorPage: React.FC<ErrorPageProps> = ({ message, onRetry }) => {
  return (
    <div className="page-container page-error absolute inset-0 flex items-center justify-center bg-black/90 p-8 z-[60]">
        <CyberPanel variant="alert" title="CRITICAL FAILURE" className="w-full max-w-md p-8 animate-pulse">
            <h2 className="text-3xl text-red-500 font-cyber font-bold mb-4 text-center">SYSTEM HALTED</h2>
            <div className="font-mono text-red-300 text-xs border border-red-500/30 p-4 bg-red-950/20 mb-8 rounded-xl break-words">
                ERR_CODE: {message}
            </div>
            <HoloButton onClick={onRetry} variant="danger" className="w-full mt-4">
                SYSTEM REBOOT
            </HoloButton>
        </CyberPanel>
    </div>
  );
};
