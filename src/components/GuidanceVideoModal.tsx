import React, { useEffect, useState } from 'react';
import { PlayCircle, Video, ExternalLink } from 'lucide-react';
import { useStore } from '../store';
import { parseEmbedVideoUrl } from '../utils';
import { Modal, btnPrimary, btnSecondary } from './UI';

export const GuidanceVideoPlayer: React.FC = () => {
  const { state, resolveGuidanceVideoUrl } = useStore();
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);

  const rawUrl = state.settings.guidanceVideoUrl || '';
  const hasFile = Boolean(state.settings.guidanceVideoHasFile);
  const parsed = parseEmbedVideoUrl(rawUrl);

  useEffect(() => {
    let active = true;
    if (hasFile) {
      void resolveGuidanceVideoUrl().then((url) => {
        if (active) setUploadedUrl(url);
      });
    } else {
      setUploadedUrl(null);
    }
    return () => {
      active = false;
    };
  }, [hasFile, resolveGuidanceVideoUrl]);

  if (uploadedUrl) {
    return (
      <video
        src={uploadedUrl}
        controls
        className="w-full rounded-xl bg-slate-950 aspect-video"
      >
        Your browser does not support video playback.
      </video>
    );
  }

  if (parsed.kind === 'direct') {
    return (
      <video src={parsed.src} controls className="w-full rounded-xl bg-slate-950 aspect-video" />
    );
  }

  if (parsed.kind === 'embed') {
    return (
      <div className="space-y-2">
        <iframe
          src={parsed.src}
          title={state.settings.guidanceVideoTitle || 'Guidance Video'}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="w-full rounded-xl aspect-video border border-slate-200 bg-slate-950"
        />
        <a
          href={rawUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:underline"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Open video in new tab
        </a>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-slate-50 border border-dashed border-slate-300 p-8 sm:p-10 text-center space-y-3">
      <div className="w-14 h-14 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center mx-auto">
        <Video className="w-7 h-7" />
      </div>
      <h3 className="font-bold text-slate-900 text-base">
        No custom guidance video uploaded yet
      </h3>
      <p className="text-sm text-slate-600 max-w-md mx-auto">
        Clinic Admins and Super Admins can add a YouTube/Vimeo link or upload an MP4/WebM training video from <strong>Settings → Guidance Video</strong>.
      </p>
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-mono text-slate-600">
        <PlayCircle className="w-3.5 h-3.5 text-teal-700" />
        Demo sample URL: https://www.youtube.com/watch?v=aqz-KE-bpKQ
      </div>
    </div>
  );
};

export const GuidanceVideoModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { state, markGuidanceSeen } = useStore();

  const handleClose = () => {
    void markGuidanceSeen();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={state.settings.guidanceVideoTitle || 'Getting Started with MediSaaS'}
      subtitle="Quick walkthrough for receptionists, doctors, and clinic admins."
      size="lg"
    >
      <div className="space-y-4">
        <GuidanceVideoPlayer />
        <div className="flex flex-col sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-100">
          <button type="button" onClick={handleClose} className={btnSecondary}>
            Skip for now
          </button>
          <button type="button" onClick={handleClose} className={btnPrimary}>
            Got it, Continue to Dashboard
          </button>
        </div>
      </div>
    </Modal>
  );
};
