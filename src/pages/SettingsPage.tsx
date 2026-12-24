import React, { useState, useEffect, useRef } from 'react';
import {
  Save,
  RotateCcw,
  Download,
  Users,
  ArrowRight,
  Upload,
  Trash2,
  PlayCircle,
  Video,
  Globe,
  Sparkles,
  Plus,
  ExternalLink,
  Image as ImageIcon,
  KeyRound,
  Copy,
  RefreshCw,
  CheckCircle2,
  Code2,
} from 'lucide-react';
import { useStore } from '../store';
import { navigate } from '../router';
import {
  ClinicFaq,
  ClinicGalleryItem,
  ClinicReview,
  ClinicService,
  PlanTier,
} from '../types';
import { generateId, isProPlan, slugifyClinicName, todayISO } from '../utils';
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
  const {
    state,
    dataMode,
    updateSettings,
    uploadPublicMedia,
    uploadGuidanceVideo,
    generateClinicApiKey,
    revokeClinicApiKey,
    updateApiSettings,
    resetDemoData,
    showToast,
  } = useStore();
  const s = state.settings;
  const isPro = isProPlan(s.plan);

  const [clinicName, setClinicName] = useState(s.clinicName);
  const [slug, setSlug] = useState(s.slug || slugifyClinicName(s.clinicName));
  const [logoInitials, setLogoInitials] = useState(s.logoInitials || 'SC');
  const [logoDataUrl, setLogoDataUrl] = useState(s.logoDataUrl || '');
  const [primaryColor, setPrimaryColor] = useState(s.primaryColor || '#0F766E');
  const [ownerName, setOwnerName] = useState(s.ownerName);
  const [email, setEmail] = useState(s.email);
  const [phone, setPhone] = useState(s.phone);
  const [whatsappNumber, setWhatsappNumber] = useState(s.whatsappNumber || '');
  const [address, setAddress] = useState(s.address);
  const [city, setCity] = useState(s.city);
  const [registrationNo, setRegistrationNo] = useState(s.registrationNo);
  const [plan, setPlan] = useState<PlanTier>(s.plan);
  const [tagline, setTagline] = useState(s.tagline || '');
  const [about, setAbout] = useState(s.about || '');
  const [mapsUrl, setMapsUrl] = useState(s.mapsUrl || '');
  const [customDomain, setCustomDomain] = useState(s.customDomain || '');
  const [websiteEnabled, setWebsiteEnabled] = useState(s.websiteEnabled !== false);
  const [coverImageUrl, setCoverImageUrl] = useState(s.coverImageUrl || '');
  const [gallery, setGallery] = useState<ClinicGalleryItem[]>(s.gallery || []);
  const [services, setServices] = useState<ClinicService[]>(s.services || []);
  const [faqs, setFaqs] = useState<ClinicFaq[]>(s.faqs || []);
  const [reviews, setReviews] = useState<ClinicReview[]>(s.reviews || []);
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
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [allowedOrigins, setAllowedOrigins] = useState(s.allowedOrigins || '');
  const [doctorCanEditFee, setDoctorCanEditFee] = useState(s.doctorCanEditFee !== false);
  const [newlyGeneratedKey, setNewlyGeneratedKey] = useState('');
  const [keyWorking, setKeyWorking] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [connResult, setConnResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setClinicName(s.clinicName);
    setSlug(s.slug || slugifyClinicName(s.clinicName));
    setLogoInitials(s.logoInitials || 'SC');
    setLogoDataUrl(s.logoDataUrl || '');
    setPrimaryColor(s.primaryColor || '#0F766E');
    setOwnerName(s.ownerName);
    setEmail(s.email);
    setPhone(s.phone);
    setWhatsappNumber(s.whatsappNumber || '');
    setAddress(s.address);
    setCity(s.city);
    setRegistrationNo(s.registrationNo);
    setPlan(s.plan);
    setTagline(s.tagline || '');
    setAbout(s.about || '');
    setMapsUrl(s.mapsUrl || '');
    setCustomDomain(s.customDomain || '');
    setWebsiteEnabled(s.websiteEnabled !== false);
    setCoverImageUrl(s.coverImageUrl || '');
    setGallery(s.gallery || []);
    setServices(s.services || []);
    setFaqs(s.faqs || []);
    setReviews(s.reviews || []);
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
    setAllowedOrigins(s.allowedOrigins || '');
    setDoctorCanEditFee(s.doctorCanEditFee !== false);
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

  const handleCoverUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingCover(true);
    const res = await uploadPublicMedia(file);
    setUploadingCover(false);
    if (!res.ok || !res.url) {
      showToast(res.error || 'Could not upload cover image.', 'error');
      return;
    }
    setCoverImageUrl(res.url);
    showToast('Cover photo uploaded — click Save Settings to publish');
    if (coverInputRef.current) coverInputRef.current.value = '';
  };

  const handleGalleryUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingGallery(true);
    const res = await uploadPublicMedia(file);
    setUploadingGallery(false);
    if (!res.ok || !res.url) {
      showToast(res.error || 'Could not upload gallery photo.', 'error');
      return;
    }
    setGallery((prev) => [
      ...prev,
      { id: generateId('gal'), url: res.url!, caption: file.name.replace(/\.[^.]+$/, '') },
    ]);
    showToast('Photo added to gallery — click Save Settings to publish');
    if (galleryInputRef.current) galleryInputRef.current.value = '';
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedInitials = (logoInitials.trim() || 'MS').slice(0, 3).toUpperCase();
    const cleanSlug = slugifyClinicName(slug || clinicName || s.clinicName);
    updateSettings({
      clinicName: clinicName.trim() || s.clinicName,
      slug: cleanSlug,
      logoInitials: cleanedInitials,
      logoDataUrl,
      primaryColor,
      ownerName: ownerName.trim() || s.ownerName,
      email: email.trim() || s.email,
      phone: phone.trim() || s.phone,
      whatsappNumber: whatsappNumber.trim(),
      address: address.trim(),
      city: city.trim(),
      registrationNo: registrationNo.trim(),
      plan: dataMode === 'api' ? s.plan : plan,
      tagline: tagline.trim(),
      about: about.trim(),
      mapsUrl: mapsUrl.trim(),
      customDomain: customDomain.trim(),
      websiteEnabled,
      coverImageUrl,
      gallery,
      services: services.filter((item) => item.name.trim()),
      faqs: faqs.filter((item) => item.q.trim() && item.a.trim()),
      reviews: reviews.filter(
        (item) => item.author.trim() && (item.comment || item.text || '').trim()
      ),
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
      allowedOrigins: allowedOrigins.trim(),
      doctorCanEditFee,
    });
  };

  const handleGenerateKey = async () => {
    setKeyWorking(true);
    const res = await generateClinicApiKey();
    setKeyWorking(false);
    if (!res.ok || !res.apiKey) {
      showToast(res.error || 'Could not generate API key.', 'error');
      return;
    }
    setNewlyGeneratedKey(res.apiKey);
    showToast('New API key generated — copy it now, it will only be shown once.');
  };

  const handleRevokeKey = async () => {
    setKeyWorking(true);
    const res = await revokeClinicApiKey();
    setKeyWorking(false);
    if (!res.ok) {
      showToast(res.error || 'Could not revoke API key.', 'error');
      return;
    }
    setNewlyGeneratedKey('');
    showToast('API key revoked');
  };

  const handleSaveApiConfig = async () => {
    setKeyWorking(true);
    const res = await updateApiSettings({
      allowedOrigins: allowedOrigins.trim(),
      doctorCanEditFee,
    });
    setKeyWorking(false);
    if (!res.ok) {
      showToast(res.error || 'Could not save API settings.', 'error');
      return;
    }
    showToast('API & doctor permissions saved');
  };

  const handleTestConnection = async () => {
    const activeSlug = slugifyClinicName(slug || clinicName || s.clinicName);
    setTestingConn(true);
    setConnResult(null);
    try {
      if (dataMode !== 'api') {
        setConnResult({
          ok: true,
          msg: `Offline preview ready for #/clinic/${activeSlug}. Deploy to Cloudflare to test live API.`,
        });
      } else {
        const headers: Record<string, string> = {};
        if (newlyGeneratedKey) headers['X-Api-Key'] = newlyGeneratedKey;
        const res = await fetch(`/api/public/clinic/${encodeURIComponent(activeSlug)}`, { headers });
        const data = (await res.json().catch(() => ({}))) as { error?: string; clinic?: { name?: string }; doctors?: unknown[] };
        if (res.ok) {
          setConnResult({
            ok: true,
            msg: `Connected! Found "${data.clinic?.name || activeSlug}" with ${Array.isArray(data.doctors) ? data.doctors.length : 0} public doctor(s).`,
          });
        } else {
          setConnResult({ ok: false, msg: data.error || `HTTP ${res.status} error.` });
        }
      }
    } catch {
      setConnResult({ ok: false, msg: 'Network error while testing public API endpoint.' });
    } finally {
      setTestingConn(false);
    }
  };

  const copyText = (text: string, label = 'Copied') => {
    navigator.clipboard?.writeText(text).then(
      () => showToast(label),
      () => showToast('Copy failed — please copy manually', 'error')
    );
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
                disabled={dataMode === 'api'}
                onChange={(e) => setPlan(e.target.value as PlanTier)}
                className={inputClass}
              >
                <option value="Starter">Starter (Rs 2,999/mo)</option>
                <option value="Growth">Growth (Rs 6,999/mo)</option>
                <option value="Pro">Pro (Rs 15,000/mo · AI Website)</option>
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

        {/* Public Clinic Website & AI Booking */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Public Clinic Website & AI Booking
                </h2>
                <p className="text-xs text-slate-500">
                  {isPro
                    ? 'Active on your Pro plan. Changes publish immediately to your patient website.'
                    : 'Pro plan exclusive feature — upgrade to launch your public AI clinic website.'}
                </p>
              </div>
            </div>
            {isPro && (
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => navigate(`/clinic/${slugifyClinicName(slug || clinicName)}`)}
                  className={btnSecondary}
                >
                  <ExternalLink className="w-4 h-4" />
                  Open Live Website
                </button>
              </div>
            )}
          </div>

          {!isPro ? (
            <div className="rounded-xl bg-slate-900 text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-300 uppercase tracking-wide">
                  <Sparkles className="w-3.5 h-3.5" />
                  Pro Plan Feature
                </div>
                <h3 className="text-lg font-bold">Upgrade to Pro for your AI clinic website</h3>
                <p className="text-sm text-slate-300 max-w-xl">
                  Give patients a mobile-ready clinic website, 24/7 AI Booking Assistant that issues real tokens into your queue, live token status tracker, and custom domain support for Rs 15,000/month.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/checkout?plan=Pro')}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-sm whitespace-nowrap shrink-0 cursor-pointer min-h-[46px]"
              >
                Upgrade to Pro
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-teal-50/70 border border-teal-200/80 px-4 py-3 text-sm">
                <div className="min-w-0">
                  <span className="text-teal-900 font-semibold">Live URL: </span>
                  <span className="font-mono text-teal-800 break-all">
                    #/clinic/{slugifyClinicName(slug || clinicName)}
                  </span>
                </div>
                <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-teal-900 shrink-0">
                  <input
                    type="checkbox"
                    checked={websiteEnabled}
                    onChange={(e) => setWebsiteEnabled(e.target.checked)}
                    className="w-4 h-4 accent-teal-700"
                  />
                  Website Live
                </label>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <FormField label="Website URL slug">
                  <input
                    type="text"
                    value={slug}
                    onChange={(e) => setSlug(slugifyClinicName(e.target.value))}
                    placeholder="shifa-care"
                    className={`${inputClass} font-mono`}
                  />
                </FormField>
                <FormField label="Custom domain (optional)">
                  <input
                    type="text"
                    value={customDomain}
                    onChange={(e) => setCustomDomain(e.target.value)}
                    placeholder="shifacare.pk"
                    className={`${inputClass} font-mono`}
                  />
                </FormField>
                <FormField label="WhatsApp number (with country code)">
                  <input
                    type="tel"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="923004411220"
                    className={`${inputClass} font-mono`}
                  />
                </FormField>
                <FormField label="Google Maps link (optional)">
                  <input
                    type="url"
                    value={mapsUrl}
                    onChange={(e) => setMapsUrl(e.target.value)}
                    placeholder="https://maps.google.com/?q=..."
                    className={inputClass}
                  />
                </FormField>
              </div>

              <FormField label="Hero tagline">
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="Trusted Family Medicine, Pediatrics & Diagnostics in your city."
                  className={inputClass}
                />
              </FormField>

              <FormField label="About the clinic">
                <textarea
                  rows={3}
                  value={about}
                  onChange={(e) => setAbout(e.target.value)}
                  placeholder="Tell patients about your specialists, diagnostics, and care philosophy..."
                  className={inputClass}
                />
              </FormField>

              {/* Cover Photo */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">Hero Cover Photo</div>
                    <p className="text-xs text-slate-500">JPG, PNG, or WebP (max 5 MB)</p>
                  </div>
                  <div>
                    <input
                      ref={coverInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => void handleCoverUpload(e.target.files?.[0])}
                    />
                    <button
                      type="button"
                      disabled={uploadingCover}
                      onClick={() => coverInputRef.current?.click()}
                      className={btnSecondary}
                    >
                      <Upload className="w-4 h-4" />
                      {uploadingCover ? 'Uploading...' : coverImageUrl ? 'Replace Cover' : 'Upload Cover'}
                    </button>
                  </div>
                </div>
                {coverImageUrl && (
                  <img
                    src={coverImageUrl}
                    alt="Clinic cover preview"
                    className="w-full h-40 object-cover rounded-lg border border-slate-200"
                    referrerPolicy="no-referrer"
                  />
                )}
              </div>

              {/* Gallery Photos */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">Gallery Pictures ({gallery.length})</div>
                    <p className="text-xs text-slate-500">Show your reception, consultation suites, and lab room.</p>
                  </div>
                  <div>
                    <input
                      ref={galleryInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => void handleGalleryUpload(e.target.files?.[0])}
                    />
                    <button
                      type="button"
                      disabled={uploadingGallery}
                      onClick={() => galleryInputRef.current?.click()}
                      className={btnSecondary}
                    >
                      <ImageIcon className="w-4 h-4" />
                      {uploadingGallery ? 'Uploading...' : 'Add Gallery Photo'}
                    </button>
                  </div>
                </div>
                {gallery.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {gallery.map((item, idx) => (
                      <div key={item.id} className="rounded-lg border border-slate-200 p-2.5 space-y-2 bg-slate-50">
                        <img
                          src={item.url}
                          alt={item.caption || 'Gallery photo'}
                          className="w-full h-28 object-cover rounded-md"
                          referrerPolicy="no-referrer"
                        />
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={item.caption}
                            onChange={(e) =>
                              setGallery((prev) =>
                                prev.map((g, i) => (i === idx ? { ...g, caption: e.target.value } : g))
                              )
                            }
                            placeholder="Photo caption"
                            className={`${inputClass} py-1.5 text-xs min-h-[36px]`}
                          />
                          <button
                            type="button"
                            onClick={() => setGallery((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                            aria-label="Remove gallery photo"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Services CRUD */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">Services & Fees ({services.length})</div>
                    <p className="text-xs text-slate-500">Shown on your website and selectable in the AI Booking Assistant.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setServices((prev) => [
                        ...prev,
                        { id: generateId('svc'), name: '', pricePkr: 2000, duration: '20 mins', description: '' },
                      ])
                    }
                    className={btnSecondary}
                  >
                    <Plus className="w-4 h-4" />
                    Add Service
                  </button>
                </div>
                <div className="space-y-2.5">
                  {services.map((svc, idx) => (
                    <div key={svc.id} className="rounded-lg border border-slate-200 p-3 bg-slate-50 space-y-2">
                      <div className="grid sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          value={svc.name}
                          onChange={(e) =>
                            setServices((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                            )
                          }
                          placeholder="Service name (e.g. ECG & Consultation)"
                          className={`${inputClass} sm:col-span-6`}
                        />
                        <input
                          type="number"
                          min={0}
                          value={svc.pricePkr}
                          onChange={(e) =>
                            setServices((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, pricePkr: Math.max(0, Number(e.target.value) || 0) } : item
                              )
                            )
                          }
                          placeholder="PKR"
                          className={`${inputClass} font-mono sm:col-span-3`}
                        />
                        <div className="flex gap-2 sm:col-span-3">
                          <input
                            type="text"
                            value={svc.duration}
                            onChange={(e) =>
                              setServices((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, duration: e.target.value } : item))
                              )
                            }
                            placeholder="20 mins"
                            className={inputClass}
                          />
                          <button
                            type="button"
                            onClick={() => setServices((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                            aria-label="Remove service"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={svc.description}
                        onChange={(e) =>
                          setServices((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, description: e.target.value } : item))
                          )
                        }
                        placeholder="Short patient-friendly description"
                        className={inputClass}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* FAQs */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-slate-900">Website FAQs ({faqs.length})</div>
                  <button
                    type="button"
                    onClick={() => setFaqs((prev) => [...prev, { id: generateId('faq'), q: '', a: '' }])}
                    className={btnSecondary}
                  >
                    <Plus className="w-4 h-4" />
                    Add FAQ
                  </button>
                </div>
                <div className="space-y-2.5">
                  {faqs.map((faq, idx) => (
                    <div key={faq.id} className="rounded-lg border border-slate-200 p-3 bg-slate-50 space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={faq.q}
                          onChange={(e) =>
                            setFaqs((prev) => prev.map((item, i) => (i === idx ? { ...item, q: e.target.value } : item)))
                          }
                          placeholder="Question"
                          className={inputClass}
                        />
                        <button
                          type="button"
                          onClick={() => setFaqs((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                          aria-label="Remove FAQ"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={faq.a}
                        onChange={(e) =>
                          setFaqs((prev) => prev.map((item, i) => (i === idx ? { ...item, a: e.target.value } : item)))
                        }
                        placeholder="Answer"
                        className={inputClass}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Reviews */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">Patient Reviews ({reviews.length})</div>
                    <p className="text-xs text-slate-500">Demo reviews are clearly labelled for visitors.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setReviews((prev) => [
                        ...prev,
                        { id: generateId('rev'), author: '', rating: 5, comment: '', date: 'Dec 2026' },
                      ])
                    }
                    className={btnSecondary}
                  >
                    <Plus className="w-4 h-4" />
                    Add Review
                  </button>
                </div>
                <div className="space-y-2.5">
                  {reviews.map((rev, idx) => (
                    <div key={rev.id} className="rounded-lg border border-slate-200 p-3 bg-slate-50 space-y-2">
                      <div className="grid sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          value={rev.author}
                          onChange={(e) =>
                            setReviews((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, author: e.target.value } : item))
                            )
                          }
                          placeholder="Patient name"
                          className={`${inputClass} sm:col-span-5`}
                        />
                        <select
                          value={rev.rating}
                          onChange={(e) =>
                            setReviews((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, rating: Number(e.target.value) } : item))
                            )
                          }
                          className={`${inputClass} sm:col-span-3`}
                        >
                          <option value={5}>5 Stars</option>
                          <option value={4}>4 Stars</option>
                          <option value={3}>3 Stars</option>
                        </select>
                        <div className="flex gap-2 sm:col-span-4">
                          <input
                            type="text"
                            value={rev.date}
                            onChange={(e) =>
                              setReviews((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, date: e.target.value } : item))
                              )
                            }
                            placeholder="Dec 2026"
                            className={inputClass}
                          />
                          <button
                            type="button"
                            onClick={() => setReviews((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                            aria-label="Remove review"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={rev.comment}
                        onChange={(e) =>
                          setReviews((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, comment: e.target.value } : item))
                          )
                        }
                        placeholder="Short review comment"
                        className={inputClass}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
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

      {/* External Website & API Connect */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-slate-900 text-teal-400 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">External Custom Website &amp; API Connect</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Connect your own domain or the standalone <span className="font-mono">clinic-website/</span> template using a clinic API key.
              </p>
            </div>
          </div>
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-md border shrink-0 w-fit ${
              s.hasApiKey
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}
          >
            {s.hasApiKey ? `Key Active (${s.apiKeyPrefix || 'ms_...'}...)` : 'No API Key Yet'}
          </span>
        </div>

        {/* One-time generated API key display */}
        {newlyGeneratedKey && (
          <div className="rounded-xl bg-amber-50 border-2 border-amber-300 p-4 space-y-2">
            <div className="text-xs font-bold text-amber-900 uppercase tracking-wide">
              Copy your API key now — shown only once
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <code className="flex-1 px-3 py-2 rounded-lg bg-white border border-amber-200 font-mono text-xs text-slate-900 break-all">
                {newlyGeneratedKey}
              </code>
              <button
                type="button"
                onClick={() => copyText(newlyGeneratedKey, 'API key copied')}
                className={btnPrimary}
              >
                <Copy className="w-4 h-4" />
                Copy Key
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={keyWorking}
            onClick={() => void handleGenerateKey()}
            className={btnPrimary}
          >
            <KeyRound className="w-4 h-4" />
            {s.hasApiKey ? 'Regenerate API Key' : 'Generate API Key'}
          </button>
          {s.hasApiKey && (
            <button
              type="button"
              disabled={keyWorking}
              onClick={() => void handleRevokeKey()}
              className={btnDanger}
            >
              <Trash2 className="w-4 h-4" />
              Revoke Key
            </button>
          )}
          <button
            type="button"
            disabled={testingConn}
            onClick={() => void handleTestConnection()}
            className={btnSecondary}
          >
            <RefreshCw className={`w-4 h-4 ${testingConn ? 'animate-spin' : ''}`} />
            Test Connection
          </button>
        </div>

        {connResult && (
          <div
            className={`px-3.5 py-2.5 rounded-lg text-sm flex items-center gap-2 border ${
              connResult.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{connResult.msg}</span>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <FormField label="Allowed Origins (CORS domains, comma-separated)">
            <input
              type="text"
              value={allowedOrigins}
              onChange={(e) => setAllowedOrigins(e.target.value)}
              placeholder="https://myclinic.pk, https://www.myclinic.pk"
              className={`${inputClass} font-mono text-xs`}
            />
          </FormField>
          <FormField label="Clinic Software Login Link">
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={`#/software/${slugifyClinicName(slug || clinicName)}/login`}
                className={`${inputClass} font-mono text-xs bg-slate-50`}
              />
              <button
                type="button"
                onClick={() =>
                  copyText(
                    `${window.location.origin}/#/software/${slugifyClinicName(slug || clinicName)}/login`,
                    'Software login link copied'
                  )
                }
                className={`${btnSecondary} px-3 shrink-0`}
                aria-label="Copy software login link"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
          </FormField>
        </div>

        <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <input
            type="checkbox"
            checked={doctorCanEditFee}
            onChange={(e) => setDoctorCanEditFee(e.target.checked)}
            className="w-4 h-4 accent-teal-700 mt-0.5"
          />
          <span>
            <strong className="text-slate-900">Allow doctors to edit their own consultation fee</strong>
            <span className="block text-xs text-slate-500">
              When unchecked, only Super Admin / Clinic Admin can change doctor fees.
            </span>
          </span>
        </label>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={keyWorking}
            onClick={() => void handleSaveApiConfig()}
            className={btnSecondary}
          >
            <Save className="w-4 h-4" />
            Save API &amp; Doctor Settings
          </button>
        </div>

        {/* Fetch Snippet */}
        <div className="rounded-xl bg-slate-900 text-slate-100 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-300">
              <Code2 className="w-4 h-4" />
              Quick Integration Snippet (fetch)
            </span>
            <button
              type="button"
              onClick={() =>
                copyText(
                  `const res = await fetch('${window.location.origin}/api/public/clinic/${slugifyClinicName(slug || clinicName)}', {\n  headers: { 'X-Api-Key': '${newlyGeneratedKey || 'YOUR_CLINIC_API_KEY'}' }\n});\nconst clinicData = await res.json();`,
                  'Code snippet copied'
                )
              }
              className="text-xs font-semibold text-teal-300 hover:text-white cursor-pointer"
            >
              Copy snippet
            </button>
          </div>
          <pre className="text-[11px] font-mono overflow-x-auto leading-relaxed text-slate-200">{`const res = await fetch('${typeof window !== 'undefined' ? window.location.origin : ''}/api/public/clinic/${slugifyClinicName(slug || clinicName)}', {
  headers: { 'X-Api-Key': '${newlyGeneratedKey || 'YOUR_CLINIC_API_KEY'}' }
});
const clinicData = await res.json();`}</pre>
          <p className="text-[11px] text-slate-400">
            Standalone React template included in <span className="font-mono text-slate-200">clinic-website/</span> — set <span className="font-mono text-slate-200">VITE_CLINIC_SLUG</span>, <span className="font-mono text-slate-200">VITE_API_BASE</span>, and optional <span className="font-mono text-slate-200">VITE_API_KEY</span>.
          </p>
        </div>
      </section>

      {/* User & Role Management Link */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Users className="w-5 h-5 text-teal-700 mt-0.5 shrink-0" />
          <div>
            <h2 className="text-base font-bold text-slate-900">Admins &amp; Users</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Manage Clinic Admins, Doctors with ERP login, and Receptionists in separate tabs.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate('/staff')}
          className={`${btnSecondary} w-full sm:w-auto`}
        >
          Manage Users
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
