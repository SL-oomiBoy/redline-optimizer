import React, { useState, useEffect, useCallback } from 'react';
import { History, Car, HardDrive, RefreshCw, AlertTriangle } from 'lucide-react';
import { Dropzone } from './components/Dropzone';
import { OptionsPanel } from './components/OptionsPanel';
import { JobStatus } from './components/JobStatus';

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

export const App: React.FC = () => {
  // Settings
  const [spawnNameOverride, setSpawnNameOverride] = useState('');
  const [textureBudgetOptimization, setTextureBudgetOptimization] = useState(true);
  const [maxTextureResolution, setMaxTextureResolution] = useState(1024);

  // Active Job State
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [activeJob, setActiveJob] = useState<Job | null>(null);

  // History State
  const [jobHistory, setJobHistory] = useState<Job[]>([]);

  // Modal State
  const [showClearModal, setShowClearModal] = useState(false);

  // Fetch job list history
  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch('http://localhost:3000/api/jobs');
      if (res.ok) {
        const data = await res.json();
        setJobHistory(data);
      }
    } catch (err) {
      console.error('Failed to fetch job history:', err);
    }
  }, []);

  // Poll active job status
  useEffect(() => {
    if (!activeJobId) {
      setActiveJob(null);
      return;
    }

    let isSubscribed = true;
    let pollInterval: any;

    const poll = async () => {
      try {
        const res = await fetch(`http://localhost:3000/api/jobs/${activeJobId}`);
        if (!res.ok) return;
        
        const data = await res.json();
        if (isSubscribed) {
          setActiveJob(data);
          
          if (data.status === 'completed' || data.status === 'failed') {
            // Stop polling
            setActiveJobId(null);
            fetchHistory();
          }
        }
      } catch (err) {
        console.error('Failed to poll job status:', err);
      }
    };

    poll(); // Initial pull
    pollInterval = setInterval(poll, 1500);

    return () => {
      isSubscribed = false;
      clearInterval(pollInterval);
    };
  }, [activeJobId, fetchHistory]);

  // Load history on mount
  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleUploadSuccess = (jobId: string) => {
    setActiveJobId(jobId);
  };

  const handleClearActiveJob = () => {
    setActiveJobId(null);
    setActiveJob(null);
    setSpawnNameOverride('');
  };

  const handleClearHistory = async () => {
    setShowClearModal(false);
    try {
      const res = await fetch('http://localhost:3000/api/jobs', {
        method: 'DELETE',
      });
      if (res.ok) {
        fetchHistory();
        handleClearActiveJob();
      } else {
        alert('Failed to clear history');
      }
    } catch (err) {
      console.error('Failed to clear history:', err);
      alert('Error connecting to server');
    }
  };

  const formatSize = (bytes: number) => {
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const timeAgo = (timestamp: number) => {
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    if (seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    return `${hours}h ago`;
  };

  return (
    <div className="min-h-screen pb-16 px-4 md:px-8 max-w-7xl mx-auto flex flex-col justify-start">
      
      {/* Premium Gradient Header */}
      <header className="py-8 flex flex-col md:flex-row justify-between items-start md:items-center border-b border-slate-800/80 mb-10 gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-tr from-accentViolet to-accentCyan rounded-2xl shadow-glow relative animate-float">
            <Car className="w-6 h-6 text-white" />
            <div className="absolute inset-0 bg-white/20 rounded-2xl blur-sm opacity-50"></div>
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold tracking-wider text-white flex items-center gap-2">
              FiveM <span className="bg-clip-text text-transparent bg-gradient-to-r from-accentViolet to-accentCyan">Vehicle Converter</span>
            </h1>
            <p className="text-xs text-gray-500 font-medium tracking-wide">Automated Asset Unpacker, Manifest Generator, and Texture Budget Optimizer</p>
          </div>
        </div>

        {/* Global Stats bar */}
        <div className="flex gap-6 text-xs bg-slate-950/40 border border-slate-900 px-5 py-3 rounded-2xl">
          <div className="text-center">
            <span className="text-gray-500 font-semibold block uppercase text-[10px]">Ready Packages</span>
            <span className="text-sm font-bold text-accentCyan font-mono">
              {jobHistory.filter(j => j.status === 'completed').length}
            </span>
          </div>
          <div className="w-[1px] bg-slate-800 self-stretch"></div>
          <div className="text-center">
            <span className="text-gray-500 font-semibold block uppercase text-[10px]">Optimized Space</span>
            <span className="text-sm font-bold text-emerald-400 font-mono">
              {formatSize(
                jobHistory.reduce((acc, job) => {
                  if (job.stats?.optimizedSize) {
                    return acc + (job.stats.originalSize - job.stats.optimizedSize);
                  }
                  return acc;
                }, 0)
              )}
            </span>
          </div>
        </div>
      </header>

      {/* Main Grid Split */}
      <main className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column: Upload / Settings */}
        <div className="lg:col-span-7 space-y-8">
          
          {/* File Dropzone */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-gray-300 tracking-wide uppercase px-1">Upload Modpack</h3>
            <Dropzone
              onUploadSuccess={handleUploadSuccess}
              spawnNameOverride={spawnNameOverride}
              textureBudgetOptimization={textureBudgetOptimization}
              maxTextureResolution={maxTextureResolution}
            />
          </div>

          {/* Options Card */}
          <OptionsPanel
            spawnNameOverride={spawnNameOverride}
            setSpawnNameOverride={setSpawnNameOverride}
            textureBudgetOptimization={textureBudgetOptimization}
            setTextureBudgetOptimization={setTextureBudgetOptimization}
            maxTextureResolution={maxTextureResolution}
            setMaxTextureResolution={setMaxTextureResolution}
          />
        </div>

        {/* Right Column: Processing Status / History */}
        <div className="lg:col-span-5 space-y-8">
          
          {/* Active Job Stepper */}
          {activeJob ? (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-gray-300 tracking-wide uppercase px-1">Active Pipeline</h3>
              <JobStatus job={activeJob} onClear={handleClearActiveJob} />
            </div>
          ) : (
            <div className="glass-panel border-dashed border border-slate-800 rounded-3xl p-6 text-center text-gray-500 min-h-[160px] flex flex-col items-center justify-center gap-2">
              <RefreshCw className="w-8 h-8 text-slate-700 animate-pulse" />
              <p className="text-xs font-semibold">No active conversion jobs running</p>
              <p className="text-[10px] text-slate-600">Drag and drop a file on the left to start the pipeline</p>
            </div>
          )}

          {/* Jobs History list */}
          <div className="space-y-3">
            <div className="flex justify-between items-center px-1">
              <h3 className="text-sm font-bold text-gray-300 tracking-wide uppercase flex items-center gap-2">
                <History className="w-4 h-4 text-gray-500" />
                Conversion History
              </h3>
              <div className="flex gap-3">
                <button 
                  onClick={() => setShowClearModal(true)}
                  className="text-[10px] text-red-400/80 hover:text-red-400 transition-colors font-semibold"
                >
                  Clear
                </button>
                <button 
                  onClick={fetchHistory}
                  className="text-[10px] text-gray-500 hover:text-accentCyan transition-colors font-semibold"
                >
                  Refresh
                </button>
              </div>
            </div>
            
            <div className="glass-panel rounded-3xl p-4 shadow-glow max-h-[360px] overflow-y-auto space-y-3">
              {jobHistory.length === 0 ? (
                <p className="text-xs text-gray-600 text-center py-10 font-semibold">No previous conversions found</p>
              ) : (
                jobHistory.map((job) => (
                  <div key={job.id} className="bg-slate-950/70 border border-slate-900 p-4 rounded-2xl flex flex-col gap-3 hover:border-slate-800/80 transition-colors">
                    
                    {/* Header line */}
                    <div className="flex justify-between items-start gap-4">
                      <div className="min-w-0 flex-1">
                        <span className="text-[9px] font-mono text-gray-600 block leading-none mb-1">
                          {timeAgo(job.createdAt)}
                        </span>
                        <h4 className="text-xs font-bold text-white truncate max-w-[200px]" title={job.filename}>
                          {job.filename}
                        </h4>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${
                        job.status === 'completed' 
                          ? 'bg-emerald-950/40 border border-emerald-900/40 text-emerald-400' 
                          : job.status === 'failed'
                          ? 'bg-red-950/40 border border-red-900/40 text-red-400'
                          : 'bg-accentCyan/10 border border-accentCyan/20 text-accentCyan'
                      }`}>
                        {job.status}
                      </span>
                    </div>

                    {/* Footer stats / download */}
                    <div className="flex justify-between items-center text-[10px] border-t border-slate-900/60 pt-2">
                      <div className="flex gap-4">
                        {job.stats?.spawnName && (
                          <div>
                            <span className="text-gray-500 font-semibold block text-[8px] uppercase">Spawn Code</span>
                            <span className="font-mono text-accentCyan font-semibold">{job.stats.spawnName}</span>
                          </div>
                        )}
                        {job.stats?.optimizedSize && (
                          <div>
                            <span className="text-gray-500 font-semibold block text-[8px] uppercase">Size</span>
                            <span className="text-gray-400 font-semibold">{formatSize(job.stats.optimizedSize)}</span>
                          </div>
                        )}
                      </div>

                      {job.status === 'completed' && job.downloadUrl && (
                        <a
                          href={`http://localhost:3000${job.downloadUrl}`}
                          download
                          className="flex items-center gap-1.5 bg-accentCyan/10 hover:bg-accentCyan/25 border border-accentCyan/20 hover:border-accentCyan/40 text-accentCyan font-bold px-3 py-1.5 rounded-lg transition-all"
                        >
                          <HardDrive className="w-3 h-3" />
                          <span>Get Zip</span>
                        </a>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Clear History Confirmation Modal */}
      {showClearModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
          <div className="glass-panel-heavy max-w-sm w-full p-6 rounded-3xl shadow-glow border border-slate-900 animate-float space-y-6">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-2xl flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-white tracking-wide">Clear History</h3>
                <p className="text-[11px] text-gray-400 leading-relaxed">
                  Are you sure you want to permanently clear the conversion history? This will delete all uploaded files and built FiveM packages from the server.
                </p>
              </div>
            </div>
            
            <div className="flex justify-end gap-3 border-t border-slate-900 pt-4">
              <button
                onClick={() => setShowClearModal(false)}
                className="px-4 py-2 bg-slate-950 hover:bg-slate-900 border border-slate-900 text-[10px] font-semibold rounded-xl text-gray-400 hover:text-gray-200 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleClearHistory}
                className="px-4 py-2 bg-red-500/10 hover:bg-red-500/25 border border-red-500/20 text-red-400 text-[10px] font-semibold rounded-xl transition-all cursor-pointer"
              >
                Confirm Clear
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
