import React, { useState, useMemo, useRef } from 'react';
import {
  FileText,
  Image as ImageIcon,
  Upload,
  Camera,
  Eye,
  Download,
  Trash2,
  FolderOpen,
  X,
} from 'lucide-react';
import { useStore } from '../store';
import { FileCategory, PatientFile } from '../types';
import { formatFileSize } from '../fileDb';
import { formatShortDate, todayISO } from '../utils';
import {
  EmptyState,
  FormField,
  Modal,
  btnPrimary,
  btnSecondary,
  inputClass,
} from './UI';

const CATEGORIES: FileCategory[] = ['Prescription', 'Lab Report', 'X-Ray-Scan', 'CNIC-ID', 'Other'];
const ALLOWED_MIME = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
const MAX_BYTES = 10 * 1024 * 1024;

export const PatientDocuments: React.FC<{ patientId: string; patientName: string }> = ({
  patientId,
  patientName,
}) => {
  const { state, dataMode, uploadPatientFile, deletePatientFile, resolveFileUrl, showToast } =
    useStore();

  const canDelete =
    state.currentUser?.role === 'super_admin' ||
    state.currentUser?.role === 'admin' ||
    state.currentUser?.role === 'doctor';

  const patientFiles = useMemo(
    () =>
      state.files
        .filter((f) => f.patientId === patientId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [state.files, patientId]
  );

  const [uploadOpen, setUploadOpen] = useState(false);
  const [category, setCategory] = useState<FileCategory>('Lab Report');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayISO());
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  const [previewFile, setPreviewFile] = useState<PatientFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const validateAndSetFile = (file: File | undefined) => {
    setError('');
    if (!file) return;
    if (!ALLOWED_MIME.has(file.type)) {
      const msg = 'Invalid file type. Please upload PDF, JPG, PNG, or WebP.';
      setError(msg);
      showToast(msg, 'error');
      return;
    }
    if (file.size > MAX_BYTES) {
      const msg = 'File is too large. Maximum allowed size is 10 MB.';
      setError(msg);
      showToast(msg, 'error');
      return;
    }
    setSelectedFile(file);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    }
    if (!uploadOpen) setUploadOpen(true);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selectedFile) {
      setError('Please select a document or photo first.');
      return;
    }
    if (!title.trim()) {
      setError('Please enter a short document title.');
      return;
    }
    setUploading(true);
    const res = await uploadPatientFile({
      patientId,
      category,
      title: title.trim(),
      date,
      file: selectedFile,
    });
    setUploading(false);
    if (!res.ok) {
      setError(res.error || 'Upload failed.');
      return;
    }
    setSelectedFile(null);
    setTitle('');
    setCategory('Lab Report');
    setDate(todayISO());
    setUploadOpen(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };

  const handlePreview = async (file: PatientFile) => {
    const url = await resolveFileUrl(file, true);
    if (!url) {
      showToast('File preview is not available in this session.', 'error');
      return;
    }
    setPreviewFile(file);
    setPreviewUrl(url);
  };

  const handleDownload = async (file: PatientFile) => {
    const url = await resolveFileUrl(file, false);
    if (!url) {
      showToast('File is not available for download.', 'error');
      return;
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = file.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const getIcon = (contentType: string) => {
    if (contentType === 'application/pdf') {
      return <FileText className="w-5 h-5 text-rose-600 shrink-0" />;
    }
    return <ImageIcon className="w-5 h-5 text-teal-700 shrink-0" />;
  };

  const isPreviewImage =
    previewFile &&
    (previewFile.contentType.startsWith('image/') ||
      (previewUrl && previewUrl.startsWith('data:image/')));

  return (
    <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      {/* Hidden direct inputs for quick mobile camera/file upload */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => validateAndSetFile(e.target.files?.[0])}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
        <div>
          <h2 className="text-base font-bold text-slate-900">Documents & Files</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {patientFiles.length} file{patientFiles.length === 1 ? '' : 's'} · PDF, JPG, PNG, WebP (max 10 MB)
            {dataMode !== 'api' && ' · Demo data'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className={`${btnSecondary} sm:hidden flex-1`}
          >
            <Camera className="w-4 h-4" />
            Take Photo
          </button>
          <button
            type="button"
            onClick={() => {
              setError('');
              setUploadOpen(true);
            }}
            className={`${btnPrimary} flex-1 sm:flex-initial`}
          >
            <Upload className="w-4 h-4" />
            Upload Document
          </button>
        </div>
      </div>

      {patientFiles.length === 0 ? (
        <EmptyState
          icon={<FolderOpen className="w-6 h-6" />}
          title="No documents uploaded"
          description="Upload prescriptions, lab reports, X-rays, or CNIC copies for this patient."
          action={
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className={btnSecondary}
            >
              Upload First File
            </button>
          }
        />
      ) : (
        <div className="divide-y divide-slate-100">
          {patientFiles.map((file) => (
            <div
              key={file.id}
              className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                  {getIcon(file.contentType)}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {file.title}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mt-0.5">
                    <span className="font-medium text-teal-800">{file.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{formatFileSize(file.size)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatShortDate(file.createdAt)}</span>
                    <span aria-hidden="true">·</span>
                    <span>By {file.uploadedBy}</span>
                    {file.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-700 font-medium">Demo</span>
                      </>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                    {file.fileName}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handlePreview(file)}
                  className={`${btnSecondary} px-3 flex-1 sm:flex-initial`}
                >
                  <Eye className="w-4 h-4" />
                  View
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownload(file)}
                  className={`${btnSecondary} px-3 flex-1 sm:flex-initial`}
                  aria-label={`Download ${file.title}`}
                >
                  <Download className="w-4 h-4" />
                  Download
                </button>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => void deletePatientFile(file.id)}
                    aria-label={`Delete ${file.title}`}
                    className="p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title={`Upload Document · ${patientName}`}
        subtitle="Accepted: PDF, JPG, PNG, WebP (up to 10 MB)."
      >
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-sm font-medium text-slate-700">
              Select file <span className="text-rose-600">*</span>
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => validateAndSetFile(e.target.files?.[0])}
              className="block w-full text-sm text-slate-600 file:mr-4 file:py-2.5 file:px-4 file:rounded-lg file:border file:border-slate-300 file:text-sm file:font-semibold file:bg-slate-50 file:text-slate-800 hover:file:bg-slate-100 cursor-pointer"
            />
            {selectedFile && (
              <div className="text-xs text-teal-800 font-medium">
                Selected: {selectedFile.name} ({formatFileSize(selectedFile.size)})
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Category" required>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as FileCategory)}
                className={inputClass}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </FormField>
            <FormField label="Document date" required>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputClass}
              />
            </FormField>
          </div>

          <FormField label="Title" required>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. CBC Lab Report"
              className={inputClass}
            />
          </FormField>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setUploadOpen(false)} className={btnSecondary}>
              Cancel
            </button>
            <button type="submit" disabled={uploading} className={btnPrimary}>
              <Upload className="w-4 h-4" />
              {uploading ? 'Uploading...' : 'Save Document'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Preview Modal */}
      {previewFile && previewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-[2px] no-print"
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewFile.title}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setPreviewFile(null);
              setPreviewUrl(null);
            }
          }}
        >
          <div className="w-full max-w-4xl max-h-[92vh] bg-white rounded-xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 shrink-0">
              <div className="min-w-0">
                <div className="font-bold text-slate-900 truncate">{previewFile.title}</div>
                <div className="text-xs text-slate-500">
                  {previewFile.category} · {formatFileSize(previewFile.size)} · {formatShortDate(previewFile.createdAt)}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleDownload(previewFile)}
                  className={btnSecondary}
                >
                  <Download className="w-4 h-4" />
                  <span className="hidden sm:inline">Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewFile(null);
                    setPreviewUrl(null);
                  }}
                  aria-label="Close preview"
                  className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-slate-100 p-4 flex items-center justify-center min-h-[320px]">
              {isPreviewImage ? (
                <img
                  src={previewUrl}
                  alt={previewFile.title}
                  className="max-w-full max-h-[75vh] object-contain rounded-lg shadow-sm bg-white"
                />
              ) : (
                <iframe
                  src={previewUrl}
                  title={previewFile.title}
                  className="w-full h-[72vh] rounded-lg border border-slate-200 bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
