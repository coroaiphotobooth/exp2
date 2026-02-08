
import React from 'react';
import { Experience } from '../../types';
import { ExperienceCard, CyberPanel } from '../HUD';

interface ExperienceSelectPageProps {
  experiences: Experience[];
  onSelect: (exp: Experience) => void;
}

export const ExperienceSelectPage: React.FC<ExperienceSelectPageProps> = ({ experiences, onSelect }) => {
  return (
    <div className="page-container page-experience-select absolute inset-0 flex flex-col items-center justify-center p-4 animate-slide-in-bottom">
      <div className="w-full max-w-5xl h-[85vh] flex flex-col">
        <h2 className="text-center font-cyber text-3xl md:text-4xl text-white mb-2 tracking-widest">CHOOSE YOUR PATH</h2>
        <p className="text-center text-cyan-400 font-mono mb-8 opacity-80">Select a theme for your AI transformation</p>
        
        {experiences.length === 0 ? (
           <div className="flex-1 flex flex-col items-center justify-center border border-dashed border-white/20 rounded-2xl bg-white/5 p-8">
              <div className="text-4xl mb-4">⚠️</div>
              <h3 className="font-cyber text-xl text-gray-400">NO EXPERIENCES CONFIGURED</h3>
              <p className="font-mono text-sm text-gray-500 mt-2 text-center max-w-md">
                  The system database has been reset. Please access the Admin Panel to create new experiences or sync from cloud.
              </p>
           </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 overflow-y-auto pb-20 px-2 custom-scrollbar">
            {experiences.map(exp => (
              <ExperienceCard 
                key={exp.id}
                title={exp.title}
                description={exp.description}
                icon={exp.icon}
                onClick={() => onSelect(exp)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
