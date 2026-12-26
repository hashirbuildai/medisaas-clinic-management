import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ShieldCheck,
  Building2,
  ClipboardCheck,
  Eye,
  Download,
  Check,
  X,
  Plus,
  LogOut,
  Copy,
  MessageCircle,
  KeyRound,
  PauseCircle,
  PlayCircle,
  Ban,
  Trash2,
  Pencil,
  Upload,
  RefreshCw,
  Search,
  Users,
  UserCheck,
  CalendarClock,
  CheckCircle2,
  Video,
  Link2,
  Tags,
  Star,
  RotateCcw,
  Save,
  Database,
  AlertTriangle,
} from 'lucide-react';
import { useStore, IssuedCredentials } from '../store';
import { Globe, Sparkles } from 'lucide-react';
import {
  ClientClinic,
  DatabaseCounts,
  DemoCleanupResult,
  PlanConfig,
  PlanTier,
  SubscriptionRequest,
  SubscriptionRequestStatus,
} from '../types';
import {
  PLAN_CATALOG,
  computeExpiryDate,
  formatClinicStatusLabel,
  formatPKR,
  formatShortDate,
  generateTempPassword,
  isProPlan,
  normalizeClinicStatus,
  slugifyClinicName,
  todayISO,
} from '../utils';
import { fileToDataUrl } from '../fileDb';
import { navigate } from '../router';
import { FormField, Modal, btnDanger, btnPrimary, btnSecondary, inputClass } from '../components/UI';

const BRAND_COLORS = ['#0F766E', '#0369A1', '#1D4ED8', '#0F172A', '#047857', '#7C3AED'];

type PlatformTab = 'orders' | 'clinics' | 'create' | 'plans';
type ClinicFilter = 'default' | 'active' | 'hold' | 'banned' | 'removed';

