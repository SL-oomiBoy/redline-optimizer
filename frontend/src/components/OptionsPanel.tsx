import React from 'react';
import { Sliders, HelpCircle } from 'lucide-react';

interface OptionsPanelProps {
  spawnNameOverride: string;
  setSpawnNameOverride: (val: string) => void;
  textureBudgetOptimization: boolean;
  setTextureBudgetOptimization: (val: boolean) => void;
  maxTextureResolution: number;
  setMaxTextureResolution: (val: number) => void;
}

export const OptionsPanel: React.FC<OptionsPanelProps> = ({
  spawnNameOverride,
  setSpawnNameOverride,
  textureBudgetOptimization,
  setTextureBudgetOptimization,
  maxTextureResolution,
  setMaxTextureResolution,
}) => {
  return (
    <div className="glass-panel rounded-2xl p-6 shadow-glow relative overflow-hidden transition-all duration-300 hover:shadow-glowHover">
      <div className="flex items-center gap-3 mb-5">
        <Sliders className="w-5 h-5 text-accentCyan" />
        <h2 className="text-lg font-semibold tracking-wide text-white">Conversion Settings</h2>
      </div>

      <div className="space-y-5">
        {/* Spawn Name Override */}
        <div>
          <label className="block text-sm font-medium text-gray-400 mb-2 flex items-center gap-1.5">
            Spawn Name Override
            <span className="group relative cursor-pointer">
              <HelpCircle className="w-4 h-4 text-gray-500 hover:text-gray-400 transition-colors" />
              <span className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 w-52 p-2 bg-slate-900 border border-slate-700 text-xs text-gray-300 rounded-lg shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-20">
                Force a specific spawn code name. If empty, the name of the model files (.yft) will be used automatically.
              </span>
            </span>
          </label>
          <input
            type="text"
            value={spawnNameOverride}
            onChange={(e) => setSpawnNameOverride(e.target.value)}
            placeholder="e.g., turismo2 (leave blank to auto-detect)"
            className="w-full bg-slate-950/80 border border-slate-800 focus:border-accentCyan/50 rounded-xl px-4 py-3 text-sm text-gray-200 placeholder-gray-600 focus:outline-none transition-colors"
          />
        </div>

        {/* Downscale Textures */}
        <div className="border-t border-slate-800/80 pt-4">
          <div className="flex items-start justify-between">
            <div>
              <label className="text-sm font-medium text-gray-200 block mb-1">
                Texture Optimization (16MB Budget)
              </label>
              <p className="text-xs text-gray-400 max-w-[80%]">
                Automatically extract, downscale, and repack texture files (.ytd) exceeding 16MB to respect FiveM's VRAM warning threshold.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={textureBudgetOptimization}
                onChange={(e) => setTextureBudgetOptimization(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-950 border border-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[4px] after:left-[4px] after:bg-gray-500 peer-checked:after:bg-accentCyan after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-accentCyan/10 peer-checked:border-accentCyan/40"></div>
            </label>
          </div>
        </div>

        {/* Max Texture Resolution */}
        {textureBudgetOptimization && (
          <div className="space-y-3 border-t border-slate-800/80 pt-4 transition-all duration-300">
            <label className="block text-sm font-medium text-gray-400">
              Maximum Texture Sheet Resolution: <span className="text-accentCyan font-mono">{maxTextureResolution}px</span>
            </label>
            <div className="flex gap-4">
              <button
                type="button"
                onClick={() => setMaxTextureResolution(1024)}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium border transition-all duration-200 ${
                  maxTextureResolution === 1024
                    ? 'bg-accentCyan/10 border-accentCyan/40 text-accentCyan shadow-glow'
                    : 'bg-slate-950 border-slate-800 text-gray-400 hover:text-gray-200 hover:border-slate-700'
                }`}
              >
                1024px (Recommended)
              </button>
              <button
                type="button"
                onClick={() => setMaxTextureResolution(512)}
                className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium border transition-all duration-200 ${
                  maxTextureResolution === 512
                    ? 'bg-accentCyan/10 border-accentCyan/40 text-accentCyan shadow-glow'
                    : 'bg-slate-950 border-slate-800 text-gray-400 hover:text-gray-200 hover:border-slate-700'
                }`}
              >
                512px (Aggressive)
              </button>
            </div>
            <p className="text-[10px] text-gray-500 leading-normal">
              Oversized texture sheets inside the .ytd file will be scaled to this maximum size. High-resolution files are resized preserving aspect ratio.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
