import React, { useState, useEffect, useRef } from 'react';
import { Save, RotateCcw, Download, Users, ArrowRight, Upload, Trash2, PlayCircle, Video } from 'lucide-react';
import { useStore } from '../store';
import { navigate } from '../router';
import { PlanTier } from '../types';
import { todayISO } from '../utils';
import { fileToDataUrl } from '../fileDb';
import {
  FormField,
  Modal,
  PageHeader,
  btnDanger,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../components/UI';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const BRAND_COLORS = ['#0F766E', '#0369A1', '#1D4ED8', '#0F172A', '#047857', '#7C3AED'];

export const SettingsPage: React.FC<{ onOpenGuidance?: () => void }> = ({ onOpenGuidance }) => {
  const { state, dataMode, updateSettings, uploadGuidanceVideo, resetDemoData, showToast } = useStore();
  const s = state.settings;

  const [clinicName, setClinicName] = useState(s.clinicName);
  const [logoInitials, setLogoInitials] = useState(s.logoInitials || 'SC');
  const [logoDataUrl, setLogoDataUrl] = useState(s.logoDataUrl || '');
  const [primaryColor, setPrimaryColor] = useState(s.primaryColor || '#0F766E');
  const [ownerName, setOwnerName] = useState(s.ownerName);
  const [email, setEmail] = useState(s.email);
  const [phone, setPhone] = useState(s.phone);
  const [address, setAddress] = useState(s.address);
  const [city, setCity] = useState(s.city);
  const [registrationNo, setRegistrationNo] = useState(s.registrationNo);
  const [plan, setPlan] = useState<PlanTier>(s.plan);
  const [openTime, setOpenTime] = useState(s.openTime);
  const [closeTime, setCloseTime] = useState(s.closeTime);
  const [workingDays, setWorkingDays] = useState<string[]>(s.workingDays);
  const [defaultFee, setDefaultFee] = useState(String(s.defaultConsultationFee));
  const [followUpFee, setFollowUpFee] = useState(String(s.followUpFee));
  const [emergencyFee, setEmergencyFee] = useState(String(s.emergencyFee));
  const [taxPercent, setTaxPercent] = useState(String(s.taxPercent || 0));
  const [receiptFooter, setReceiptFooter] = useState(s.receiptFooter);
  const [guidanceVideoTitle, setGuidanceVideoTitle] = useState(
    s.guidanceVideoTitle || 'Getting Started with MediSaaS'
  );
  const [guidanceVideoUrl, setGuidanceVideoUrl] = useState(s.guidanceVideoUrl || '');
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setClinicName(s.clinicName);
    setLogoInitials(s.logoInitials || 'SC');
    setLogoDataUrl(s.logoDataUrl || '');
    setPrimaryColor(s.primaryColor || '#0F766E');
    setOwnerName(s.ownerName);
    setEmail(s.email);
    setPhone(s.phone);
    setAddress(s.address);
    setCity(s.city);
    setRegistrationNo(s.registrationNo);
    setPlan(s.plan);
    setOpenTime(s.openTime);
    setCloseTime(s.closeTime);
    setWorkingDays(s.workingDays);
    setDefaultFee(String(s.defaultConsultationFee));
    setFollowUpFee(String(s.followUpFee));
    setEmergencyFee(String(s.emergencyFee));
    setTaxPercent(String(s.taxPercent || 0));
    setReceiptFooter(s.receiptFooter);
    setGuidanceVideoTitle(s.guidanceVideoTitle || 'Getting Started with MediSaaS');
    setGuidanceVideoUrl(s.guidanceVideoUrl || '');
  }, [s]);

  const handleLogoUpload = async (file: File | undefined) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showToast('Logo must be a PNG, JPG, or WebP image.', 'error');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('Logo image must be under 2 MB.', 'error');
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setLogoDataUrl(dataUrl);
      updateSettings({ logoDataUrl: dataUrl });
    } catch {
      showToast('Could not read logo image.', 'error');
    }
  };

  const handleRemoveLogo = () => {
    setLogoDataUrl('');
    if (logoInputRef.current) logoInputRef.current.value = '';
    updateSettings({ logoDataUrl: '' });
  };

  const toggleDay = (day: string) => {
    setWorkingDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedInitials = (logoInitials.trim() || 'MS').slice(0, 3).toUpperCase();
    updateSettings({
      clinicName: clinicName.trim() || s.clinicName,
      logoInitials: cleanedInitials,
      logoDataUrl,
      primaryColor,
      ownerName: ownerName.trim() || s.ownerName,
      email: email.trim() || s.email,
      phone: phone.trim() || s.phone,
      address: address.trim(),
      city: city.trim(),
      registrationNo: registrationNo.trim(),
      plan,
      openTime,
      closeTime,
      workingDays,
      defaultConsultationFee: Math.max(0, Number(defaultFee) || 2000),
      followUpFee: Math.max(0, Number(followUpFee) || 1000),
      emergencyFee: Math.max(0, Number(emergencyFee) || 3500),
      taxPercent: Math.max(0, Math.min(50, Number(taxPercent) || 0)),
      receiptFooter: receiptFooter.trim(),
      guidanceVideoTitle: guidanceVideoTitle.trim() || 'Getting Started with MediSaaS',
      guidanceVideoUrl: guidanceVideoUrl.trim(),
    });
  };

  const handleVideoUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingVideo(true);
    const res = await uploadGuidanceVideo(
      guidanceVideoTitle.trim() || 'Getting Started with MediSaaS',
      file
    );
    setUploadingVideo(false);
    if (!res.ok && res.error) {
      showToast(res.error, 'error');
    }
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  const handleExportJSON = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      clinic: state.settings,
      patients: state.patients,
      doctors: state.doctors,
      appointments: state.appointments,
      prescriptions: state.prescriptions,
      vitals: state.vitals,
      bills: state.bills,
      staff: state.staff,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medisaas-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Clinic backup downloaded (JSON)');
  };

  const handleExportCSV = () => {
    const header = ['MRN', 'Name', 'Age', 'Gender', 'Phone', 'Blood Group', 'City', 'Allergies', 'Chronic Conditions', 'Last Visit'];
    const escape = (val: string | number) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = state.patients.map((p) =>
      [p.mrn, p.name, p.age, p.gender, p.phone, p.bloodGroup, p.city, p.allergies, p.chronicConditions, p.lastVisit]
        .map(escape)
        .join(',')
    );
    const blob = new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medisaas-patients-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Patient list exported (CSV)');
  };

  const handleConfirmReset = () => {
    resetDemoData();
    setConfirmResetOpen(false);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Clinic Settings"
        description={
          dataMode === 'api'
            ? 'Connected to Cloudflare D1 · Manage profile, fees, tax, roles, and backups.'
            : 'Offline demo mode · Manage profile, fees, tax, roles, and backups.'
        }
      />

      <form onSubmit={handleSave} className="space-y-5">
        {/* Clinic Profile & Logo */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3.5">
              {logoDataUrl ? (
                <img
                  src={logoDataUrl}
                  alt="Clinic logo"
                  className="w-14 h-14 rounded-xl object-contain border border-slate-200 bg-white p-1 shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-teal-700 text-white font-display font-extrabold text-lg flex items-center justify-center shrink-0">
                  {(logoInitials.trim() || 'MS').slice(0, 3).toUpperCase()}
                </div>
              )}
              <div>
                <h2 className="text-base font-bold text-slate-900">Clinic Profile & Logo</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Shows in sidebar, top bar, and printed receipts (PNG, JPG, WebP, max 2 MB)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => void handleLogoUpload(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className={btnSecondary}
              >
                <Upload className="w-4 h-4" />
                {logoDataUrl ? 'Replace Logo' : 'Upload Logo'}
              </button>
              {logoDataUrl && (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className={btnDanger}
                >
                  <Trash2 className="w-4 h-4" />
                  Remove
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Clinic name" required>
              <input
                type="text"
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField label="Logo initials (up to 3 letters)">
              <input
                type="text"
                maxLength={3}
                value={logoInitials}
                onChange={(e) => setLogoInitials(e.target.value.toUpperCase())}
                placeholder="SC"
                className={`${inputClass} font-mono uppercase`}
              />
            </FormField>
            <FormField label="Owner / Administrator">
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField label="Email">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField label="Phone">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </FormField>
            <FormField label="City">
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField label="Street address">
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField label="Healthcare Reg. No.">
              <input
                type="text"
                value={registrationNo}
                onChange={(e) => setRegistrationNo(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </FormField>
            <FormField label="Subscription plan">
              <select
                value={plan}
                onChange={(e) => setPlan(e.target.value as PlanTier)}
                className={inputClass}
              >
                <option value="Starter">Starter</option>
                <option value="Growth">Growth</option>
                <option value="Pro">Pro</option>
              </select>
            </FormField>
            <FormField label="Primary brand color">
              <div className="flex items-center gap-2 pt-1.5">
                {BRAND_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setPrimaryColor(hex)}
                    className={`w-9 h-9 rounded-lg border-2 cursor-pointer transition-transform ${
                      primaryColor === hex ? 'border-slate-900 scale-105' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Select brand color ${hex}`}
                  />
                ))}
              </div>
            </FormField>
          </div>
        </section>

        {/* Guidance Video Configuration */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                <Video className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">Guidance Video</h2>
                <p className="text-xs text-slate-500">
                  Shown after first login and via the permanent topbar button for all staff roles.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => (onOpenGuidance ? onOpenGuidance() : navigate('/guidance'))}
              className={btnSecondary}
            >
              <PlayCircle className="w-4 h-4" />
              Preview Video
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <FormField label="Video title">
              <input
                type="text"
                value={guidanceVideoTitle}
                onChange={(e) => setGuidanceVideoTitle(e.target.value)}
                placeholder="Getting Started with MediSaaS"
                className={inputClass}
              />
            </FormField>
            <FormField label="YouTube / Vimeo embed URL">
              <input
                type="url"
                value={guidanceVideoUrl}
                onChange={(e) => setGuidanceVideoUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/webm"
              className="hidden"
              onChange={(e) => void handleVideoUpload(e.target.files?.[0])}
            />
            <button
              type="button"
              disabled={uploadingVideo}
              onClick={() => videoInputRef.current?.click()}
              className={btnSecondary}
            >
              <Upload className="w-4 h-4" />
              {uploadingVideo ? 'Uploading Video...' : 'Or Upload MP4/WebM (max 18 MB)'}
            </button>
            {s.guidanceVideoHasFile && (
              <span className="text-xs font-medium text-emerald-700">
                Uploaded training video active ({dataMode === 'api' ? 'KV/R2' : 'Demo IndexedDB'})
              </span>
            )}
          </div>
        </section>

        {/* Timings, Fees & Tax */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Timings, Fees & Tax</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Opening time">
              <input
                type="time"
                value={openTime}
                onChange={(e) => setOpenTime(e.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField label="Closing time">
              <input
                type="time"
                value={closeTime}
                onChange={(e) => setCloseTime(e.target.value)}
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">Working days</label>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((d) => {
                const active = workingDays.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className={`px-3.5 py-2 rounded-lg text-sm font-semibold border cursor-pointer min-h-[44px] ${
                      active
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            <FormField label="Default fee (PKR)">
              <input
                type="number"
                min={0}
                value={defaultFee}
                onChange={(e) => setDefaultFee(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </FormField>
            <FormField label="Follow-up fee (PKR)">
              <input
                type="number"
                min={0}
                value={followUpFee}
                onChange={(e) => setFollowUpFee(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </FormField>
            <FormField label="Emergency fee (PKR)">
              <input
                type="number"
                min={0}
                value={emergencyFee}
                onChange={(e) => setEmergencyFee(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </FormField>
            <FormField label="Tax % (on bills)">
              <input
                type="number"
                min={0}
                max={50}
                step="0.5"
                value={taxPercent}
                onChange={(e) => setTaxPercent(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </FormField>
          </div>

          <FormField label="Receipt footer note">
            <textarea
              rows={2}
              value={receiptFooter}
              onChange={(e) => setReceiptFooter(e.target.value)}
              className={inputClass}
            />
          </FormField>
        </section>

        <div className="flex justify-end">
          <button type="submit" className={`${btnPrimary} w-full sm:w-auto`}>
            <Save className="w-4 h-4" />
            Save Settings
          </button>
        </div>
      </form>

      {/* User & Role Management Link */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Users className="w-5 h-5 text-teal-700 mt-0.5 shrink-0" />
          <div>
            <h2 className="text-base font-bold text-slate-900">User & Role Management</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Add doctors, receptionists, or nurses, toggle active status, and review access permissions.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/staff')}
          className={`${btnSecondary} w-full sm:w-auto`}
        >
          Manage Staff
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>

      {/* Data Export */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Export Clinic Data</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Download your patient list as CSV for spreadsheets, or save a full clinic backup as JSON.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <button type="button" onClick={handleExportCSV} className={`${btnSecondary} w-full sm:w-auto`}>
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button type="button" onClick={handleExportJSON} className={`${btnSecondary} w-full sm:w-auto`}>
            <Download className="w-4 h-4" />
            Export JSON
          </button>
        </div>
      </section>

      {/* Demo Data Reset */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Reset Demo Data</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Restore all patients, doctors, appointments, bills, prescriptions, and staff back to the sample Pakistani clinic dataset.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmResetOpen(true)}
          className={`${btnDanger} w-full sm:w-auto`}
        >
          <RotateCcw className="w-4 h-4" />
          Reset Data
        </button>
      </section>

      <Modal
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        title="Reset all demo data?"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            This restores the default sample records in your browser storage.
          </p>
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmResetOpen(false)}
              className={`${btnSecondary} w-full sm:w-auto`}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmReset}
              className={`${btnDanger} w-full sm:w-auto`}
            >
              Confirm Reset
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