function getWhatsAppUrl(phone: string, text: string): string {
  const digits = phone.replace(/[^0-9]/g, '').replace(/^0/, '92');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

function getMonthlyEquivalent(plan: PlanTier, plans: PlanConfig[]): number {
  const spec = plans.find((p) => p.id === plan || p.tier === plan) || PLAN_CATALOG.find((p) => p.tier === plan);
  return spec ? spec.monthlyPkr : 6999;
}

export const PlatformAdminPage: React.FC = () => {
  const {
    state,
    dataMode,
    login,
    demoLogin,
    logout,
    loadPlatformData,
    resolveScreenshotUrl,
    approveSubscriptionRequest,
    rejectSubscriptionRequest,
    deleteSubscriptionRequest,
    createClientClinic,
    updateClientClinic,
    setClinicStatus,
    deleteClientClinic,
    resetClinicSuperAdminPassword,
    generatePlatformClinicApiKey,
    updatePlatformClinicWebsiteApi,
    revokePlatformClinicApiKey,
    fetchSetupCounts,
    runDemoDataCleanup,
    updatePlans,
    showToast,
  } = useStore();

  const isPlatformAdmin = state.currentUser?.role === 'platform_admin';

  // Login form state
  const [loginId, setLoginId] = useState('');
  const [loginPw, setLoginPw] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Navigation & Filters
  const [tab, setTab] = useState<PlatformTab>('orders');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'All' | SubscriptionRequestStatus>('All');
  const [clinicSearch, setClinicSearch] = useState('');
  const [clinicFilter, setClinicFilter] = useState<ClinicFilter>('default');

  // Screenshot preview modal
  const [previewReq, setPreviewReq] = useState<SubscriptionRequest | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Approve order modal
  const [approveTarget, setApproveTarget] = useState<SubscriptionRequest | null>(null);
  // Delete order / request confirmation modal
  const [deleteReqTarget, setDeleteReqTarget] = useState<SubscriptionRequest | null>(null);
  const [deleteReqSaving, setDeleteReqSaving] = useState(false);
  const [deleteReqError, setDeleteReqError] = useState('');
  const [appClinicName, setAppClinicName] = useState('');
  const [appSlug, setAppSlug] = useState('');
  const [appOwnerName, setAppOwnerName] = useState('');
  const [appEmail, setAppEmail] = useState('');
  const [appPhone, setAppPhone] = useState('');
  const [appCity, setAppCity] = useState('Lahore');
  const [appPlan, setAppPlan] = useState<PlanTier>('Growth');
  const [appPrimaryColor, setAppPrimaryColor] = useState('#0F766E');
  const [appLogoDataUrl, setAppLogoDataUrl] = useState('');
  const [appExpiresAt, setAppExpiresAt] = useState(() => computeExpiryDate('monthly'));
  const [appGuidanceUrl, setAppGuidanceUrl] = useState('');
  const [appUsername, setAppUsername] = useState('');
  const [appTempPassword, setAppTempPassword] = useState('');
  const [appError, setAppError] = useState('');
  const [appSaving, setAppSaving] = useState(false);
  const appLogoRef = useRef<HTMLInputElement>(null);

  // Dedicated Create New Super Admin / Clinic tab form
  const [newClinicName, setNewClinicName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newOwnerName, setNewOwnerName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCity, setNewCity] = useState('Lahore');
  const [newPlan, setNewPlan] = useState<PlanTier>('Pro');
  const [newExpiresAt, setNewExpiresAt] = useState(() => computeExpiryDate('monthly'));
  const [newPrimaryColor, setNewPrimaryColor] = useState('#0F766E');
  const [newLogoDataUrl, setNewLogoDataUrl] = useState('');
  const [newGuidanceUrl, setNewGuidanceUrl] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newTempPassword, setNewTempPassword] = useState(() => generateTempPassword());
  const [newError, setNewError] = useState('');
  const [newSaving, setNewSaving] = useState(false);
  const [createdSuccess, setCreatedSuccess] = useState<IssuedCredentials | null>(null);
  const newLogoRef = useRef<HTMLInputElement>(null);

  // Edit clinic modal
  const [editTarget, setEditTarget] = useState<ClientClinic | null>(null);
  const [editName, setEditName] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [editOwner, setEditOwner] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editPlan, setEditPlan] = useState<PlanTier>('Growth');
  const [editCustomDomain, setEditCustomDomain] = useState('');
  const [editWebsiteEnabled, setEditWebsiteEnabled] = useState(true);
  const [editExpiresAt, setEditExpiresAt] = useState('');
  const [editColor, setEditColor] = useState('#0F766E');
  const [editLogo, setEditLogo] = useState('');
  const [editGuidanceUrl, setEditGuidanceUrl] = useState('');
  const [editError, setEditError] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const editLogoRef = useRef<HTMLInputElement>(null);

  // Remove (soft-delete) type-to-confirm modal
  const [removeTarget, setRemoveTarget] = useState<ClientClinic | null>(null);
  const [removeConfirmText, setRemoveConfirmText] = useState('');
  const [removing, setRemoving] = useState(false);

  // Ban confirmation modal
  const [banTarget, setBanTarget] = useState<ClientClinic | null>(null);

  // Reject order modal (with reason)
  const [rejectTarget, setRejectTarget] = useState<SubscriptionRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectSaving, setRejectSaving] = useState(false);

  // Ready-to-send credentials modal (for Approve & Password Reset)
  const [issuedModal, setIssuedModal] = useState<IssuedCredentials | null>(null);

  // Platform Website API modal state
  const [apiTarget, setApiTarget] = useState<ClientClinic | null>(null);
  const [apiSlug, setApiSlug] = useState('');
  const [apiAllowedOrigins, setApiAllowedOrigins] = useState('');
  const [apiCustomDomain, setApiCustomDomain] = useState('');
  const [apiWebsiteEnabled, setApiWebsiteEnabled] = useState(false);
  const [apiGeneratedKey, setApiGeneratedKey] = useState('');
  const [apiWorking, setApiWorking] = useState(false);
  const [apiError, setApiError] = useState('');

  // Demo Data Cleanup modal state
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [cleanupCounts, setCleanupCounts] = useState<DatabaseCounts | null>(null);
  const [cleanupCountsLoading, setCleanupCountsLoading] = useState(false);
  const [cleanupConfirmText, setCleanupConfirmText] = useState('');
  const [cleanupBusy, setCleanupBusy] = useState(false);
  const [cleanupError, setCleanupError] = useState('');
  const [cleanupResult, setCleanupResult] = useState<DemoCleanupResult | null>(null);

  // Editable Plans & Pricing draft state
  const [planDrafts, setPlanDrafts] = useState<PlanConfig[]>(() =>
    state.plans.map((p) => ({ ...p, features: [...p.features] }))
  );
  const [plansSaving, setPlansSaving] = useState(false);
  const [plansError, setPlansError] = useState('');

  useEffect(() => {
    setPlanDrafts(state.plans.map((p) => ({ ...p, features: [...p.features] })));
  }, [state.plans]);

  useEffect(() => {
    if (isPlatformAdmin && dataMode === 'api') {
      void loadPlatformData();
    }
  }, [isPlatformAdmin, dataMode, loadPlatformData]);

  // Platform Stats
  const stats = useMemo(() => {
    const totalOrders = state.subscriptionRequests.length;
    const pendingOrders = state.subscriptionRequests.filter((r) => r.status === 'Pending').length;
    const approvedOrdersTotal = state.subscriptionRequests
      .filter((r) => r.status === 'Approved')
      .reduce((sum, r) => sum + (Number(r.amountPkr) || 0), 0);

    const nonRemoved = state.clientClinics.filter(
      (c) => normalizeClinicStatus(c.status) !== 'removed'
    );
    const activeClinics = nonRemoved.filter(
      (c) => normalizeClinicStatus(c.status) === 'active'
    );
    const holdOrBannedCount = nonRemoved.filter((c) => {
      const s = normalizeClinicStatus(c.status);
      return s === 'hold' || s === 'banned';
    }).length;
    const monthlyRevenue = activeClinics.reduce(
      (sum, c) => sum + getMonthlyEquivalent(c.plan, state.plans),
      0
    );

    return {
      totalOrders,
      pendingOrders,
      approvedOrdersTotal,
      activeCount: activeClinics.length,
      nonRemovedCount: nonRemoved.length,
      holdOrBannedCount,
      monthlyRevenue,
    };
  }, [state.subscriptionRequests, state.clientClinics, state.plans]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return state.subscriptionRequests.filter((r) => {
      if (orderStatusFilter !== 'All' && r.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        r.referenceNo.toLowerCase().includes(q) ||
        r.clinicName.toLowerCase().includes(q) ||
        r.ownerName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.transactionId.toLowerCase().includes(q) ||
        r.city.toLowerCase().includes(q) ||
        r.paymentMethod.toLowerCase().includes(q)
      );
    });
  }, [state.subscriptionRequests, orderSearch, orderStatusFilter]);

  const filteredClinics = useMemo(() => {
    const q = clinicSearch.trim().toLowerCase();
    return state.clientClinics.filter((c) => {
      const st = normalizeClinicStatus(c.status);
      if (clinicFilter === 'default' && st === 'removed') return false;
      if (clinicFilter !== 'default' && st !== clinicFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.ownerName.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.superAdminUsername || '').toLowerCase().includes(q)
      );
    });
  }, [state.clientClinics, clinicSearch, clinicFilter]);

  const handlePlatformLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginErr('');
    setLoggingIn(true);
    const res = await login(loginId, loginPw);
    setLoggingIn(false);
    if (!res.ok) {
      setLoginErr(res.error || 'Login failed.');
      return;
    }
    if (res.user?.role !== 'platform_admin') {
      setLoginErr('Please use a Platform Admin account to open this console.');
    }
  };

  const getBaseUrl = () => window.location.origin;
  const getLoginLink = (slug?: string) =>
    `${getBaseUrl()}/software/${slug || 'shifa-care'}/login`;

  const buildShareMessage = (cred: IssuedCredentials) => {
    return [
      `Assalam-o-Alaikum ${cred.ownerName},`,
      ``,
      `Your MediSaaS clinic software for *${cred.clinicName}* (${cred.plan} Plan) is live!`,
      ``,
      `Software Login Link: ${getLoginLink(cred.slug)}`,
      `Username: ${cred.username}`,
      `Email: ${cred.email}`,
      `Temporary Password: ${cred.tempPassword}`,
      ``,
      `For security, you will be prompted to set your own username & strong password on your first login.`,
    ].join('\n');
  };

  const buildClinicLinkMessage = (clinic: ClientClinic) => {
    const slug = clinic.slug || slugifyClinicName(clinic.name);
    return [
      `Assalam-o-Alaikum ${clinic.ownerName},`,
      ``,
      `Here are your MediSaaS software details for *${clinic.name}* (${clinic.plan} Plan):`,
      `Software Login Link: ${getLoginLink(slug)}`,
      `Username: ${clinic.superAdminUsername || clinic.email}`,
      `Email: ${clinic.superAdminEmail || clinic.email}`,
      clinic.expiresAt ? `Renewal Date: ${formatShortDate(clinic.expiresAt)}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied to clipboard`);
    } catch {
      showToast('Copy failed — please select and copy manually', 'info');
    }
  };

  const validateAndReadLogo = async (
    file: File | undefined,
    onDone: (dataUrl: string) => void,
    onError: (msg: string) => void
  ) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      onError('Logo must be PNG, JPG, or WebP.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      onError('Logo must be under 2 MB.');
      return;
    }
    const url = await fileToDataUrl(file);
    onError('');
    onDone(url);
  };

  const openScreenshot = async (req: SubscriptionRequest) => {
    setPreviewReq(req);
    setPreviewUrl(null);
    const url = await resolveScreenshotUrl(req, false);
    setPreviewUrl(url);
  };

  const downloadScreenshot = async (req: SubscriptionRequest) => {
    const url = await resolveScreenshotUrl(req, true);
    if (!url) {
      showToast('No screenshot available to download.', 'error');
      return;
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = req.screenshotName || `${req.referenceNo}-proof.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast(`Downloading ${req.screenshotName || req.referenceNo}`);
  };

  const openApproveModal = (req: SubscriptionRequest) => {
    const slugUser = req.clinicName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.+|\.+$/g, '')
      .slice(0, 18);
    setApproveTarget(req);
    setAppClinicName(req.clinicName);
    setAppSlug(slugifyClinicName(req.clinicName));
    setAppOwnerName(req.ownerName);
    setAppEmail(req.email);
    setAppPhone(req.phone);
    setAppCity(req.city);
    setAppPlan(req.plan);
    setAppPrimaryColor('#0F766E');
    setAppLogoDataUrl('');
    setAppExpiresAt(computeExpiryDate('monthly'));
    setAppGuidanceUrl('');
    setAppUsername(`${slugUser || 'clinic'}.admin`);
    setAppTempPassword(generateTempPassword());
    setAppError('');
  };

  const handleApproveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approveTarget) return;
    setAppError('');
    if (!appClinicName.trim() || !appOwnerName.trim() || !appEmail.trim() || !appPhone.trim() || !appUsername.trim()) {
      setAppError('Please fill in all required clinic and Super Admin fields.');
      return;
    }
    setAppSaving(true);
    const res = await approveSubscriptionRequest(approveTarget.id, {
      clinicName: appClinicName,
      slug: slugifyClinicName(appSlug || appClinicName),
      ownerName: appOwnerName,
      email: appEmail,
      phone: appPhone,
      city: appCity,
      plan: appPlan,
      billingCycle: 'monthly',
      primaryColor: appPrimaryColor,
      logoDataUrl: appLogoDataUrl,
      websiteEnabled: false,
      guidanceVideoUrl: appGuidanceUrl.trim(),
      expiresAt: appExpiresAt,
      username: appUsername,
      tempPassword: appTempPassword,
    });
    setAppSaving(false);
    if (!res.ok || !res.credentials) {
      setAppError(res.error || 'Could not approve order.');
      return;
    }
    setApproveTarget(null);
    setIssuedModal(res.credentials);
  };

  const openCreateTab = () => {
    setCreatedSuccess(null);
    setNewError('');
    setTab('create');
  };

  const resetCreateForm = () => {
    setNewClinicName('');
    setNewSlug('');
    setNewOwnerName('');
    setNewEmail('');
    setNewPhone('');
    setNewCity('Lahore');
    setNewPlan('Pro');
    setNewExpiresAt(computeExpiryDate('monthly'));
    setNewPrimaryColor('#0F766E');
    setNewLogoDataUrl('');
    setNewGuidanceUrl('');
    setNewUsername('');
    setNewTempPassword(generateTempPassword());
    setNewError('');
    setCreatedSuccess(null);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewError('');
    if (!newClinicName.trim() || !newOwnerName.trim() || !newEmail.trim() || !newPhone.trim() || !newCity.trim()) {
      setNewError('Clinic name, owner, email, phone, and city are required.');
      return;
    }
    if (newUsername.trim().length < 4 || newTempPassword.length < 6) {
      setNewError('Super Admin username (4+ chars) and temporary password (6+ chars) are required.');
      return;
    }
    setNewSaving(true);
    const res = await createClientClinic({
      clinicName: newClinicName,
      slug: slugifyClinicName(newSlug || newClinicName),
      ownerName: newOwnerName,
      email: newEmail,
      phone: newPhone,
      city: newCity,
      plan: newPlan,
      billingCycle: 'monthly',
      primaryColor: newPrimaryColor,
      logoDataUrl: newLogoDataUrl,
      websiteEnabled: false,
      guidanceVideoUrl: newGuidanceUrl.trim(),
      expiresAt: newExpiresAt,
      username: newUsername,
      tempPassword: newTempPassword,
    });
    setNewSaving(false);
    if (!res.ok || !res.credentials) {
      setNewError(res.error || 'Could not provision clinic tenant.');
      return;
    }
    setCreatedSuccess(res.credentials);
  };

  const openEditModal = (clinic: ClientClinic) => {
    setEditTarget(clinic);
    setEditName(clinic.name);
    setEditSlug(clinic.slug || slugifyClinicName(clinic.name));
    setEditOwner(clinic.ownerName);
    setEditEmail(clinic.email);
    setEditPhone(clinic.phone);
    setEditCity(clinic.city);
    setEditPlan(clinic.plan);
    setEditCustomDomain(clinic.customDomain || '');
    setEditWebsiteEnabled(Boolean(clinic.websiteEnabled) && isProPlan(clinic.plan));
    setEditExpiresAt(clinic.expiresAt ? clinic.expiresAt.slice(0, 10) : computeExpiryDate('monthly'));
    setEditColor(clinic.primaryColor || '#0F766E');
    setEditLogo(clinic.logoDataUrl || '');
    setEditGuidanceUrl(clinic.guidanceVideoUrl || '');
    setEditError('');
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setEditError('');
    if (!editName.trim() || !editOwner.trim() || !editEmail.trim() || !editPhone.trim() || !editCity.trim()) {
      setEditError('Clinic name, owner, email, phone, and city are required.');
      return;
    }
    setEditSaving(true);
    const res = await updateClientClinic(editTarget.id, {
      name: editName,
      slug: slugifyClinicName(editSlug || editName),
      ownerName: editOwner,
      email: editEmail,
      phone: editPhone,
      city: editCity,
      plan: editPlan,
      billingCycle: 'monthly',
      primaryColor: editColor,
      logoDataUrl: editLogo,
      customDomain: editCustomDomain.trim(),
      websiteEnabled: isProPlan(editPlan) ? editWebsiteEnabled : false,
      guidanceVideoUrl: editGuidanceUrl.trim(),
      expiresAt: editExpiresAt,
    });
    setEditSaving(false);
    if (!res.ok) {
      setEditError(res.error || 'Could not update clinic.');
      return;
    }
    setEditTarget(null);
  };

  const openWebsiteApiModal = (clinic: ClientClinic) => {
    setApiTarget(clinic);
    setApiSlug(clinic.slug || slugifyClinicName(clinic.name));
    setApiAllowedOrigins(clinic.allowedOrigins || '');
    setApiCustomDomain(clinic.customDomain || '');
    setApiWebsiteEnabled(Boolean(clinic.websiteEnabled));
    setApiGeneratedKey('');
    setApiError('');
  };

  const handleSaveWebsiteApi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiTarget) return;
    setApiError('');
    setApiWorking(true);
    const res = await updatePlatformClinicWebsiteApi(apiTarget.id, {
      slug: apiSlug || apiTarget.name,
      allowedOrigins: apiAllowedOrigins,
      customDomain: apiCustomDomain,
      websiteEnabled: isProPlan(apiTarget.plan) ? apiWebsiteEnabled : false,
    });
    setApiWorking(false);
    if (!res.ok) {
      setApiError(res.error || 'Could not save Website API settings.');
      return;
    }
    setApiTarget((prev) =>
      prev
        ? {
            ...prev,
            slug: res.slug || prev.slug,
            allowedOrigins: apiAllowedOrigins.trim(),
            customDomain: apiCustomDomain.trim(),
            websiteEnabled: isProPlan(prev.plan) ? apiWebsiteEnabled : false,
          }
        : null
    );
  };

  const handleGenerateClinicKey = async () => {
    if (!apiTarget) return;
    setApiError('');
    setApiWorking(true);
    const res = await generatePlatformClinicApiKey(apiTarget.id);
    setApiWorking(false);
    if (!res.ok || !res.apiKey) {
      setApiError(res.error || 'Could not generate API key.');
      return;
    }
    setApiGeneratedKey(res.apiKey);
    setApiTarget((prev) =>
      prev
        ? {
            ...prev,
            hasApiKey: true,
            apiKeyPrefix: res.apiKeyPrefix || prev.apiKeyPrefix,
            apiKeyCreatedAt: res.apiKeyCreatedAt || new Date().toISOString(),
          }
        : null
    );
  };

  const handleRevokeClinicKey = async () => {
    if (!apiTarget) return;
    setApiError('');
    setApiWorking(true);
    const res = await revokePlatformClinicApiKey(apiTarget.id);
    setApiWorking(false);
    if (!res.ok) {
      setApiError(res.error || 'Could not revoke API key.');
      return;
    }
    setApiGeneratedKey('');
    setApiTarget((prev) =>
      prev ? { ...prev, hasApiKey: false, apiKeyPrefix: '', apiKeyCreatedAt: '' } : null
    );
  };

  const openCleanupModal = async () => {
    setCleanupOpen(true);
    setCleanupConfirmText('');
    setCleanupError('');
    setCleanupResult(null);
    setCleanupCountsLoading(true);
    const res = await fetchSetupCounts();
    setCleanupCountsLoading(false);
    if (res.ok && res.counts) {
      setCleanupCounts(res.counts);
    } else {
      setCleanupError(res.error || 'Could not fetch live database counts.');
    }
  };

  const handleRunCleanup = async (e: React.FormEvent) => {
    e.preventDefault();
    setCleanupError('');
    if (cleanupConfirmText.trim() !== 'CLEAN SHIFA CARE') {
      setCleanupError('Type CLEAN SHIFA CARE exactly to confirm.');
      return;
    }
    setCleanupBusy(true);
    const res = await runDemoDataCleanup(cleanupConfirmText);
    setCleanupBusy(false);
    if (!res.ok || !res.result) {
      setCleanupError(res.error || 'Could not clean demo data.');
      return;
    }
    setCleanupResult(res.result);
    if (res.result.counts) setCleanupCounts(res.result.counts);
    setCleanupConfirmText('');
  };

  const handleConfirmRemove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!removeTarget || removeConfirmText.trim() !== removeTarget.name) return;
    setRemoving(true);
    await deleteClientClinic(removeTarget.id);
    setRemoving(false);
    setRemoveTarget(null);
    setRemoveConfirmText('');
  };

  const handleResetPassword = async (clinic: ClientClinic) => {
    const nextPw = generateTempPassword();
    const res = await resetClinicSuperAdminPassword(clinic.id, nextPw);
    if (res.ok && res.credentials) {
      setIssuedModal(res.credentials);
    } else if (res.error) {
      showToast(res.error, 'error');
    }
  };

  if (!isPlatformAdmin) {
    return (
      <div className="min-h-screen bg-[#0B1526] flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md space-y-5">
          <div className="text-center space-y-2 text-white">
            <div className="w-12 h-12 rounded-xl bg-teal-600 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <h1 className="font-display text-2xl font-extrabold">MediSaaS Platform Admin</h1>
            <p className="text-sm text-slate-300">
              Manage software orders, client clinics, holds/bans, and automated Super Admin provisioning.
            </p>
          </div>

          <form onSubmit={handlePlatformLogin} className="bg-white rounded-2xl p-6 space-y-4 shadow-2xl">
            {loginErr && (
              <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
                {loginErr}
              </div>
            )}
            <FormField label="Platform Admin Username or Email" required>
              <input
                type="text" autoComplete="username"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField label="Password" required>
              <input
                type="password"
                value={loginPw}
                onChange={(e) => setLoginPw(e.target.value)}
                className={inputClass}
              />
            </FormField>
            <button type="submit" disabled={loggingIn} className={`${btnPrimary} w-full`}>
              {loggingIn ? 'Signing in...' : 'Sign In to Platform Console'}
            </button>

            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-semibold text-amber-700 shrink-0">Demo login disabled</span>
                <span className="font-mono truncate"> / </span>
              </div>
              <button
                type="button"
                disabled={loggingIn}
                onClick={async () => {
                  setLoginErr('');
                  setLoggingIn(true);
                  const res = await login('', '');
                  setLoggingIn(false);
                  if (!res.ok) setLoginErr(res.error || 'Demo sign in failed.');
                }}
                className={`${btnSecondary} w-full`}
              >
                {loggingIn ? 'Signing in...' : 'Demo login disabled disabled'}
              </button>
            </div>
          </form>

          <div className="flex items-center justify-center gap-4 text-xs text-slate-400">
            <button type="button" onClick={() => navigate('/')} className="hover:text-white cursor-pointer">
              ← Back to Sales Website
            </button>
            <span>·</span>
            <button type="button" onClick={() => navigate('/software/shifa-care/login')} className="hover:text-white cursor-pointer">
              Demo Clinic Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  const today = todayISO();

  return (
    <div className="min-h-screen bg-[#F4F7F9] text-slate-900 overflow-x-hidden">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#0B1526] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-teal-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display font-bold text-base sm:text-lg truncate">
                Platform Admin Console
              </h1>
              <p className="text-[11px] text-teal-300 truncate">
                {dataMode === 'api' ? 'Cloudflare D1 + KV Live' : 'Demo mode · Offline localStorage'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void openCleanupModal()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-xs font-semibold cursor-pointer min-h-[40px]"
            >
              <Database className="w-4 h-4" />
              <span className="hidden sm:inline">Data Cleanup</span>
              <span className="sm:hidden">Cleanup</span>
            </button>
            <button
              type="button"
              onClick={openCreateTab}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold cursor-pointer min-h-[40px]"
            >
              <Plus className="w-4 h-4" />
              New Clinic
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="hidden md:inline-flex px-3 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer min-h-[40px] items-center"
            >
              Sales Site
            </button>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer min-h-[40px]"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden xs:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5 sm:space-y-6">
        {/* 5 Dashboard Stats */}
        <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Total Orders</div>
            <div className="font-mono text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              {stats.totalOrders}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 truncate">
              Approved: {formatPKR(stats.approvedOrdersTotal)}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Pending Approvals</div>
            <div className="font-mono text-2xl sm:text-3xl font-extrabold text-amber-600 mt-1">
              {stats.pendingOrders}
            </div>
            <div className="text-[11px] text-amber-700 mt-1">Awaiting review</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Active Clinics</div>
            <div className="font-mono text-2xl sm:text-3xl font-extrabold text-teal-700 mt-1">
              {stats.activeCount}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">
              Of {stats.nonRemovedCount} live tenants
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">On Hold / Banned</div>
            <div className="font-mono text-2xl sm:text-3xl font-extrabold text-rose-600 mt-1">
              {stats.holdOrBannedCount}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Logins blocked</div>
          </div>
          <div className="col-span-2 md:col-span-2 lg:col-span-1 bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Monthly Revenue</div>
            <div className="font-mono text-xl sm:text-2xl font-extrabold text-emerald-700 mt-1 truncate">
              {formatPKR(stats.monthlyRevenue)}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">Active plans MRR</div>
          </div>
        </section>

        {/* Scrollable Mobile-Friendly Tabs + Big + Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 -mx-4 px-4 sm:mx-0 sm:px-0">
            <div className="inline-flex p-1 bg-white border border-slate-200 rounded-xl shrink-0 gap-1">
              <button
                type="button"
                onClick={() => setTab('orders')}
                className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer min-h-[44px] ${
                  tab === 'orders' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ClipboardCheck className="w-4 h-4 shrink-0" />
                Purchased Software Orders
                {stats.pendingOrders > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
                      tab === 'orders' ? 'bg-amber-400 text-slate-900' : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {stats.pendingOrders}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setTab('clinics')}
                className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer min-h-[44px] ${
                  tab === 'clinics' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Building2 className="w-4 h-4 shrink-0" />
                Softwares / Clinics ({stats.nonRemovedCount})
              </button>
              <button
                type="button"
                onClick={openCreateTab}
                className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer min-h-[44px] ${
                  tab === 'create' ? 'bg-teal-700 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Plus className="w-4 h-4 shrink-0" />
                Create New Super Admin / Clinic
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlanDrafts(state.plans.map((p) => ({ ...p, features: [...p.features] })));
                  setPlansError('');
                  setTab('plans');
                }}
                className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer min-h-[44px] ${
                  tab === 'plans' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Tags className="w-4 h-4 shrink-0" />
                Plans & Pricing
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={openCreateTab}
            className="sm:hidden inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold min-h-[48px] w-full shadow-sm cursor-pointer"
          >
            <Plus className="w-5 h-5" />
            Create New Clinic & Super Admin
          </button>
        </div>

        {/* TAB 1: PURCHASED SOFTWARE ORDERS */}
        {tab === 'orders' && (
          <section className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search order ref, clinic, owner, TID, city..."
                  className={`${inputClass} pl-9`}
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {(['All', 'Pending', 'Approved', 'Rejected'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setOrderStatusFilter(status)}
                    className={`px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer min-h-[40px] border ${
                      orderStatusFilter === status
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                No matching software orders found. New orders from <strong>/checkout</strong> appear here automatically.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredOrders.map((req) => (
                  <article
                    key={req.id}
                    className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4"
                  >
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                          {req.referenceNo}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-bold ${
                            req.status === 'Pending'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : req.status === 'Approved'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {req.status}
                        </span>
                        <span className="text-xs text-slate-500">{formatShortDate(req.createdAt)}</span>
                        {req.requestType === 'upgrade' && (
                          <span className="text-[11px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded">
                            Upgrade
                          </span>
                        )}
                        {req.isDemo && (
                          <span className="text-[11px] font-medium text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                            Demo
                          </span>
                        )}
                      </div>

                      <div>
                        <h3 className="font-bold text-slate-900 text-base break-words">{req.clinicName}</h3>
                        <p className="text-sm text-slate-600 break-words">
                          {req.ownerName} · {req.city} · <span className="font-mono">{req.phone}</span> ·{' '}
                          <span className="font-mono">{req.email}</span>
                        </p>
                      </div>

                      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-x-5 gap-y-1.5 text-xs bg-slate-50 rounded-lg px-3 py-2.5 border border-slate-100">
                        <div>
                          <span className="text-slate-500 block sm:inline sm:mr-1">Plan:</span>
                          <strong className="text-teal-700">
                            {req.requestType === 'upgrade' && req.fromPlan
                              ? `${req.fromPlan} → ${req.toPlan || req.plan}`
                              : `${req.plan} (Monthly)`}
                          </strong>
                        </div>
                        <div>
                          <span className="text-slate-500 block sm:inline sm:mr-1">Amount:</span>
                          <span className="font-mono font-bold text-slate-900">
                            {formatPKR(req.amountPkr)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block sm:inline sm:mr-1">Method:</span>
                          <span className="font-semibold text-slate-800">{req.paymentMethod}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block sm:inline sm:mr-1">TID:</span>
                          <span className="font-mono font-semibold text-slate-900 break-all">
                            {req.transactionId}
                          </span>
                        </div>
                      </div>

                      {req.notes && (
                        <p className="text-xs text-slate-500 italic break-words">“{req.notes}”</p>
                      )}
                      {req.status === 'Rejected' && req.rejectReason && (
                        <p className="text-xs text-rose-700 font-medium break-words">
                          Rejection reason: {req.rejectReason}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {req.hasScreenshot && (
                        <>
                          <button
                            type="button"
                            onClick={() => void openScreenshot(req)}
                            className={btnSecondary}
                          >
                            <Eye className="w-4 h-4" />
                            View Proof
                          </button>
                          <button
                            type="button"
                            onClick={() => void downloadScreenshot(req)}
                            className={btnSecondary}
                            aria-label={`Download screenshot for ${req.referenceNo}`}
                          >
                            <Download className="w-4 h-4" />
                            Download
                          </button>
                        </>
                      )}
                      {req.status === 'Pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              if (req.requestType === 'upgrade') {
                                void (async () => {
                                  const res = await approveSubscriptionRequest(req.id, {
                                    clinicName: req.clinicName,
                                    ownerName: req.ownerName,
                                    email: req.email,
                                    phone: req.phone,
                                    city: req.city,
                                    plan: req.toPlan || req.plan,
                                    billingCycle: 'monthly',
                                    primaryColor: '#0F766E',
                                    expiresAt: computeExpiryDate('monthly'),
                                    username: '',
                                    tempPassword: '',
                                  });
                                  if (!res.ok) showToast(res.error || 'Could not approve upgrade.', 'error');
                                  else showToast(`Plan updated to ${req.toPlan || req.plan} (+30 days)`);
                                })();
                              } else {
                                openApproveModal(req);
                              }
                            }}
                            className={btnPrimary}
                          >
                            <Check className="w-4 h-4" />
                            {req.requestType === 'upgrade' ? 'Approve Upgrade' : 'Approve'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectTarget(req);
                              setRejectReason('');
                            }}
                            className={btnDanger}
                          >
                            <X className="w-4 h-4" />
                            Reject
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteReqError('');
                          setDeleteReqTarget(req);
                        }}
                        disabled={deleteReqSaving && deleteReqTarget?.id === req.id}
                        aria-label={`Delete request ${req.referenceNo} for ${req.clinicName}`}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 px-3 py-2 text-sm font-semibold transition-colors cursor-pointer min-h-[44px] disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" />
                        Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: SOFTWARES / CLINICS */}
        {tab === 'clinics' && (
          <section className="space-y-4">
            <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={clinicSearch}
                  onChange={(e) => setClinicSearch(e.target.value)}
                  placeholder="Search clinic name, owner, username, city..."
                  className={`${inputClass} pl-9`}
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {([
                  ['default', 'All Live'],
                  ['active', 'Active'],
                  ['hold', 'On Hold'],
                  ['banned', 'Banned'],
                  ['removed', 'Removed'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setClinicFilter(key)}
                    className={`px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer min-h-[40px] border ${
                      clinicFilter === key
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredClinics.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                No clinic software tenants match this filter.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {filteredClinics.map((clinic) => {
                  const status = normalizeClinicStatus(clinic.status);
                  const isExpired = Boolean(clinic.expiresAt && clinic.expiresAt.slice(0, 10) < today);
                  const badgeStyle =
                    status === 'active'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : status === 'hold'
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : status === 'banned'
                          ? 'bg-rose-50 text-rose-800 border border-rose-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-300';

                  return (
                    <article
                      key={clinic.id}
                      className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4 flex flex-col"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {clinic.logoDataUrl ? (
                            <img
                              src={clinic.logoDataUrl}
                              alt={clinic.name}
                              className="w-12 h-12 rounded-xl object-contain border border-slate-200 bg-white p-0.5 shrink-0"
                            />
                          ) : (
                            <div
                              className="w-12 h-12 rounded-xl text-white font-display font-bold text-sm flex items-center justify-center shrink-0"
                              style={{ backgroundColor: clinic.primaryColor || '#0F766E' }}
                            >
                              {clinic.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <h3 className="font-bold text-slate-900 truncate">{clinic.name}</h3>
                            <p className="text-xs text-slate-500 truncate">
                              {clinic.ownerName} · {clinic.city}
                            </p>
                            <p className="text-[11px] font-mono text-slate-500 truncate">
                              {clinic.phone}
                            </p>
                          </div>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold shrink-0 ${badgeStyle}`}>
                          {formatClinicStatusLabel(status)}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs bg-slate-50 rounded-xl p-3 border border-slate-100">
                        <div>
                          <span className="text-slate-500 block">Plan</span>
                          <span className="font-bold text-slate-900">
                            {clinic.plan} (Monthly)
                          </span>
                        </div>
                        <div className="min-w-0">
                          <span className="text-slate-500 block">Super Admin</span>
                          <span className="font-mono font-semibold text-slate-900 truncate block">
                            {clinic.superAdminUsername || clinic.email}
                          </span>
                        </div>
                        <div className="min-w-0 col-span-2 sm:col-span-1">
                          <span className="text-slate-500 block">Email</span>
                          <span className="font-mono text-slate-700 truncate block">
                            {clinic.superAdminEmail || clinic.email}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Created</span>
                          <span className="text-slate-800">{formatShortDate(clinic.createdAt)}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 flex items-center gap-1">
                            <CalendarClock className="w-3 h-3" /> Renewal
                          </span>
                          <span
                            className={`font-semibold ${
                              isExpired ? 'text-rose-700' : 'text-slate-800'
                            }`}
                          >
                            {clinic.expiresAt ? formatShortDate(clinic.expiresAt) : '—'}
                            {isExpired && ' (Due)'}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 col-span-2 sm:col-span-1">
                          <span className="inline-flex items-center gap-1 text-slate-700 font-semibold">
                            <Users className="w-3.5 h-3.5 text-teal-700" />
                            {clinic.usersCount ?? 1}
                          </span>
                          <span className="inline-flex items-center gap-1 text-slate-700 font-semibold">
                            <UserCheck className="w-3.5 h-3.5 text-sky-700" />
                            {clinic.patientsCount ?? 0} pts
                          </span>
                        </div>
                      </div>

                      {/* Software Login Link, Slug & External Website API Status */}
                      <div className="space-y-1.5 text-xs px-3 py-2.5 rounded-lg border border-slate-200 bg-white">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0 truncate">
                            <span className="text-slate-500 mr-1">Software:</span>
                            <button
                              type="button"
                              onClick={() => navigate(`/software/${clinic.slug || slugifyClinicName(clinic.name)}/login`)}
                              className="font-mono font-semibold text-slate-800 hover:underline cursor-pointer"
                            >
                              /software/{clinic.slug || slugifyClinicName(clinic.name)}/login
                            </button>
                          </div>
                          <span className={clinic.hasApiKey ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                            {clinic.hasApiKey ? `Key: ${clinic.apiKeyPrefix || 'active'}` : 'No API key'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0 truncate">
                            <span className="text-slate-500 mr-1">Slug:</span>
                            <span className="font-mono font-semibold text-slate-800">
                              {clinic.slug || slugifyClinicName(clinic.name)}
                            </span>
                            {clinic.allowedOrigins && (
                              <span className="ml-2 text-slate-500 font-mono truncate">
                                ({clinic.allowedOrigins})
                              </span>
                            )}
                          </div>
                          {isProPlan(clinic.plan) ? (
                            <span
                              className={`inline-flex items-center gap-1 font-semibold whitespace-nowrap ${
                                clinic.websiteEnabled ? 'text-emerald-700' : 'text-slate-500'
                              }`}
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              {clinic.websiteEnabled ? 'Website API On' : 'Website API Off'}
                            </span>
                          ) : (
                            <span className="text-amber-700 font-semibold whitespace-nowrap">
                              Pro required for API
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-wrap gap-2 mt-auto pt-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(clinic)}
                          className={btnSecondary}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openWebsiteApiModal(clinic)}
                          className={btnSecondary}
                        >
                          <Globe className="w-3.5 h-3.5" />
                          Website API
                        </button>
                        <button
                          type="button"
                          onClick={() => void copyText(buildClinicLinkMessage(clinic), 'Software login link')}
                          className={btnSecondary}
                        >
                          <Link2 className="w-3.5 h-3.5" />
                          Copy Link
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleResetPassword(clinic)}
                          className={btnSecondary}
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          Reset PW
                        </button>

                        {status === 'active' && (
                          <>
                            <button
                              type="button"
                              onClick={() => void setClinicStatus(clinic.id, 'hold')}
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-sm font-semibold min-h-[44px] cursor-pointer"
                            >
                              <PauseCircle className="w-4 h-4" />
                              Hold
                            </button>
                            <button
                              type="button"
                              onClick={() => setBanTarget(clinic)}
                              className={btnDanger}
                            >
                              <Ban className="w-4 h-4" />
                              Ban
                            </button>
                          </>
                        )}

                        {(status === 'hold' || status === 'banned' || status === 'removed') && (
                          <button
                            type="button"
                            onClick={() => void setClinicStatus(clinic.id, 'active')}
                            className={btnPrimary}
                          >
                            <PlayCircle className="w-4 h-4" />
                            {status === 'banned' ? 'Unban' : 'Reactivate'}
                          </button>
                        )}

                        {status !== 'removed' && (
                          <button
                            type="button"
                            onClick={() => {
                              setRemoveTarget(clinic);
                              setRemoveConfirmText('');
                            }}
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 text-sm font-semibold min-h-[44px] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                            Remove
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: CREATE NEW SUPER ADMIN / CLINIC */}
        {tab === 'create' && (
          <section className="max-w-3xl mx-auto">
            {createdSuccess ? (
              <div className="bg-white rounded-2xl border-2 border-emerald-200 p-5 sm:p-8 space-y-5 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
                      Clinic Tenant Provisioned!
                    </h2>
                    <p className="text-sm text-slate-600 mt-0.5">
                      <strong>{createdSuccess.clinicName}</strong> is live with its own isolated database scope, branding, guidance video setting, and forced first-login password change.
                    </p>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3 text-sm bg-slate-50 rounded-xl p-4 border border-slate-200">
                  <div>
                    <span className="text-xs text-slate-500 block">Software Login Link</span>
                    <span className="font-mono text-xs font-semibold text-teal-800 break-all">
                      {getLoginLink(createdSuccess.slug)}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Plan</span>
                    <span className="font-bold text-slate-900">{createdSuccess.plan} (Monthly)</span>
                  </div>
                  {createdSuccess.slug && (
                    <div className="sm:col-span-2">
                      <span className="text-xs text-slate-500 block">
                        Clinic Slug (External Website Connect disabled by default — manage from Clinics → Website API)
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-800">
                        {createdSuccess.slug}
                      </span>
                    </div>
                  )}
                  <div>
                    <span className="text-xs text-slate-500 block">Super Admin Username</span>
                    <span className="font-mono font-bold text-slate-900">{createdSuccess.username}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Temporary Password</span>
                    <span className="font-mono font-bold text-amber-800">{createdSuccess.tempPassword}</span>
                  </div>
                </div>

                <pre className="whitespace-pre-wrap font-mono text-xs bg-slate-900 text-slate-100 rounded-xl p-4 leading-relaxed">
                  {buildShareMessage(createdSuccess)}
                </pre>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() => void copyText(buildShareMessage(createdSuccess), 'Login message')}
                    className={`${btnPrimary} flex-1 min-h-[48px]`}
                  >
                    <Copy className="w-4 h-4" />
                    Copy Message
                  </button>
                  <a
                    href={getWhatsAppUrl(createdSuccess.phone, buildShareMessage(createdSuccess))}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold min-h-[48px] flex-1"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Send via WhatsApp
                  </a>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setTab('clinics')}
                    className={`${btnSecondary} flex-1`}
                  >
                    View in Softwares / Clinics
                  </button>
                  <button
                    type="button"
                    onClick={resetCreateForm}
                    className={`${btnSecondary} flex-1`}
                  >
                    <Plus className="w-4 h-4" />
                    Create Another Clinic
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleCreateSubmit}
                className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5"
              >
                <div>
                  <h2 className="font-display text-xl font-extrabold text-slate-900">
                    Create New Super Admin / Clinic
                  </h2>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Automatically provisions the isolated clinic record, branding/settings, default guidance video, and Super Admin login (forced password change on first sign-in).
                  </p>
                </div>

                {newError && (
                  <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
                    {newError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Clinic name" required>
                    <input
                      type="text"
                      value={newClinicName}
                      onChange={(e) => {
                        setNewClinicName(e.target.value);
                        setNewSlug(slugifyClinicName(e.target.value));
                        if (!newUsername) {
                          const slugUser = e.target.value
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '.')
                            .replace(/^\.+|\.+$/g, '')
                            .slice(0, 18);
                          if (slugUser) setNewUsername(`${slugUser}.admin`);
                        }
                      }}
                      placeholder="e.g. Al-Shifa Diagnostics"
                      className={inputClass}
                    />
                  </FormField>
                  <FormField label="Clinic slug (auto-generated)">
                    <input
                      type="text"
                      value={newSlug}
                      onChange={(e) => setNewSlug(slugifyClinicName(e.target.value))}
                      placeholder="al-shifa-diagnostics"
                      className={`${inputClass} font-mono`}
                    />
                  </FormField>
                  <FormField label="Super Admin / Owner name" required>
                    <input
                      type="text"
                      value={newOwnerName}
                      onChange={(e) => setNewOwnerName(e.target.value)}
                      placeholder="e.g. Dr. Bilal Qureshi"
                      className={inputClass}
                    />
                  </FormField>
                  <FormField label="Email" required>
                    <input
                      type="text" autoComplete="username"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="owner@clinic.pk"
                      className={inputClass}
                    />
                  </FormField>
                  <FormField label="WhatsApp / Phone" required>
                    <input
                      type="tel"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="0300-1234567"
                      className={`${inputClass} font-mono`}
                    />
                  </FormField>
                  <FormField label="City" required>
                    <input
                      type="text"
                      value={newCity}
                      onChange={(e) => setNewCity(e.target.value)}
                      placeholder="Lahore"
                      className={inputClass}
                    />
                  </FormField>
                  <FormField label="Plan (Monthly Billing)" required>
                    <select
                      value={newPlan}
                      onChange={(e) => setNewPlan(e.target.value as PlanTier)}
                      className={inputClass}
                    >
                      <option value="Starter">Starter (Software only)</option>
                      <option value="Growth">Growth (Software + Reports + Files)</option>
                      <option value="Pro">Pro (External Website Connect eligible)</option>
                    </select>
                  </FormField>
                </div>

                <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-600">
                  Creating a clinic provisions the software workspace only. To connect an external website later (Pro plan), use <strong>Softwares / Clinics → Website API</strong> to configure slug, domain, and generate an API key.
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <FormField label="Brand primary color">
                    <div className="flex items-center gap-2 flex-wrap">
                      {BRAND_COLORS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => setNewPrimaryColor(hex)}
                          className={`w-9 h-9 rounded-lg border-2 cursor-pointer ${
                            newPrimaryColor === hex ? 'border-slate-900 scale-105' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: hex }}
                          aria-label={`Select color ${hex}`}
                        />
                      ))}
                    </div>
                  </FormField>

                  <FormField label="Clinic logo (optional)">
                    <input
                      ref={newLogoRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) =>
                        void validateAndReadLogo(e.target.files?.[0], setNewLogoDataUrl, setNewError)
                      }
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => newLogoRef.current?.click()}
                        className={btnSecondary}
                      >
                        <Upload className="w-4 h-4" />
                        {newLogoDataUrl ? 'Replace Logo' : 'Upload Logo'}
                      </button>
                      {newLogoDataUrl && (
                        <>
                          <img
                            src={newLogoDataUrl}
                            alt="Logo preview"
                            className="w-10 h-10 rounded-lg object-contain border border-slate-200 bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => setNewLogoDataUrl('')}
                            className="text-xs text-rose-600 font-semibold cursor-pointer"
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </div>
                  </FormField>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Expiry / Renewal date" required>
                    <input
                      type="date"
                      value={newExpiresAt}
                      onChange={(e) => setNewExpiresAt(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                  </FormField>
                  <FormField label="Guidance video URL (optional)">
                    <div className="relative">
                      <Video className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="url"
                        value={newGuidanceUrl}
                        onChange={(e) => setNewGuidanceUrl(e.target.value)}
                        placeholder="https://youtube.com/watch?v=..."
                        className={`${inputClass} pl-9`}
                      />
                    </div>
                  </FormField>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField label="Super Admin Username" required>
                    <input
                      type="text"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      placeholder="e.g. alshifa.admin"
                      className={`${inputClass} font-mono`}
                    />
                  </FormField>
                  <FormField label="Temporary Password (forced change)" required>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newTempPassword}
                        onChange={(e) => setNewTempPassword(e.target.value)}
                        className={`${inputClass} font-mono min-w-0`}
                      />
                      <button
                        type="button"
                        onClick={() => setNewTempPassword(generateTempPassword())}
                        className={`${btnSecondary} shrink-0`}
                        title="Generate password"
                        aria-label="Generate temporary password"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                    </div>
                  </FormField>
                </div>

                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={resetCreateForm}
                    className={btnSecondary}
                  >
                    Clear Form
                  </button>
                  <button
                    type="submit"
                    disabled={newSaving}
                    className={`${btnPrimary} min-h-[48px]`}
                  >
                    {newSaving ? 'Provisioning Database Tenant...' : 'Create & Provision Clinic'}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        {/* TAB 4: PLANS & PRICING */}
        {tab === 'plans' && (
          <section className="space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
                  Editable Plans & Pricing
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  Changes update the public sales website (<strong>/</strong>, <strong>/pricing</strong>) and checkout (<strong>/checkout</strong>) immediately. Existing purchase orders keep their original recorded PKR amount.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setPlanDrafts(PLAN_CATALOG.map((p) => ({ ...p, features: [...p.features] })));
                    setPlansError('');
                  }}
                  className={btnSecondary}
                >
                  <RotateCcw className="w-4 h-4" />
                  Reset Defaults
                </button>
                <button
                  type="button"
                  disabled={plansSaving}
                  onClick={async () => {
                    setPlansError('');
                    for (const p of planDrafts) {
                      if (!p.name.trim()) {
                        setPlansError(`Plan name cannot be empty (${p.id}).`);
                        return;
                      }
                      if (!Number.isFinite(p.monthlyPkr) || p.monthlyPkr < 1) {
                        setPlansError(`Monthly price for ${p.name} must be a positive PKR amount.`);
                        return;
                      }
                    }
                    setPlansSaving(true);
                    const res = await updatePlans(planDrafts);
                    setPlansSaving(false);
                    if (!res.ok) {
                      setPlansError(res.error || 'Failed to save plan settings.');
                    }
                  }}
                  className={btnPrimary}
                >
                  <Save className="w-4 h-4" />
                  {plansSaving ? 'Saving...' : 'Save All Plans'}
                </button>
              </div>
            </div>

            {plansError && (
              <div className="px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
                {plansError}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {planDrafts.map((plan, idx) => {
                const updateField = (patch: Partial<PlanConfig>) => {
                  setPlanDrafts((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
                  );
                };

                return (
                  <div
                    key={plan.id}
                    className={`bg-white rounded-2xl border p-5 space-y-4 ${
                      plan.popular
                        ? 'border-teal-600 ring-2 ring-teal-600/15'
                        : 'border-slate-200'
                    } ${!plan.active ? 'opacity-70' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                      <span className="font-mono text-xs font-bold uppercase text-slate-500">
                        Tier: {plan.id}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setPlanDrafts((prev) =>
                              prev.map((item, i) => ({ ...item, popular: i === idx }))
                            )
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer border ${
                            plan.popular
                              ? 'bg-teal-700 text-white border-teal-700'
                              : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <Star className="w-3 h-3" />
                          {plan.popular ? 'Most Popular' : 'Set Popular'}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                      <span className="font-semibold text-slate-700">Visibility on Sales Site</span>
                      <label className="inline-flex items-center gap-2 cursor-pointer font-bold">
                        <input
                          type="checkbox"
                          checked={plan.active}
                          onChange={(e) => updateField({ active: e.target.checked })}
                          className="w-4 h-4 accent-teal-700"
                        />
                        <span className={plan.active ? 'text-emerald-700' : 'text-rose-700'}>
                          {plan.active ? 'Active' : 'Inactive'}
                        </span>
                      </label>
                    </div>

                    <FormField label="Plan display name" required>
                      <input
                        type="text"
                        value={plan.name}
                        onChange={(e) => updateField({ name: e.target.value })}
                        className={inputClass}
                      />
                    </FormField>

                    <FormField label="Monthly price (PKR)" required>
                      <input
                        type="number"
                        min={1}
                        value={plan.monthlyPkr}
                        onChange={(e) =>
                          updateField({ monthlyPkr: Math.max(0, Number(e.target.value) || 0), yearlyPkr: null })
                        }
                        className={`${inputClass} font-mono`}
                      />
                    </FormField>

                    <div className="rounded-lg bg-teal-50/70 border border-teal-200/70 px-3 py-2 text-xs text-teal-900 flex items-center justify-between gap-2">
                      <span>
                        Live price: <strong className="font-mono">{formatPKR(plan.monthlyPkr)}/mo</strong>
                      </span>
                      <span className="font-semibold">
                        {plan.id === 'Pro' ? 'AI Website Included' : 'Software Only'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <FormField label="Doctor limit">
                        <input
                          type="text"
                          value={plan.doctorLimit}
                          onChange={(e) => updateField({ doctorLimit: e.target.value })}
                          placeholder="e.g. Up to 5 Doctors"
                          className={inputClass}
                        />
                      </FormField>
                      <FormField label="Staff limit">
                        <input
                          type="text"
                          value={plan.staffLimit}
                          onChange={(e) => updateField({ staffLimit: e.target.value })}
                          placeholder="e.g. Up to 15 Staff"
                          className={inputClass}
                        />
                      </FormField>
                    </div>

                    <FormField label="Short tagline">
                      <input
                        type="text"
                        value={plan.tagline}
                        onChange={(e) => updateField({ tagline: e.target.value })}
                        className={inputClass}
                      />
                    </FormField>

                    <FormField label="Features (one per line)">
                      <textarea
                        rows={5}
                        value={plan.features.join('\n')}
                        onChange={(e) =>
                          updateField({ features: e.target.value.split('\n') })
                        }
                        className={`${inputClass} min-h-[120px] leading-relaxed`}
                      />
                    </FormField>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {/* Payment Screenshot Preview Modal */}
      <Modal
        open={Boolean(previewReq)}
        onClose={() => setPreviewReq(null)}
        title={previewReq ? `Payment Proof — ${previewReq.referenceNo}` : 'Payment Proof'}
        subtitle={previewReq ? `${previewReq.paymentMethod} · TID ${previewReq.transactionId}` : ''}
        size="lg"
      >
        <div className="space-y-4">
          {!previewUrl ? (
            <div className="py-12 text-center text-sm text-slate-500">Loading screenshot...</div>
          ) : previewReq?.screenshotType === 'application/pdf' ? (
            <iframe
              src={previewUrl}
              title="Payment proof PDF"
              className="w-full h-[60vh] rounded-lg border border-slate-200"
            />
          ) : (
            <img
              src={previewUrl}
              alt="Payment receipt"
              className="w-full max-h-[65vh] object-contain rounded-lg border border-slate-200 bg-slate-50"
            />
          )}
          {previewReq && (
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => void downloadScreenshot(previewReq)}
                className={btnSecondary}
              >
                <Download className="w-4 h-4" />
                Download Screenshot
              </button>
            </div>
          )}
        </div>
      </Modal>

      {/* Approve Order & Provision Modal */}
      <Modal
        open={Boolean(approveTarget)}
        onClose={() => setApproveTarget(null)}
        title={approveTarget ? `Approve Order ${approveTarget.referenceNo}` : 'Approve Order'}
        subtitle="Verify payment details, set clinic branding & expiry, and issue Super Admin credentials."
        size="lg"
      >
        <form onSubmit={handleApproveSubmit} className="space-y-4">
          {appError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {appError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Clinic name" required>
              <input type="text" value={appClinicName} onChange={(e) => setAppClinicName(e.target.value)} className={inputClass} />
            </FormField>
            <FormField label="Website slug">
              <input type="text" value={appSlug} onChange={(e) => setAppSlug(slugifyClinicName(e.target.value))} className={`${inputClass} font-mono`} />
            </FormField>
            <FormField label="Owner / Super Admin name" required>
              <input type="text" value={appOwnerName} onChange={(e) => setAppOwnerName(e.target.value)} className={inputClass} />
            </FormField>
            <FormField label="Email" required>
              <input type="text" autoComplete="username" value={appEmail} onChange={(e) => setAppEmail(e.target.value)} className={inputClass} />
            </FormField>
            <FormField label="WhatsApp / Phone" required>
              <input type="tel" value={appPhone} onChange={(e) => setAppPhone(e.target.value)} className={`${inputClass} font-mono`} />
            </FormField>
            <FormField label="City" required>
              <input type="text" value={appCity} onChange={(e) => setAppCity(e.target.value)} className={inputClass} />
            </FormField>
            <FormField label="Plan" required>
              <select value={appPlan} onChange={(e) => setAppPlan(e.target.value as PlanTier)} className={inputClass}>
                <option value="Starter">Starter</option>
                <option value="Growth">Growth</option>
                <option value="Pro">Pro (External Website Connect eligible)</option>
              </select>
            </FormField>
            <FormField label="Expiry / Renewal date" required>
              <input type="date" value={appExpiresAt} onChange={(e) => setAppExpiresAt(e.target.value)} className={`${inputClass} font-mono`} />
            </FormField>
            <FormField label="Guidance video URL (optional)">
              <input type="url" value={appGuidanceUrl} onChange={(e) => setAppGuidanceUrl(e.target.value)} placeholder="https://youtube.com/..." className={inputClass} />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <FormField label="Brand primary color">
              <div className="flex items-center gap-2 flex-wrap">
                {BRAND_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setAppPrimaryColor(hex)}
                    className={`w-8 h-8 rounded-lg border-2 cursor-pointer ${
                      appPrimaryColor === hex ? 'border-slate-900 scale-105' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </FormField>
            <FormField label="Clinic logo (optional)">
              <input
                ref={appLogoRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) =>
                  void validateAndReadLogo(e.target.files?.[0], setAppLogoDataUrl, setAppError)
                }
              />
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => appLogoRef.current?.click()} className={btnSecondary}>
                  <Upload className="w-4 h-4" />
                  {appLogoDataUrl ? 'Replace' : 'Upload Logo'}
                </button>
                {appLogoDataUrl && (
                  <img src={appLogoDataUrl} alt="Logo" className="w-9 h-9 rounded-lg object-contain border border-slate-200" />
                )}
              </div>
            </FormField>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Super Admin Username" required>
              <input type="text" value={appUsername} onChange={(e) => setAppUsername(e.target.value)} className={`${inputClass} font-mono`} />
            </FormField>
            <FormField label="Temporary Password" required>
              <div className="flex gap-2">
                <input type="text" value={appTempPassword} onChange={(e) => setAppTempPassword(e.target.value)} className={`${inputClass} font-mono min-w-0`} />
                <button type="button" onClick={() => setAppTempPassword(generateTempPassword())} className={btnSecondary}>
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </FormField>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setApproveTarget(null)} className={btnSecondary}>
              Cancel
            </button>
            <button type="submit" disabled={appSaving} className={btnPrimary}>
              {appSaving ? 'Provisioning...' : 'Approve & Provision Clinic'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Clinic Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={editTarget ? `Edit ${editTarget.name}` : 'Edit Clinic'}
        subtitle="Update clinic branding, contact details, plan, and renewal expiry date."
        size="lg"
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          {editError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {editError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Clinic name" required>
              <input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} className={inputClass} />
            </FormField>
            <FormField label="Website slug">
              <input type="text" value={editSlug} onChange={(e) => setEditSlug(slugifyClinicName(e.target.value))} className={`${inputClass} font-mono`} />
            </FormField>
            <FormField label="Owner name" required>
              <input type="text" value={editOwner} onChange={(e) => setEditOwner(e.target.value)} className={inputClass} />
            </FormField>
            <FormField label="Email" required>
              <input type="text" autoComplete="username" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} className={inputClass} />
            </FormField>
            <FormField label="Phone" required>
              <input type="tel" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className={`${inputClass} font-mono`} />
            </FormField>
            <FormField label="City" required>
              <input type="text" value={editCity} onChange={(e) => setEditCity(e.target.value)} className={inputClass} />
            </FormField>
            <FormField label="Plan (Monthly Billing)" required>
              <select
                value={editPlan}
                onChange={(e) => {
                  const p = e.target.value as PlanTier;
                  setEditPlan(p);
                  if (!isProPlan(p)) setEditWebsiteEnabled(false);
                }}
                className={inputClass}
              >
                <option value="Starter">Starter (Software only)</option>
                <option value="Growth">Growth (Software + Reports + Files)</option>
                <option value="Pro">Pro (External Website Connect eligible)</option>
              </select>
            </FormField>
            <FormField label="Custom domain (Pro)">
              <input type="text" value={editCustomDomain} onChange={(e) => setEditCustomDomain(e.target.value)} placeholder="clinicname.pk" className={`${inputClass} font-mono`} />
            </FormField>
            <FormField label="Expiry / Renewal date">
              <input type="date" value={editExpiresAt} onChange={(e) => setEditExpiresAt(e.target.value)} className={`${inputClass} font-mono`} />
            </FormField>
            <FormField label="Guidance video URL">
              <input type="url" value={editGuidanceUrl} onChange={(e) => setEditGuidanceUrl(e.target.value)} placeholder="https://youtube.com/..." className={inputClass} />
            </FormField>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm">
            {isProPlan(editPlan) ? (
              <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={editWebsiteEnabled}
                  onChange={(e) => setEditWebsiteEnabled(e.target.checked)}
                  className="w-4 h-4 accent-teal-700"
                />
                External website connect enabled (configure API key via Website API button)
              </label>
            ) : (
              <span className="text-amber-800 text-xs font-semibold">
                Upgrade this clinic to Pro to enable External website connect (slug + API key).
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <FormField label="Brand primary color">
              <div className="flex items-center gap-2 flex-wrap">
                {BRAND_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setEditColor(hex)}
                    className={`w-8 h-8 rounded-lg border-2 cursor-pointer ${
                      editColor === hex ? 'border-slate-900 scale-105' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </FormField>
            <FormField label="Clinic logo">
              <input
                ref={editLogoRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) =>
                  void validateAndReadLogo(e.target.files?.[0], setEditLogo, setEditError)
                }
              />
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => editLogoRef.current?.click()} className={btnSecondary}>
                  <Upload className="w-4 h-4" />
                  {editLogo ? 'Replace' : 'Upload Logo'}
                </button>
                {editLogo && (
                  <>
                    <img src={editLogo} alt="Logo" className="w-9 h-9 rounded-lg object-contain border border-slate-200" />
                    <button
                      type="button"
                      onClick={() => setEditLogo('')}
                      className="text-xs text-rose-600 font-semibold cursor-pointer"
                    >
                      Remove
                    </button>
                  </>
                )}
              </div>
            </FormField>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setEditTarget(null)} className={btnSecondary}>
              Cancel
            </button>
            <button type="submit" disabled={editSaving} className={btnPrimary}>
              {editSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Ban Confirmation Modal */}
      <Modal
        open={Boolean(banTarget)}
        onClose={() => setBanTarget(null)}
        title={banTarget ? `Ban ${banTarget.name}?` : 'Ban Clinic'}
        subtitle="All users of this clinic will immediately be blocked from logging in."
        size="sm"
      >
        {banTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Banned accounts show a clear “banned by platform administrator” message at login. You can unban this clinic later from the <strong>Banned</strong> filter.
            </p>
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
              <button type="button" onClick={() => setBanTarget(null)} className={btnSecondary}>
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = banTarget.id;
                  setBanTarget(null);
                  void setClinicStatus(id, 'banned');
                }}
                className={btnDanger}
              >
                <Ban className="w-4 h-4" />
                Confirm Ban
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Type-to-Confirm Soft-Remove Modal */}
      <Modal
        open={Boolean(removeTarget)}
        onClose={() => {
          setRemoveTarget(null);
          setRemoveConfirmText('');
        }}
        title={removeTarget ? `Remove ${removeTarget.name}` : 'Remove Clinic'}
        subtitle="Soft-deletes this tenant in D1 and immediately deactivates all logins."
        size="md"
      >
        {removeTarget && (
          <form onSubmit={handleConfirmRemove} className="space-y-4">
            <div className="px-3.5 py-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
              This will remove <strong>{removeTarget.name}</strong> from active softwares and block all its users from signing in. Historical order records stay safely preserved (soft-delete).
            </div>
            <FormField label={`Type "${removeTarget.name}" to confirm`} required>
              <input
                type="text"
                value={removeConfirmText}
                onChange={(e) => setRemoveConfirmText(e.target.value)}
                placeholder={removeTarget.name}
                className={inputClass}
              />
            </FormField>
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRemoveTarget(null);
                  setRemoveConfirmText('');
                }}
                className={btnSecondary}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={removing || removeConfirmText.trim() !== removeTarget.name}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold min-h-[44px] cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                {removing ? 'Removing...' : 'Remove Clinic Tenant'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Ready-to-Send Credentials Modal (Approve / Password Reset) */}
      <Modal
        open={Boolean(issuedModal)}
        onClose={() => setIssuedModal(null)}
        title="Ready-to-Send Login Credentials"
        subtitle="Copy or send this message directly to the clinic owner on WhatsApp."
        size="md"
      >
        {issuedModal && (
          <div className="space-y-4">
            <pre className="whitespace-pre-wrap font-mono text-xs bg-slate-50 border border-slate-200 rounded-xl p-4 text-slate-800 leading-relaxed">
              {buildShareMessage(issuedModal)}
            </pre>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => void copyText(buildShareMessage(issuedModal), 'Login message')}
                className={`${btnPrimary} flex-1`}
              >
                <Copy className="w-4 h-4" />
                Copy Message
              </button>
              <a
                href={getWhatsAppUrl(issuedModal.phone, buildShareMessage(issuedModal))}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold min-h-[44px] flex-1"
              >
                <MessageCircle className="w-4 h-4" />
                Send via WhatsApp
              </a>
            </div>
          </div>
        )}
      </Modal>

      {/* Reject Order / Upgrade Reason Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={rejectTarget ? `Reject ${rejectTarget.referenceNo}` : 'Reject Request'}
        subtitle="Optionally include a reason shown to the clinic owner on their Your Plan page."
        size="sm"
      >
        {rejectTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void (async () => {
                setRejectSaving(true);
                await rejectSubscriptionRequest(rejectTarget.id, rejectReason.trim() || undefined);
                setRejectSaving(false);
                setRejectTarget(null);
                setRejectReason('');
              })();
            }}
            className="space-y-4"
          >
            <FormField label="Reason for rejection (optional)">
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Transaction ID not found or unclear payment screenshot"
                className={inputClass}
              />
            </FormField>
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
              <button type="button" onClick={() => setRejectTarget(null)} className={btnSecondary}>
                Cancel
              </button>
              <button type="submit" disabled={rejectSaving} className={btnDanger}>
                {rejectSaving ? 'Rejecting...' : 'Confirm Reject'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Delete Request / Order Permanently Modal */}
      <Modal
        open={Boolean(deleteReqTarget)}
        onClose={() => {
          if (deleteReqSaving) return;
          setDeleteReqTarget(null);
          setDeleteReqError('');
        }}
        title="Delete request permanently?"
        subtitle={
          deleteReqTarget
            ? `${deleteReqTarget.clinicName} · ${deleteReqTarget.referenceNo}`
            : undefined
        }
        size="sm"
      >
        {deleteReqTarget && (
          <div className="space-y-4">
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900 leading-relaxed">
              This will permanently delete the <strong>{deleteReqTarget.status}</strong> request for{' '}
              <strong>{deleteReqTarget.clinicName}</strong> (
              <span className="font-mono text-xs">{deleteReqTarget.referenceNo}</span>). This action
              cannot be undone.
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Only the request/order record and its attached payment proof are deleted. Any
              already-provisioned clinic workspace and its patient, appointment, or billing data
              will <strong>not</strong> be deleted.
            </p>
            {deleteReqError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-700"
              >
                {deleteReqError}
              </div>
            )}
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deleteReqSaving}
                onClick={() => {
                  setDeleteReqTarget(null);
                  setDeleteReqError('');
                }}
                className={btnSecondary}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteReqSaving}
                onClick={() => {
                  void (async () => {
                    setDeleteReqSaving(true);
                    setDeleteReqError('');
                    const res = await deleteSubscriptionRequest(deleteReqTarget.id);
                    setDeleteReqSaving(false);
                    if (res.ok) {
                      setDeleteReqTarget(null);
                    } else {
                      setDeleteReqError(res.error || 'Could not delete request.');
                    }
                  })();
                }}
                className={btnDanger}
              >
                <Trash2 className="w-4 h-4" />
                {deleteReqSaving ? 'Deleting...' : 'Delete permanently'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Website API Connect & Key Modal */}
      <Modal
        open={Boolean(apiTarget)}
        onClose={() => {
          setApiTarget(null);
          setApiGeneratedKey('');
          setApiError('');
        }}
        title={apiTarget ? `Website API — ${apiTarget.name}` : 'Website API'}
        subtitle="Manage external website connect: slug, allowed domains, enable toggle, and clinic API key."
        size="lg"
      >
        {apiTarget && (
          <div className="space-y-5">
            {apiError && (
              <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
                {apiError}
              </div>
            )}

            {!isProPlan(apiTarget.plan) && (
              <div className="px-3.5 py-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium">
                This clinic is on the <strong>{apiTarget.plan}</strong> plan. Switch the clinic to <strong>Pro</strong> via Edit before enabling external website connect.
              </div>
            )}

            {apiTarget.id === 'clinic_demo_1' && (
              <div className="px-3.5 py-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900 space-y-1">
                <div className="font-bold">Connected Demo Clinic Exception (Shifa Care)</div>
                <div>
                  Seeded demo key:{' '}
                  <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-teal-200 font-semibold">
                    msk_demo_shifa_care_public_2026
                  </code>{' '}
                  (Demo only — safe to share with <span className="font-mono">shifa-care-clinic.pages.dev</span>).
                </div>
              </div>
            )}

            <form onSubmit={handleSaveWebsiteApi} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <FormField label="Clinic Slug" required>
                  <input
                    type="text"
                    value={apiSlug}
                    onChange={(e) => setApiSlug(slugifyClinicName(e.target.value))}
                    placeholder="clinic-slug"
                    className={`${inputClass} font-mono`}
                  />
                </FormField>
                <FormField label="Custom Domain (optional)">
                  <input
                    type="text"
                    value={apiCustomDomain}
                    onChange={(e) => setApiCustomDomain(e.target.value)}
                    placeholder="clinic.pk"
                    className={`${inputClass} font-mono`}
                  />
                </FormField>
              </div>

              <FormField label="Allowed Domain / Origins (comma-separated, e.g. myclinic.pk, shifa-care-clinic.pages.dev)">
                <input
                  type="text"
                  value={apiAllowedOrigins}
                  onChange={(e) => setApiAllowedOrigins(e.target.value)}
                  placeholder="myclinic.pk, www.myclinic.pk"
                  className={`${inputClass} font-mono text-xs`}
                />
              </FormField>

              <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isProPlan(apiTarget.plan)}
                  checked={isProPlan(apiTarget.plan) && apiWebsiteEnabled}
                  onChange={(e) => setApiWebsiteEnabled(e.target.checked)}
                  className="w-4 h-4 accent-teal-700"
                />
                Enable External Website Connect (requires Pro plan + valid X-Api-Key)
              </label>

              <div className="flex justify-end">
                <button type="submit" disabled={apiWorking} className={btnSecondary}>
                  <Save className="w-4 h-4" />
                  {apiWorking ? 'Saving...' : 'Save Website Settings'}
                </button>
              </div>
            </form>

            {/* Platform-Admin API Key Management */}
            <div className="border-t border-slate-200 pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Clinic Public API Key</h3>
                  <p className="text-xs text-slate-500">
                    Required in <span className="font-mono">X-Api-Key</span> header for external website requests. Plaintext key is shown once.
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold px-2.5 py-1 rounded border ${
                    apiTarget.hasApiKey
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                >
                  {apiTarget.hasApiKey ? `Active (${apiTarget.apiKeyPrefix || 'issued'})` : 'No API Key'}
                </span>
              </div>

              {apiGeneratedKey && (
                <div className="rounded-xl bg-amber-50 border-2 border-amber-300 p-3.5 space-y-2">
                  <div className="text-xs font-bold text-amber-900 uppercase tracking-wide">
                    Copy API Key Now — Shown Once
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <code className="flex-1 px-3 py-2 rounded-lg bg-white border border-amber-200 font-mono text-xs text-slate-900 break-all">
                      {apiGeneratedKey}
                    </code>
                    <button
                      type="button"
                      onClick={() => void copyText(apiGeneratedKey, 'Clinic API key')}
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
                  disabled={apiWorking}
                  onClick={() => void handleGenerateClinicKey()}
                  className={btnPrimary}
                >
                  <KeyRound className="w-4 h-4" />
                  {apiTarget.hasApiKey ? 'Regenerate API Key' : 'Generate API Key'}
                </button>
                {apiTarget.hasApiKey && (
                  <button
                    type="button"
                    disabled={apiWorking}
                    onClick={() => void handleRevokeClinicKey()}
                    className={btnDanger}
                  >
                    <Trash2 className="w-4 h-4" />
                    Revoke API Key
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Demo Data Cleanup Modal (Shifa Care Demo Clinic Only) */}
      <Modal
        open={cleanupOpen}
        onClose={() => setCleanupOpen(false)}
        title="Data Cleanup — Shifa Care Demo"
        subtitle="Remove verification/test bookings and test orders in shifa-care while keeping seeded demo records intact."
        size="md"
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <div className="space-y-1">
              <div className="font-bold">Demo Clinic Only (clinic_demo_1 / shifa-care)</div>
              <p>
                Deletes non-seed patients, appointments, advance proofs, bills, vitals, prescriptions, and test/unprovisioned orders created during testing. Seeded Shifa Care demo records, Pro plan, and real client clinics are never removed.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Current Database Counts</span>
              {cleanupCountsLoading && <span className="text-slate-400">Loading...</span>}
            </div>
            {cleanupCounts && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {[
                  ['Clinics', cleanupCounts.clinics],
                  ['Users', cleanupCounts.users],
                  ['Patients', cleanupCounts.patients],
                  ['Appointments', cleanupCounts.appointments],
                  ['Bills', cleanupCounts.bills],
                  ['Orders', cleanupCounts.orders],
                  ['Doctors', cleanupCounts.doctors],
                  ['Services', cleanupCounts.services],
                ].map(([label, val]) => (
                  <div key={String(label)} className="bg-white rounded-lg border border-slate-200 px-2.5 py-2">
                    <div className="text-slate-500 text-[11px]">{label}</div>
                    <div className="font-mono font-bold text-slate-900 text-sm">{val}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {cleanupResult && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-900 space-y-1">
              <div className="font-bold">Cleanup Completed Successfully</div>
              <div className="font-mono">
                {Object.entries(cleanupResult.deleted || {})
                  .filter(([, count]) => Number(count) > 0)
                  .map(([k, v]) => `${k}: -${v}`)
                  .join(' · ') || 'No extra test records found (already clean).'}
              </div>
            </div>
          )}

          {cleanupError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {cleanupError}
            </div>
          )}

          <form onSubmit={handleRunCleanup} className="space-y-3">
            <FormField label='Type "CLEAN SHIFA CARE" to confirm' required>
              <input
                type="text"
                value={cleanupConfirmText}
                onChange={(e) => setCleanupConfirmText(e.target.value)}
                placeholder="CLEAN SHIFA CARE"
                className={`${inputClass} font-mono`}
              />
            </FormField>
            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-1">
              <button type="button" onClick={() => setCleanupOpen(false)} className={btnSecondary}>
                Close
              </button>
              <button
                type="submit"
                disabled={cleanupBusy || cleanupConfirmText.trim() !== 'CLEAN SHIFA CARE'}
                className={btnDanger}
              >
                <Trash2 className="w-4 h-4" />
                {cleanupBusy ? 'Cleaning...' : 'Clean Demo Test Data'}
              </button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
};
