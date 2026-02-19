'use client';

import { useState, useRef } from 'react';
import { Upload, X, FileVideo, CheckCircle2, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { getAccessToken } from '@/lib/utils/token';
import { API_BASE_URL } from '@/lib/api/api';
import { uploadLessonVideo } from '@/lib/api/lessons';

interface VideoUploadProps {
  /** First arg is video ID (R2) or video URL (local); second is display filename */
  onUploadComplete: (videoUrlOrId: string, filename: string) => void;
  accept?: string;
  maxSize?: number; // in bytes
}

export const VideoUpload = ({
  onUploadComplete,
  accept = 'video/*',
  maxSize = 500 * 1024 * 1024, // 500MB default
}: VideoUploadProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isCompleted, setIsCompleted] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const validateFile = (file: File) => {
    if (maxSize && file.size > maxSize) {
      setError(`File size exceeds 500MB`);
      return false;
    }
    if (!file.type.startsWith('video/')) {
      setError('Only video files are allowed');
      return false;
    }
    setError(null);
    return true;
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile && validateFile(droppedFile)) {
      setFile(droppedFile);
      startUpload(droppedFile);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile && validateFile(selectedFile)) {
      setFile(selectedFile);
      startUpload(selectedFile);
    }
  };

  const startUpload = async (fileToUpload: File) => {
    setUploading(true);
    setProgress(0);
    setError(null);
    setIsCompleted(false);

    try {
      const token = getAccessToken();
      if (!token) {
        throw new Error('Authentication required');
      }

      // 1. Try R2 via server-side upload (no CORS; backend uploads to R2)
      const formData = new FormData();
      formData.append('file', fileToUpload);
      const r2Res = await fetch(`${API_BASE_URL}/videos/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (r2Res.ok) {
        const { videoId } = (await r2Res.json()) as { videoId: string; key: string };
        setProgress(100);
        setIsCompleted(true);
        onUploadComplete(videoId, fileToUpload.name);
        toast.success('Video uploaded to Cloudflare R2');
        return;
      }

      // 2. Fallback: local upload (backend uploads/videos)
      const result = await uploadLessonVideo(fileToUpload);
      setProgress(100);
      setIsCompleted(true);
      onUploadComplete(result.url, result.filename);
      toast.success('Video uploaded successfully');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      setError(message);
      toast.error(message);
      setFile(null);
    } finally {
      setUploading(false);
    }
  };

  const reset = () => {
    setFile(null);
    setUploading(false);
    setProgress(0);
    setError(null);
    setIsCompleted(false);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="w-full">
      {!file ? (
        <div
          onClick={() => inputRef.current?.click()}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`
            border-2 border-dashed rounded-lg p-10 cursor-pointer
            flex flex-col items-center justify-center text-center
            transition-colors duration-200
            ${isDragging ? 'border-primary bg-primary/5' : 'border-gray-200 hover:border-primary/50 hover:bg-gray-50'}
            ${error ? 'border-red-300 bg-red-50' : ''}
          `}
        >
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            accept={accept}
            onChange={handleFileSelect}
          />
          <div className="bg-primary/10 p-3 rounded-full mb-4">
            <Upload className="w-6 h-6 text-primary" />
          </div>
          <p className="text-sm font-medium text-gray-700">
            Click to upload or drag and drop
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Video files up to 500MB (stored on Cloudflare R2)
          </p>
          {error && (
            <p className="text-xs text-red-500 mt-2 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" /> {error}
            </p>
          )}
        </div>
      ) : (
        <div className="border border-gray-200 rounded-lg p-4 bg-white shadow-sm">
          <div className="flex items-center gap-4">
            <div className="bg-blue-50 p-2 rounded-md">
              <FileVideo className="w-6 h-6 text-blue-500" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">
                {file.name}
              </p>
              <p className="text-xs text-gray-500">
                {(file.size / (1024 * 1024)).toFixed(2)} MB
              </p>
            </div>
            <div className="shrink-0">
              {isCompleted ? (
                <CheckCircle2 className="w-5 h-5 text-green-500" />
              ) : (
                !uploading && (
                  <button onClick={reset}>
                    <X className="w-5 h-5 text-gray-400 hover:text-gray-600" />
                  </button>
                )
              )}
            </div>
          </div>

          {(uploading || isCompleted) && (
            <div className="mt-4 space-y-2">
              <div className="flex justify-between text-xs text-gray-600">
                <span>{uploading ? 'Uploading...' : 'Completed'}</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${isCompleted ? 'bg-green-500' : 'bg-primary'}`}
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
