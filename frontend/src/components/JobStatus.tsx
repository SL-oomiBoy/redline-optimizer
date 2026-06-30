import React from 'react';
import { CheckCircle, AlertTriangle, Download, RefreshCw, Layers } from 'lucide-react';

interface TextureStat {
  name: string;
  originalSize: number;
  optimizedSize: number;
  dimensionsBefore: string;
  dimensionsAfter: string;
}

interface Job {
  id: string;
  filename: string;
  status: 'queued' | 'extracting' | 'processing' | 'optimizing' | 'packaging' | 'completed' | 'failed';
  progress: number;
  options: {
    spawnNameOverride?: string;
    textureBudgetOptimization: boolean;
    maxTextureResolution: number;
  };
  stats?: {
    spawnName?: string;
    originalSize: number;
    optimizedSize?: number;
    texturesOptimized: TextureStat[];
  };
  error?: string;
  downloadUrl?: string;
  createdAt: number;
  completedAt?: number;
}

interface JobStatusProps {
  job: Job;
  onClear: () => void;
}

export const JobStatus: React.FC<JobStatusProps> = ({ job, onClear }) => {
  const steps = [
    { label: 'Workspace Init', key: 'queued', range: [0, 9] },
    { label: 'RPF Archive Extraction', key: 'extracting', range: [10, 49] },
    { label: 'Texture Budget Optimizer', key: 'optimizing', range: [50, 69] },
    { label: 'Resource Setup & Manifest Compilation', key: 'processing', range: [70, 84] },
    { label: 'Zipping Final Bundle', key: 'packaging', range: [85, 99] },
  ];

  const getStepState = (stepIndex: number, currentStatus: string, currentProgress: number) => {
    if (currentStatus === 'failed') {
      // Find where it failed
      const activeStepIndex = steps.findIndex(s => s.key === currentStatus || (currentProgress >= s.range[0] && currentProgress <= s.range[1]));
      if (stepIndex === activeStepIndex) return 'failed';
      if (stepIndex < activeStepIndex) return 'completed';
      return 'pending';
    }

    if (currentStatus === 'completed') return 'completed';

    const activeStepIndex = steps.findIndex(s => currentStatus === s.key || (currentProgress >= s.range[0] && currentProgress <= s.range[1]));

    if (stepIndex < activeStepIndex) return 'completed';
    if (stepIndex === activeStepIndex) return 'active';
    return 'pending';
  };

  const formatSize = (bytes: number) => {
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  return (
    <div className="glass-panel-heavy rounded-3xl p-6 shadow-glow relative overflow-hidden transition-all duration-300">
      
      {/* Background neon accents */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-accentCyan/5 rounded-full blur-3xl pointer-events-none"></div>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 pb-4 border-b border-slate-800/80">
        <div>
          <span className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold font-mono">Job Identifier: {job.id}</span>
          <h2 className="text-base font-bold text-white tracking-wide mt-1 truncate max-w-sm md:max-w-md">
            {job.filename}
          </h2>
        </div>
        
        {job.status === 'completed' && (
          <button
            onClick={onClear}
            className="text-xs text-gray-500 hover:text-gray-300 font-semibold bg-slate-950 border border-slate-900 px-3.5 py-1.5 rounded-lg transition-all duration-200"
          >
            Convert Another
          </button>
        )}
      </div>

      {/* Main Progress Bar */}
      <div className="space-y-2 mb-8">
        <div className="flex justify-between items-center text-xs">
          <span className="text-gray-400 font-semibold tracking-wide">Overall Conversion Progress</span>
          <span className="text-accentCyan font-mono font-bold">{job.progress}%</span>
        </div>
        <div className="w-full bg-slate-950 h-3 rounded-full overflow-hidden border border-slate-900/60 p-[1px]">
          <div
            className={`h-full rounded-full transition-all duration-500 shadow-glow ${
              job.status === 'failed' 
                ? 'bg-red-500 shadow-red-500/20' 
                : 'bg-gradient-to-r from-accentViolet to-accentCyan'
            }`}
            style={{ width: `${job.progress}%` }}
          ></div>
        </div>
      </div>

      {/* Stepper Checklist */}
      <div className="space-y-4 mb-8">
        {steps.map((step, idx) => {
          const state = getStepState(idx, job.status, job.progress);
          
          return (
            <div key={idx} className="flex items-center gap-4">
              <div className="flex-shrink-0">
                {state === 'completed' && (
                  <div className="w-6 h-6 rounded-full bg-accentCyan/10 border border-accentCyan/40 flex items-center justify-center text-accentCyan">
                    <CheckCircle className="w-3.5 h-3.5" />
                  </div>
                )}
                {state === 'active' && (
                  <div className="w-6 h-6 rounded-full bg-accentCyan/10 border border-accentCyan/40 flex items-center justify-center text-accentCyan animate-pulse-glow">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  </div>
                )}
                {state === 'pending' && (
                  <div className="w-6 h-6 rounded-full bg-slate-950 border border-slate-800/80 flex items-center justify-center text-gray-700 text-xs font-mono">
                    {idx + 1}
                  </div>
                )}
                {state === 'failed' && (
                  <div className="w-6 h-6 rounded-full bg-red-950/20 border border-red-900/50 flex items-center justify-center text-red-400">
                    <AlertTriangle className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>
              <div className="flex-grow">
                <span
                  className={`text-xs font-semibold ${
                    state === 'completed'
                      ? 'text-gray-300'
                      : state === 'active'
                      ? 'text-accentCyan'
                      : state === 'failed'
                      ? 'text-red-400'
                      : 'text-gray-600'
                  }`}
                >
                  {step.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Failure Box */}
      {job.status === 'failed' && (
        <div className="p-4 bg-red-950/20 border border-red-900/40 rounded-2xl text-xs space-y-2">
          <div className="flex items-center gap-2 text-red-400 font-bold">
            <AlertTriangle className="w-4 h-4" />
            <span>Conversion Failed</span>
          </div>
          <p className="text-gray-400 leading-relaxed font-mono">{job.error}</p>
          <button
            onClick={onClear}
            className="w-full bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 font-semibold py-2 rounded-xl transition-all duration-200 mt-2 text-xs"
          >
            Clear and Retry
          </button>
        </div>
      )}

      {/* Completion Details & Download */}
      {job.status === 'completed' && job.stats && (
        <div className="space-y-6 animate-float">
          
          {/* Stats Cards */}
          <div className="grid grid-cols-2 gap-4">
            
            {/* Spawn Name Code */}
            <div className="bg-slate-950/80 border border-slate-900/60 p-4 rounded-2xl relative overflow-hidden">
              <span className="text-[10px] uppercase text-gray-500 tracking-wider font-semibold block mb-1">Spawn Code Name</span>
              <span className="text-sm font-bold text-accentCyan font-mono select-all bg-accentCyan/5 border border-accentCyan/10 px-2 py-0.5 rounded">
                {job.stats.spawnName}
              </span>
            </div>

            {/* Downscaling Savings */}
            <div className="bg-slate-950/80 border border-slate-900/60 p-4 rounded-2xl">
              <span className="text-[10px] uppercase text-gray-500 tracking-wider font-semibold block mb-1">Optimization Size</span>
              <div className="flex flex-col">
                <span className="text-xs text-gray-400 font-semibold leading-normal line-through">
                  {formatSize(job.stats.originalSize)}
                </span>
                <span className="text-sm font-bold text-emerald-400 leading-normal flex items-center gap-1">
                  {formatSize(job.stats.optimizedSize || job.stats.originalSize)}
                  {job.stats.optimizedSize && job.stats.optimizedSize < job.stats.originalSize && (
                    <span className="text-[10px] px-1 bg-emerald-950/30 border border-emerald-900/40 text-emerald-400 rounded">
                      -{Math.round(((job.stats.originalSize - job.stats.optimizedSize) / job.stats.originalSize) * 100)}%
                    </span>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Texture Optimization List */}
          {job.stats.texturesOptimized.length > 0 && (
            <div className="bg-slate-950/40 border border-slate-900 p-4 rounded-2xl space-y-3">
              <h3 className="text-xs font-bold text-gray-300 flex items-center gap-2">
                <Layers className="w-4 h-4 text-accentCyan" />
                Optimized Textures ({job.stats.texturesOptimized.length})
              </h3>
              <div className="max-h-[140px] overflow-y-auto space-y-2 pr-2">
                {job.stats.texturesOptimized.map((tex, idx) => (
                  <div key={idx} className="flex justify-between items-center text-[10px] bg-slate-950/90 border border-slate-900 p-2 rounded-lg">
                    <span className="text-gray-300 truncate max-w-[120px] font-mono select-all" title={tex.name}>{tex.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-500 font-mono">{tex.dimensionsBefore}</span>
                      <span className="text-accentCyan font-bold">→</span>
                      <span className="text-emerald-400 font-mono font-bold">{tex.dimensionsAfter}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Direct Download Button */}
          {job.downloadUrl && (
            <a
              href={`http://localhost:3000${job.downloadUrl}`}
              download
              className="flex items-center justify-center gap-2 w-full bg-gradient-to-r from-accentViolet to-accentCyan hover:brightness-110 text-white font-bold py-3.5 rounded-2xl transition-all duration-300 shadow-lg hover:shadow-cyan-500/10 cursor-pointer"
            >
              <Download className="w-5 h-5" />
              Download FiveM Resource
            </a>
          )}
        </div>
      )}
    </div>
  );
};
