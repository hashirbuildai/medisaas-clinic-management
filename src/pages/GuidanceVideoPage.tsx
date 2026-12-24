import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useStore } from '../store';
import { navigate } from '../router';
import { GuidanceVideoPlayer } from '../components/GuidanceVideoModal';
import { PageHeader, btnSecondary } from '../components/UI';

export const GuidanceVideoPage: React.FC = () => {
  const { state, markGuidanceSeen } = useStore();

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title={state.settings.guidanceVideoTitle || 'Guidance Video'}
        description={`Training walkthrough for ${state.settings.clinicName} staff and doctors`}
        actions={
          <button
            type="button"
            onClick={() => {
              void markGuidanceSeen();
              navigate('/dashboard');
            }}
            className={btnSecondary}
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Dashboard
          </button>
        }
      />
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-6">
        <GuidanceVideoPlayer />
      </div>
    </div>
  );
};
