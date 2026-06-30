import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { UploadCloud, AlertCircle, RefreshCw } from 'lucide-react';

interface DropzoneProps {
  onUploadSuccess: (jobId: string) => void;
  spawnNameOverride: string;
  textureBudgetOptimization: boolean;
  maxTextureResolution: number;
}

export const Dropzone: React.FC<DropzoneProps> = ({
  onUploadSuccess,
  spawnNameOverride,
  textureBudgetOptimization,
  maxTextureResolution,
}) => {
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      const file = acceptedFiles[0];
      if (!file) return;

      setUploading(true);
      setError(null);
      setUploadProgress(0);

      const formData = new FormData();
      formData.append('file', file);
      
      if (spawnNameOverride) {
        formData.append('spawnNameOverride', spawnNameOverride);
      }
      formData.append('textureBudgetOptimization', String(textureBudgetOptimization));
      formData.append('maxTextureResolution', String(maxTextureResolution));

      try {
        const xhr = new XMLHttpRequest();
        
        xhr.upload.addEventListener('progress', (e) => {
          if (e.lengthComputable) {
            const percentage = Math.round((e.loaded / e.total) * 100);
            setUploadProgress(percentage);
          }
        });

        xhr.addEventListener('load', () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const res = JSON.parse(xhr.responseText);
              onUploadSuccess(res.jobId);
            } catch (err) {
              setError('Failed to parse upload response');
            }
          } else {
            try {
              const res = JSON.parse(xhr.responseText);
              setError(res.error || 'Server rejected the file upload');
            } catch (err) {
              setError('Server returned an error status: ' + xhr.status);
            }
          }
          setUploading(false);
        });

        xhr.addEventListener('error', () => {
          setError('Network request failed');
          setUploading(false);
        });

        xhr.open('POST', 'http://localhost:3000/api/convert');
        xhr.send(formData);

      } catch (err: any) {
        setError(err.message || 'Something went wrong during file upload');
        setUploading(false);
      }
    },
    [onUploadSuccess, spawnNameOverride, textureBudgetOptimization, maxTextureResolution]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/zip': ['.zip'],
      'application/x-rar-compressed': ['.rar'],
      'application/x-rar': ['.rar'],
      'application/vnd.rar': ['.rar'],
      'application/octet-stream': ['.rpf', '.rar'],
    },
    maxFiles: 1,
    disabled: uploading,
  });

  return (
    <div className="space-y-4">
      <div
        {...getRootProps()}
        className={`glass-panel border-2 border-dashed rounded-3xl p-10 cursor-pointer text-center transition-all duration-300 relative flex flex-col items-center justify-center min-h-[260px] ${
          isDragActive
            ? 'border-accentCyan bg-accentCyan/5 shadow-glowHover scale-[1.01]'
            : 'border-slate-800 hover:border-accentCyan/40 hover:bg-slate-900/20 hover:shadow-glow'
        } ${uploading ? 'opacity-85 pointer-events-none' : ''}`}
      >
        <input {...getInputProps()} />

        {uploading ? (
          <div className="space-y-5 w-full max-w-sm">
            <RefreshCw className="w-12 h-12 text-accentCyan animate-spin mx-auto" />
            <div>
              <p className="text-gray-300 font-semibold mb-2 text-sm tracking-wide">
                Uploading vehicle mod... {uploadProgress}%
              </p>
              <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-900">
                <div
                  className="bg-gradient-to-r from-accentViolet to-accentCyan h-full rounded-full transition-all duration-300 shadow-glow"
                  style={{ width: `${uploadProgress}%` }}
                ></div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-4 bg-slate-950/60 rounded-full inline-block border border-slate-800 shadow-inner group">
              <UploadCloud className="w-10 h-10 text-gray-500 group-hover:text-accentCyan transition-colors duration-300" />
            </div>
            <div>
              <p className="text-gray-200 font-semibold mb-1.5 tracking-wide">
                {isDragActive ? 'Drop your file here' : 'Drag & drop GTA V vehicle mod'}
              </p>
              <p className="text-xs text-gray-500 max-w-xs mx-auto leading-normal">
                Upload single-player mod archives <span className="text-accentCyan">.zip</span>, <span className="text-accentCyan">.rar</span> or <span className="text-accentCyan">.rpf</span> (e.g. dlc.rpf)
              </p>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center gap-3 p-4 bg-red-950/30 border border-red-900/50 rounded-2xl text-red-400 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <p className="leading-snug">{error}</p>
        </div>
      )}
    </div>
  );
};
