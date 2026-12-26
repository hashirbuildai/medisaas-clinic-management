import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  ClinicDataState,
  Patient,
  Doctor,
  Appointment,
  AppointmentServiceItem,
  AppointmentSource,
  AppointmentStatus,
  Prescription,
  VitalRecord,
  Bill,
  BillLineItem,
  BillStatus,
  UnpaidBooking,
  PaymentMethod,
  ManualPaymentMethod,
  StaffMember,
  ClinicSettings,
  PlanTier,
  BillingCycle,
  ToastMessage,
  UserRole,
  AuthUser,
  FileCategory,
  PatientFile,
  InboxMessageType,
  InboxPriority,
  InboxStatus,
  TreatmentVisitItem,
  InboxMessage,
  NotificationAudience,
  NotificationPriority,
  ClinicNotification,
  NotificationRecipient,
  SubscriptionRequest,
  ClientClinic,
  ClinicStatus,
  PlanConfig,
  ClinicUser,
  DatabaseCounts,
  DemoCleanupResult,
} from './types';
import { createSeedData } from './seed';
import {
  DEFAULT_ADVANCE_PAYMENT_DETAILS,
  DEFAULT_ADVANCE_PERCENT,
  DEFAULT_ADVANCE_THRESHOLD,
  PLAN_CATALOG,
  computeAdvanceAmount,
  computeExpiryDate,
  computePlanPrice,
  generateId,
  getClinicAccessBlockMessage,
  isClinicAdminRole,
  isProPlan,
  normalizeClinicStatus,
  normalizePhoneDigits,
  normalizeRole,
  slugifyClinicName,
  todayISO,
} from './utils';
import { apiRequest } from './api';
import {
  saveDemoFileDataUrl,
  getDemoFileDataUrl,
  deleteDemoFileDataUrl,
  fileToDataUrl,
} from './fileDb';

const STORAGE_KEY = 'medisaas_clinic_data_v3';
const LEGACY_STORAGE_KEYS = ['medisaas_clinic_data_v2', 'medisaas_clinic_data_v1'];

export type DataMode = 'checking' | 'api' | 'demo';

export type DemoLoginKey =
  | 'platform_admin'
  | 'super_admin'
  | 'first_login'
  | 'admin'
  | 'doctor'
  | 'receptionist';

interface SignupInput {
  clinicName: string;
  ownerName: string;
  email: string;
  phone: string;
  city: string;
  password: string;
  plan: PlanTier;
}

export interface SubmitSubscriptionInput {
  clinicName: string;
  ownerName: string;
  email: string;
  phone: string;
  city: string;
  plan: PlanTier;
  billingCycle?: BillingCycle;
  paymentMethod: ManualPaymentMethod;
  transactionId: string;
  notes?: string;
  screenshotFile?: File | null;
}

export interface ProvisionClinicInput {
  clinicName: string;
  slug?: string;
  ownerName: string;
  email: string;
  phone: string;
  city: string;
  plan: PlanTier;
  billingCycle?: BillingCycle;
  primaryColor: string;
  logoDataUrl?: string;
  customDomain?: string;
  websiteEnabled?: boolean;
  allowedOrigins?: string;
  guidanceVideoUrl?: string;
  expiresAt?: string;
  username: string;
  tempPassword: string;
}

export interface EditClinicInput {
  name: string;
  slug?: string;
  ownerName: string;
  email: string;
  phone: string;
  city: string;
  plan: PlanTier;
  billingCycle?: BillingCycle;
  primaryColor: string;
  logoDataUrl?: string;
  customDomain?: string;
  websiteEnabled?: boolean;
  allowedOrigins?: string;
  guidanceVideoUrl?: string;
  expiresAt?: string;
}

export interface IssuedCredentials {
  clinicName: string;
  slug?: string;
  ownerName: string;
  username: string;
  email: string;
  phone: string;
  tempPassword: string;
  plan: PlanTier;
}

export interface PublicDemoBookingInput {
  doctorId: string;
  date: string;
  time: string;
  patientName: string;
  phone: string;
  reason?: string;
  source?: AppointmentSource;
  serviceIds?: string[];
  paymentMethod?: ManualPaymentMethod;
  transactionId?: string;
  screenshotDataUrl?: string;
  screenshotName?: string;
  screenshotType?: string;
}

export interface PublicDemoBookingResult {
  ok: boolean;
  error?: string;
  booking?: {
    tokenNumber: number;
    doctorName: string;
    doctorRoom: string;
    feePkr: number;
    services?: AppointmentServiceItem[];
    billTotal: number;
    advanceRequired: boolean;
    advanceAmount: number;
    remainingDue: number;
    paymentStatus: Appointment['paymentStatus'];
    paymentMethod?: string;
    transactionId?: string;
    date: string;
    time: string;
    status: AppointmentStatus;
    phone: string;
    patientName: string;
  };
}

export interface SubmitPlanUpgradeInput {
  toPlan: PlanTier;
  paymentMethod: ManualPaymentMethod;
  transactionId: string;
  notes?: string;
  screenshotFile?: File | null;
}

export interface CreateClinicUserInput {
  name: string;
  email: string;
  username?: string;
  phone?: string;
  role: UserRole;
  tempPassword: string;
  doctorId?: string;
}

export interface AddDoctorWithLoginInput extends Omit<Doctor, 'id'> {
  enableLogin?: boolean;
  loginEmail?: string;
  loginUsername?: string;
  tempPassword?: string;
}

export interface SendInboxMessageInput {
  messageType: InboxMessageType;
  patientId?: string;
  doctorId?: string;
  subject: string;
  message: string;
  priority: InboxPriority;
  diagnosis?: string;
  treatmentPlan?: string;
  visits?: Array<{
    id?: string;
    date: string;
    time: string;
    reason: string;
    feeEstimate?: number;
    notes?: string;
  }>;
  attachmentFile?: File | null;
}

export interface BookVisitSelectionInput {
  id: string;
  date: string;
  time: string;
  reason?: string;
  feeEstimate?: number;
  book: boolean;
  skip?: boolean;
}

export interface SendNotificationInput {
  title: string;
  message: string;
  audience: NotificationAudience;
  targetUserId?: string;
  priority: NotificationPriority;
  link?: string;
}

interface StoreContextValue {
  state: ClinicDataState;
  dataMode: DataMode;
  lastSyncedAt: Date | null;
  clinicUsers: ClinicUser[];
  clinicPlanRequests: SubscriptionRequest[];
  inboxUnreadCount: number;
  notificationUnreadCount: number;
  visibleNotifications: ClinicNotification[];
  notificationRecipients: NotificationRecipient[];
  toasts: ToastMessage[];
  showToast: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  // Auth
  login: (
    identifier: string,
    password: string,
    clinicSlug?: string
  ) => Promise<{ ok: boolean; user?: AuthUser; error?: string }>;
  demoLogin: (
    key: DemoLoginKey,
    clinicSlug?: string
  ) => Promise<{ ok: boolean; user?: AuthUser; error?: string }>;
  signup: (input: SignupInput) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  changeCredentials: (input: {
    username: string;
    password: string;
    confirmPassword: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  markGuidanceSeen: () => Promise<void>;
  // Patients
  addPatient: (patient: Omit<Patient, 'id' | 'mrn' | 'createdAt' | 'lastVisit'>) => Patient;
  updatePatient: (id: string, updates: Partial<Omit<Patient, 'id' | 'mrn'>>) => void;
  deletePatient: (id: string) => void;
  // Vitals & Prescriptions
  addVital: (vital: Omit<VitalRecord, 'id'>) => void;
  addPrescription: (rx: Omit<Prescription, 'id'>) => void;
  // Appointments
  bookAppointment: (input: {
    patientId: string;
    doctorId: string;
    date: string;
    time: string;
    reason: string;
    source?: AppointmentSource;
  }) => Appointment | null;
  updateAppointmentStatus: (id: string, status: AppointmentStatus) => void;
  verifyAppointmentAdvance: (appointmentId: string) => Promise<{ ok: boolean; error?: string }>;
  rejectAppointmentAdvance: (appointmentId: string, reason: string) => Promise<{ ok: boolean; error?: string }>;
  resolveAdvanceScreenshotUrl: (apt: Appointment, download?: boolean) => Promise<string | null>;
  callNextToken: (doctorId?: string, date?: string) => Appointment | null;
  // Doctors
  addDoctor: (doc: AddDoctorWithLoginInput) => Promise<{ ok: boolean; error?: string }>;
  updateDoctor: (id: string, updates: Partial<Omit<Doctor, 'id'>>) => Promise<{ ok: boolean; error?: string }>;
  manageDoctorLogin: (
    doctorId: string,
    payload: {
      enableLogin?: boolean;
      loginEmail?: string;
      loginUsername?: string;
      tempPassword?: string;
      loginActive?: boolean;
      resetLoginPassword?: string;
    }
  ) => Promise<{ ok: boolean; error?: string }>;
  toggleDoctorAvailability: (id: string) => void;
  // Billing
  fetchUnpaidBookings: (patientId?: string, appointmentId?: string) => Promise<UnpaidBooking[]>;
  createBill: (input: {
    patientId: string;
    doctorId: string;
    date: string;
    items: Omit<BillLineItem, 'id'>[];
    discount: number;
    taxPercent?: number;
    paidAmount: number;
    amountReceivedNow?: number;
    appointmentId?: string;
    advancePaid?: number;
    paymentMethod: PaymentMethod;
    notes?: string;
  }) => Promise<{ ok: boolean; bill?: Bill; error?: string; existingBillId?: string }>;
  payBillBalance: (
    billId: string,
    payload: {
      amountReceived?: number;
      additionalItems?: Omit<BillLineItem, 'id'>[];
      discount?: number;
      paymentMethod?: PaymentMethod;
      notes?: string;
    }
  ) => Promise<{ ok: boolean; bill?: Bill; error?: string }>;
  markBillPaid: (id: string, method?: PaymentMethod) => Promise<void>;
  // Doctor-Admin Inbox & Notifications
  refreshInbox: () => Promise<void>;
  sendInboxMessage: (
    input: SendInboxMessageInput
  ) => Promise<{ ok: boolean; message?: InboxMessage; error?: string }>;
  replyInboxMessage: (
    id: string,
    adminReply: string,
    status?: InboxStatus
  ) => Promise<{ ok: boolean; message?: InboxMessage; error?: string }>;
  markInboxRead: (id: string) => Promise<void>;
  bookInboxVisits: (
    id: string,
    visits: BookVisitSelectionInput[]
  ) => Promise<{ ok: boolean; createdCount?: number; message?: InboxMessage; error?: string }>;
  resolveInboxAttachmentUrl: (msg: InboxMessage, download?: boolean) => Promise<string | null>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  sendBroadcastNotification: (
    input: SendNotificationInput
  ) => Promise<{ ok: boolean; error?: string }>;
  // Staff & Users
  addStaff: (
    member: Omit<StaffMember, 'id'> & { password?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  toggleStaffActive: (id: string) => void;
  loadClinicUsers: () => Promise<void>;
  createClinicUser: (input: CreateClinicUserInput) => Promise<{ ok: boolean; error?: string }>;
  updateClinicUser: (
    userId: string,
    updates: { active?: boolean; role?: UserRole; name?: string }
  ) => Promise<{ ok: boolean; error?: string }>;
  resetClinicUserPassword: (userId: string, tempPassword: string) => Promise<{ ok: boolean; error?: string }>;
  deleteClinicUser: (userId: string) => Promise<{ ok: boolean; error?: string }>;
  // Clinic Plan Upgrades
  loadMyPlan: () => Promise<void>;
  submitPlanUpgradeRequest: (
    input: SubmitPlanUpgradeInput
  ) => Promise<{ ok: boolean; request?: SubscriptionRequest; error?: string }>;
  // External Website & API Key (Platform Admin managed)
  generateClinicApiKey: () => Promise<{ ok: boolean; apiKey?: string; prefix?: string; error?: string }>;
  revokeClinicApiKey: () => Promise<{ ok: boolean; error?: string }>;
  updateApiSettings: (input: {
    allowedOrigins?: string;
    doctorCanEditFee?: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  generatePlatformClinicApiKey: (
    clinicId: string
  ) => Promise<{ ok: boolean; apiKey?: string; apiKeyPrefix?: string; apiKeyCreatedAt?: string; error?: string }>;
  updatePlatformClinicWebsiteApi: (
    clinicId: string,
    input: {
      slug: string;
      allowedOrigins: string;
      customDomain?: string;
      websiteEnabled: boolean;
    }
  ) => Promise<{ ok: boolean; slug?: string; error?: string }>;
  revokePlatformClinicApiKey: (clinicId: string) => Promise<{ ok: boolean; error?: string }>;
  fetchSetupCounts: () => Promise<{ ok: boolean; counts?: DatabaseCounts; error?: string }>;
  runDemoDataCleanup: (
    confirmText: string
  ) => Promise<{ ok: boolean; result?: DemoCleanupResult; error?: string }>;
  // Files
  uploadPatientFile: (input: {
    patientId: string;
    category: FileCategory;
    title: string;
    date: string;
    file: File;
  }) => Promise<{ ok: boolean; error?: string }>;
  deletePatientFile: (id: string) => Promise<void>;
  resolveFileUrl: (file: PatientFile, inline?: boolean) => Promise<string | null>;
  // Guidance Video
  uploadGuidanceVideo: (
    title: string,
    file: File
  ) => Promise<{ ok: boolean; error?: string }>;
  resolveGuidanceVideoUrl: () => Promise<string | null>;
  // Sales & Platform Admin
  submitSubscriptionRequest: (
    input: SubmitSubscriptionInput
  ) => Promise<{ ok: boolean; request?: SubscriptionRequest; error?: string }>;
  loadPlatformData: () => Promise<void>;
  resolveScreenshotUrl: (req: SubscriptionRequest, download?: boolean) => Promise<string | null>;
  approveSubscriptionRequest: (
    reqId: string,
    input: ProvisionClinicInput
  ) => Promise<{ ok: boolean; upgraded?: boolean; credentials?: IssuedCredentials; error?: string }>;
  rejectSubscriptionRequest: (reqId: string, reason?: string) => Promise<void>;
  deleteSubscriptionRequest: (reqId: string) => Promise<{ ok: boolean; error?: string }>;
  createClientClinic: (
    input: ProvisionClinicInput
  ) => Promise<{ ok: boolean; credentials?: IssuedCredentials; error?: string }>;
  updateClientClinic: (
    clinicId: string,
    input: EditClinicInput
  ) => Promise<{ ok: boolean; error?: string }>;
  setClinicStatus: (
    clinicId: string,
    status: Exclude<ClinicStatus, 'suspended'>
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteClientClinic: (clinicId: string) => Promise<{ ok: boolean; error?: string }>;
  toggleClinicStatus: (clinicId: string) => Promise<void>;
  resetClinicSuperAdminPassword: (
    clinicId: string,
    newTempPassword: string
  ) => Promise<{ ok: boolean; credentials?: IssuedCredentials; error?: string }>;
  updatePlans: (plans: PlanConfig[]) => Promise<{ ok: boolean; error?: string }>;
  // Settings & Media
  updateSettings: (updates: Partial<ClinicSettings>) => void;
  uploadPublicMedia: (file: File) => Promise<{ ok: boolean; url?: string; error?: string }>;
  bookPublicDemoAppointment: (slug: string, input: PublicDemoBookingInput) => PublicDemoBookingResult;
  reuploadPublicDemoAdvance: (
    slug: string,
    input: {
      phone: string;
      tokenNumber: number;
      paymentMethod: ManualPaymentMethod;
      transactionId: string;
      screenshotDataUrl: string;
      screenshotName: string;
      screenshotType: string;
    }
  ) => { ok: boolean; error?: string };
  refreshAppointments: () => Promise<void>;
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function normalizeSettings(raw: Partial<ClinicSettings> | undefined, fallback: ClinicSettings): ClinicSettings {
  return {
    ...fallback,
    ...(raw || {}),
    slug: raw?.slug || fallback.slug || slugifyClinicName(raw?.clinicName || fallback.clinicName || 'clinic'),
    logoInitials: (raw?.logoInitials || fallback.logoInitials || 'MS').slice(0, 3).toUpperCase(),
    primaryColor: raw?.primaryColor || fallback.primaryColor || '#0F766E',
    taxPercent: Number.isFinite(Number(raw?.taxPercent)) ? Number(raw?.taxPercent) : 0,
    guidanceVideoTitle:
      raw?.guidanceVideoTitle || fallback.guidanceVideoTitle || 'Getting Started with MediSaaS',
    services: Array.isArray(raw?.services) ? raw.services : fallback.services || [],
    gallery: Array.isArray(raw?.gallery) ? raw.gallery : fallback.gallery || [],
    faqs: Array.isArray(raw?.faqs) ? raw.faqs : fallback.faqs || [],
    reviews: Array.isArray(raw?.reviews) ? raw.reviews : fallback.reviews || [],
    websiteEnabled:
      raw?.websiteEnabled !== undefined ? Boolean(raw.websiteEnabled) : Boolean(fallback.websiteEnabled),
    advanceThreshold: Number.isFinite(Number(raw?.advanceThreshold))
      ? Math.max(0, Number(raw?.advanceThreshold))
      : fallback.advanceThreshold ?? DEFAULT_ADVANCE_THRESHOLD,
    advancePercent: Number.isFinite(Number(raw?.advancePercent))
      ? Math.max(1, Math.min(50, Number(raw?.advancePercent)))
      : fallback.advancePercent ?? DEFAULT_ADVANCE_PERCENT,
    advancePaymentDetails:
      raw?.advancePaymentDetails !== undefined && String(raw.advancePaymentDetails).trim() !== ''
        ? String(raw.advancePaymentDetails)
        : fallback.advancePaymentDetails || DEFAULT_ADVANCE_PAYMENT_DETAILS,
  };
}

function loadInitialState(): ClinicDataState {
  const seed = createSeedData();
  try {
    const rawCurrent = localStorage.getItem(STORAGE_KEY);
    const raw =
      rawCurrent ||
      LEGACY_STORAGE_KEYS.map((k) => localStorage.getItem(k)).find(Boolean) ||
      null;
    if (raw) {
      const parsed = JSON.parse(raw) as ClinicDataState;
      if (parsed && Array.isArray(parsed.patients) && parsed.settings) {
        const isLegacy = !rawCurrent;
        const mergedAccounts = [...(Array.isArray(parsed.accounts) ? parsed.accounts : [])].map((a) => ({
          ...a,
          role: normalizeRole(a.role),
          plan: isLegacy && a.clinicId === 'clinic_demo_1' ? ('Pro' as PlanTier) : a.plan,
        }));
        for (const seedAcc of seed.accounts) {
          if (!mergedAccounts.some((a) => a.email.toLowerCase() === seedAcc.email.toLowerCase())) {
            mergedAccounts.push(seedAcc);
          }
        }
        const mergedClinics = Array.isArray(parsed.clientClinics)
          ? parsed.clientClinics.map((c) => {
              const baseSlug = c.slug || slugifyClinicName(c.name);
              const nextPlan = isLegacy && c.id === 'clinic_demo_1' ? ('Pro' as PlanTier) : c.plan;
              return {
                ...c,
                slug: c.id === 'clinic_demo_1' ? c.slug || 'shifa-care' : baseSlug,
                plan: nextPlan,
                billingCycle: 'monthly' as BillingCycle,
                status: normalizeClinicStatus(c.status),
                websiteEnabled:
                  c.websiteEnabled !== undefined
                    ? Boolean(c.websiteEnabled)
                    : c.id === 'clinic_demo_1',
                usersCount: c.usersCount ?? 1,
                patientsCount: c.patientsCount ?? 0,
              };
            })
          : seed.clientClinics;
        const mergedDoctors = Array.isArray(parsed.doctors)
          ? parsed.doctors.map((d) => {
              const seedDoc = seed.doctors.find((sd) => sd.id === d.id);
              return {
                ...d,
                bio: d.bio ?? seedDoc?.bio ?? '',
                showOnWebsite: d.showOnWebsite !== undefined ? Boolean(d.showOnWebsite) : true,
              };
            })
          : seed.doctors;
        const nextPlans =
          !isLegacy && Array.isArray(parsed.plans) && parsed.plans.length > 0
            ? parsed.plans.map((p) => ({ ...p, yearlyPkr: null }))
            : PLAN_CATALOG.map((p) => ({ ...p, features: [...p.features] }));
        const normalizedSettings = normalizeSettings(parsed.settings, seed.settings);
        if (isLegacy) {
          normalizedSettings.plan = 'Pro';
          normalizedSettings.slug = normalizedSettings.slug || 'shifa-care';
          normalizedSettings.websiteEnabled = true;
        }
        return {
          ...parsed,
          doctors: mergedDoctors,
          files: Array.isArray(parsed.files) ? parsed.files : seed.files,
          inboxMessages: Array.isArray(parsed.inboxMessages)
            ? parsed.inboxMessages
            : seed.inboxMessages,
          notifications: Array.isArray(parsed.notifications)
            ? parsed.notifications
            : seed.notifications,
          staff: Array.isArray(parsed.staff)
            ? parsed.staff.map((s) => ({ ...s, role: normalizeRole(s.role) }))
            : seed.staff,
          accounts: mergedAccounts,
          subscriptionRequests:
            !isLegacy && Array.isArray(parsed.subscriptionRequests)
              ? parsed.subscriptionRequests
              : seed.subscriptionRequests,
          clientClinics: mergedClinics,
          plans: nextPlans,
          settings: normalizedSettings,
          currentUser: parsed.currentUser
            ? { ...parsed.currentUser, role: normalizeRole(parsed.currentUser.role) }
            : null,
        };
      }
    }
  } catch {
    // Fallback to seed data if localStorage is unavailable or corrupted
  }
  return seed;
}

function mapApiInboxMessage(raw: Record<string, unknown>): InboxMessage {
  return {
    id: String(raw.id || ''),
    clinicId: raw.clinicId ? String(raw.clinicId) : undefined,
    senderUserId: raw.senderUserId ? String(raw.senderUserId) : undefined,
    senderName: String(raw.senderName || 'Doctor'),
    doctorId: raw.doctorId ? String(raw.doctorId) : undefined,
    doctorName: raw.doctorName ? String(raw.doctorName) : String(raw.senderName || 'Doctor'),
    messageType: (raw.messageType as InboxMessageType) || 'General Message',
    patientId: raw.patientId ? String(raw.patientId) : undefined,
    patientName: raw.patientName ? String(raw.patientName) : '',
    patientMrn: raw.patientMrn ? String(raw.patientMrn) : '',
    patientPhone: raw.patientPhone ? String(raw.patientPhone) : undefined,
    subject: String(raw.subject || ''),
    message: String(raw.message || ''),
    priority: (raw.priority as InboxPriority) || 'Normal',
    diagnosis: raw.diagnosis ? String(raw.diagnosis) : '',
    treatmentPlan: raw.treatmentPlan ? String(raw.treatmentPlan) : '',
    visits: Array.isArray(raw.visits) ? (raw.visits as TreatmentVisitItem[]) : [],
    hasAttachment: Boolean(raw.hasAttachment),
    attachmentName: raw.attachmentName ? String(raw.attachmentName) : '',
    attachmentType: raw.attachmentType ? String(raw.attachmentType) : '',
    status: (raw.status as InboxStatus) || 'New',
    adminRead: raw.readByAdmin !== undefined ? Boolean(raw.readByAdmin) : Boolean(raw.adminRead),
    doctorRead: raw.readByDoctor !== undefined ? Boolean(raw.readByDoctor) : Boolean(raw.doctorRead ?? true),
    adminReply: raw.adminReply ? String(raw.adminReply) : '',
    repliedBy: raw.repliedBy ? String(raw.repliedBy) : undefined,
    repliedAt: raw.repliedAt ? String(raw.repliedAt) : undefined,
    createdAt: String(raw.createdAt || new Date().toISOString()),
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : undefined,
  };
}

function mapApiNotification(raw: Record<string, unknown>): ClinicNotification {
  return {
    id: String(raw.id || ''),
    clinicId: raw.clinicId ? String(raw.clinicId) : undefined,
    senderUserId: raw.senderUserId ? String(raw.senderUserId) : undefined,
    senderName: String(raw.createdByName || raw.senderName || 'System'),
    title: String(raw.title || ''),
    message: String(raw.message || ''),
    category: String(raw.type || raw.category || 'general'),
    audience: (raw.audienceType || raw.audience || 'all_staff') as NotificationAudience,
    targetUserId: raw.targetUserId ? String(raw.targetUserId) : undefined,
    priority: (raw.priority as NotificationPriority) || 'Normal',
    link: raw.link ? String(raw.link) : '',
    read: raw.isRead !== undefined ? Boolean(raw.isRead) : Boolean(raw.read),
    createdAt: String(raw.createdAt || new Date().toISOString()),
  };
}

function isDemoNotificationVisible(n: ClinicNotification, user: AuthUser | null): boolean {
  if (!user || user.role === 'platform_admin') return false;
  const r = normalizeRole(user.role);
  switch (n.audience) {
    case 'all_staff':
      return true;
    case 'admins':
      return r === 'super_admin' || r === 'admin';
    case 'front_desk':
      return r === 'super_admin' || r === 'admin' || r === 'receptionist';
    case 'doctors':
      return r === 'doctor';
    case 'receptionists':
      return r === 'receptionist';
    case 'specific_user':
      return n.targetUserId === user.id;
    default:
      return true;
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<ClinicDataState>(loadInitialState);
  const [dataMode, setDataMode] = useState<DataMode>('demo');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(new Date());
  const [clinicUsers, setClinicUsers] = useState<ClinicUser[]>([]);
  const [clinicPlanRequests, setClinicPlanRequests] = useState<SubscriptionRequest[]>([]);
  const [apiInboxUnread, setApiInboxUnread] = useState<number>(0);
  const [notificationRecipients, setNotificationRecipients] = useState<NotificationRecipient[]>([]);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifBootstrappedRef = useRef<boolean>(false);

  useEffect(() => {
    if (dataMode === 'demo') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [state, dataMode]);

  // Apply personalized clinic primary color to CSS variable
  useEffect(() => {
    const color = state.settings.primaryColor || '#0F766E';
    document.documentElement.style.setProperty('--clinic-primary', color);
  }, [state.settings.primaryColor]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const loadPlatformData = useCallback(async () => {
    if (dataMode !== 'api') return;
    const [reqRes, clinicsRes, plansRes] = await Promise.all([
      apiRequest<{ requests: SubscriptionRequest[] }>('/api/platform/requests'),
      apiRequest<{ clinics: ClientClinic[] }>('/api/platform/clinics'),
      apiRequest<{ plans: PlanConfig[] }>('/api/plans?includeInactive=1'),
    ]);
    setState((prev) => ({
      ...prev,
      subscriptionRequests:
        reqRes.ok && reqRes.data?.requests ? reqRes.data.requests : prev.subscriptionRequests,
      clientClinics:
        clinicsRes.ok && clinicsRes.data?.clinics ? clinicsRes.data.clinics : prev.clientClinics,
      plans: plansRes.ok && plansRes.data?.plans?.length ? plansRes.data.plans : prev.plans,
    }));
  }, [dataMode]);

  const hydrateFromApi = useCallback(async (user: AuthUser) => {
    const normalizedUser: AuthUser = { ...user, role: normalizeRole(user.role) };
    if (normalizedUser.role === 'platform_admin') {
      const [reqRes, clinicsRes, plansRes] = await Promise.all([
        apiRequest<{ requests: SubscriptionRequest[] }>('/api/platform/requests'),
        apiRequest<{ clinics: ClientClinic[] }>('/api/platform/clinics'),
        apiRequest<{ plans: PlanConfig[] }>('/api/plans?includeInactive=1'),
      ]);
      setState((prev) => ({
        ...prev,
        currentUser: normalizedUser,
        subscriptionRequests:
          reqRes.ok && reqRes.data?.requests ? reqRes.data.requests : prev.subscriptionRequests,
        clientClinics:
          clinicsRes.ok && clinicsRes.data?.clinics ? clinicsRes.data.clinics : prev.clientClinics,
        plans: plansRes.ok && plansRes.data?.plans?.length ? plansRes.data.plans : prev.plans,
      }));
      return;
    }

    const seed = createSeedData();
    const canViewInbox =
      normalizedUser.role === 'super_admin' ||
      normalizedUser.role === 'admin' ||
      normalizedUser.role === 'receptionist' ||
      normalizedUser.role === 'doctor';
    const [
      settingsRes,
      patientsRes,
      doctorsRes,
      aptsRes,
      rxRes,
      vitalsRes,
      billsRes,
      filesRes,
      staffRes,
      inboxRes,
      notifRes,
    ] = await Promise.all([
      apiRequest<{ settings: ClinicSettings }>('/api/settings'),
      apiRequest<{ patients: Patient[] }>('/api/patients'),
      apiRequest<{ doctors: Doctor[] }>('/api/doctors'),
      apiRequest<{ appointments: Appointment[] }>('/api/appointments'),
      apiRequest<{ prescriptions: Prescription[] }>('/api/prescriptions'),
      apiRequest<{ vitals: VitalRecord[] }>('/api/vitals'),
      apiRequest<{ bills: Bill[] }>('/api/bills'),
      apiRequest<{ files: PatientFile[] }>('/api/files'),
      isClinicAdminRole(normalizedUser.role)
        ? apiRequest<{ staff: StaffMember[] }>('/api/staff')
        : Promise.resolve({ available: true, ok: false, status: 403, data: undefined }),
      canViewInbox
        ? apiRequest<{ messages: Record<string, unknown>[]; unreadCount: number }>('/api/inbox')
        : Promise.resolve({ available: true, ok: false, status: 403, data: undefined }),
      apiRequest<{
        notifications: Record<string, unknown>[];
        unreadCount: number;
        recipients?: NotificationRecipient[];
      }>('/api/notifications'),
    ]);

    const mappedNotifications =
      notifRes.ok && notifRes.data?.notifications
        ? notifRes.data.notifications.map(mapApiNotification)
        : null;
    if (mappedNotifications) {
      seenNotifIdsRef.current = new Set(mappedNotifications.map((n) => n.id));
      notifBootstrappedRef.current = true;
    }
    if (inboxRes.ok && inboxRes.data) {
      setApiInboxUnread(Number(inboxRes.data.unreadCount || 0));
    }
    if (notifRes.ok && notifRes.data?.recipients) {
      setNotificationRecipients(
        notifRes.data.recipients.map((r) => ({ ...r, role: normalizeRole(r.role) }))
      );
    }

    setState((prev) => ({
      ...prev,
      currentUser: normalizedUser,
      settings: settingsRes.ok && settingsRes.data?.settings
        ? normalizeSettings(settingsRes.data.settings, seed.settings)
        : prev.settings,
      patients: patientsRes.ok && patientsRes.data?.patients ? patientsRes.data.patients : prev.patients,
      doctors: doctorsRes.ok && doctorsRes.data?.doctors ? doctorsRes.data.doctors : prev.doctors,
      appointments: aptsRes.ok && aptsRes.data?.appointments ? aptsRes.data.appointments : prev.appointments,
      prescriptions: rxRes.ok && rxRes.data?.prescriptions ? rxRes.data.prescriptions : prev.prescriptions,
      vitals: vitalsRes.ok && vitalsRes.data?.vitals ? vitalsRes.data.vitals : prev.vitals,
      bills: billsRes.ok && billsRes.data?.bills ? billsRes.data.bills : prev.bills,
      files: filesRes.ok && filesRes.data?.files ? filesRes.data.files : prev.files,
      inboxMessages:
        inboxRes.ok && inboxRes.data?.messages
          ? inboxRes.data.messages.map(mapApiInboxMessage)
          : prev.inboxMessages,
      notifications: mappedNotifications || prev.notifications,
      staff:
        staffRes.ok && staffRes.data?.staff
          ? staffRes.data.staff.map((s) => ({ ...s, role: normalizeRole(s.role) }))
          : prev.staff,
    }));
  }, []);

  // Probe Cloudflare Pages Functions /api/auth/me + public /api/plans once on boot
  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<{ user: AuthUser }>('/api/auth/me'),
      apiRequest<{ plans: PlanConfig[] }>('/api/plans'),
    ]).then(([authRes, plansRes]) => {
      if (!active) return;
      if (plansRes.ok && plansRes.data?.plans?.length) {
        setState((prev) => ({ ...prev, plans: plansRes.data!.plans }));
      }
      if (authRes.available) {
        setDataMode('api');
        if (authRes.ok && authRes.data?.user) {
          void hydrateFromApi(authRes.data.user);
        }
      } else {
        setDataMode('demo');
      }
    });
    return () => {
      active = false;
    };
  }, [hydrateFromApi]);

  const login = useCallback(
    async (identifier: string, password: string, clinicSlug?: string) => {
      const cleanId = identifier.trim().toLowerCase();
      const cleanSlug = (clinicSlug || '').trim().toLowerCase();

      const apiRes = await apiRequest<{ user: AuthUser; clinicSlug?: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: cleanId,
          username: cleanId,
          password,
          ...(cleanSlug ? { clinicSlug: cleanSlug } : {}),
        }),
      });

      if (apiRes.available) {
        setDataMode('api');
        if (!apiRes.ok || !apiRes.data?.user) {
          return { ok: false, error: apiRes.error || 'Invalid email/username or password.' };
        }
        const user: AuthUser = {
          ...apiRes.data.user,
          role: normalizeRole(apiRes.data.user.role),
          clinicSlug: apiRes.data.user.clinicSlug || apiRes.data.clinicSlug || cleanSlug || undefined,
        };
        await hydrateFromApi(user);
        setLastSyncedAt(new Date());
        showToast(`Welcome back, ${user.name}`);
        return { ok: true, user };
      }

      // Offline localStorage demo fallback
      setDataMode('demo');
      const found = state.accounts.find(
        (acc) =>
          (acc.email.toLowerCase() === cleanId ||
            (acc.username && acc.username.toLowerCase() === cleanId)) &&
          acc.password === password
      );
      if (!found) {
        return { ok: false, error: 'Invalid email/username or password.' };
      }
      // Enforce hold / banned / removed & clinicSlug match for non-platform clinics in demo mode
      let matchedClinic: ClientClinic | undefined;
      if (found.role !== 'platform_admin' && found.clinicId) {
        matchedClinic = state.clientClinics.find((c) => c.id === found.clinicId);
        const blockMsg = getClinicAccessBlockMessage(matchedClinic?.status);
        if (blockMsg) {
          return {
            ok: false,
            error: blockMsg,
          };
        }
        if (cleanSlug && matchedClinic?.slug && matchedClinic.slug.toLowerCase() !== cleanSlug) {
          return {
            ok: false,
            error: 'These credentials belong to a different clinic. Please use your own clinic software link.',
          };
        }
      }
      const user: AuthUser = {
        id: found.id,
        name: found.ownerName,
        username: found.username,
        email: found.email,
        role: normalizeRole(found.role),
        doctorId: found.doctorId,
        clinicId: found.clinicId,
        clinicSlug: matchedClinic?.slug || cleanSlug || 'shifa-care',
        mustChangePassword: Boolean(found.mustChangePassword),
        guidanceSeen: Boolean(found.guidanceSeen),
      };
      setState((prev) => ({
        ...prev,
        currentUser: user,
        settings: matchedClinic
          ? {
              ...prev.settings,
              clinicName: matchedClinic.name,
              slug: matchedClinic.slug || prev.settings.slug,
              ownerName: matchedClinic.ownerName,
              email: matchedClinic.email,
              city: matchedClinic.city,
              phone: matchedClinic.phone,
              plan: matchedClinic.plan,
              expiresAt: matchedClinic.expiresAt,
              primaryColor: matchedClinic.primaryColor || prev.settings.primaryColor,
              logoDataUrl: matchedClinic.logoDataUrl ?? prev.settings.logoDataUrl,
              guidanceVideoUrl:
                matchedClinic.guidanceVideoUrl !== undefined
                  ? matchedClinic.guidanceVideoUrl
                  : prev.settings.guidanceVideoUrl,
            }
          : prev.settings,
      }));
      setLastSyncedAt(new Date());
      showToast(`Welcome back, ${user.name}`);
      return { ok: true, user };
    },
    [state.accounts, state.clientClinics, hydrateFromApi, showToast]
  );

  const demoLogin = useCallback(
    async (
      key: DemoLoginKey,
      clinicSlug?: string
    ): Promise<{ ok: boolean; user?: AuthUser; error?: string }> => {
      const emailMap: Record<DemoLoginKey, string> = {
        platform_admin: 'platform@medisaas.demo',
        super_admin: 'super@medisaas.demo',
        first_login: 'first@medisaas.demo',
        admin: 'admin@medisaas.demo',
        doctor: 'doctor@medisaas.demo',
        receptionist: 'reception@medisaas.demo',
      };
      const pw = key === 'first_login' ? 'temp123' : 'demo123';
      const targetEmail = emailMap[key];

      if (dataMode === 'api') {
        return await login(targetEmail, pw, clinicSlug);
      }

      const found =
        state.accounts.find((a) => a.email === targetEmail) ||
        createSeedData().accounts.find((a) => a.email === targetEmail)!;
      const cleanSlug = (clinicSlug || '').trim().toLowerCase();
      const matchedClinic = state.clientClinics.find((c) => c.id === found.clinicId);
      if (found.role !== 'platform_admin' && found.clinicId) {
        const blockMsg = getClinicAccessBlockMessage(matchedClinic?.status);
        if (blockMsg) {
          return { ok: false, error: blockMsg };
        }
        if (cleanSlug && matchedClinic?.slug && matchedClinic.slug.toLowerCase() !== cleanSlug) {
          return {
            ok: false,
            error: 'These credentials belong to a different clinic. Please use your own clinic software link.',
          };
        }
      }
      const user: AuthUser = {
        id: found.id,
        name: found.ownerName,
        username: found.username,
        email: found.email,
        role: normalizeRole(found.role),
        doctorId: found.doctorId,
        clinicId: found.clinicId,
        clinicSlug:
          found.role === 'platform_admin'
            ? undefined
            : matchedClinic?.slug || cleanSlug || 'shifa-care',
        mustChangePassword: key === 'first_login' ? true : Boolean(found.mustChangePassword),
        guidanceSeen: key === 'first_login' ? false : Boolean(found.guidanceSeen),
      };
      setState((prev) => ({
        ...prev,
        currentUser: user,
      }));
      setLastSyncedAt(new Date());
      showToast(`Signed in as ${user.name}`);
      return { ok: true, user };
    },
    [dataMode, login, state.accounts, state.clientClinics, showToast]
  );

  const signup = useCallback(
    async (input: SignupInput) => {
      const cleanEmail = input.email.trim().toLowerCase();

      const apiRes = await apiRequest<{ user: AuthUser }>('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify({ ...input, email: cleanEmail }),
      });

      if (apiRes.available) {
        setDataMode('api');
        if (!apiRes.ok || !apiRes.data?.user) {
          return { ok: false, error: apiRes.error || 'Could not create clinic account.' };
        }
        await hydrateFromApi(apiRes.data.user);
        showToast(`Clinic account created for ${input.clinicName.trim()}`);
        return { ok: true };
      }

      setDataMode('demo');
      if (state.accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
        return { ok: false, error: 'An account with this email already exists.' };
      }
      const initials =
        input.clinicName
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || '')
          .join('') || 'MS';
      const newAccount = {
        id: generateId('acc'),
        clinicId: 'clinic_demo_1',
        clinicName: input.clinicName.trim(),
        ownerName: input.ownerName.trim(),
        username: cleanEmail.split('@')[0],
        email: cleanEmail,
        phone: input.phone.trim(),
        city: input.city.trim(),
        password: input.password,
        plan: input.plan,
        role: 'super_admin' as UserRole,
        mustChangePassword: false,
        guidanceSeen: false,
      };
      setState((prev) => ({
        ...prev,
        accounts: [...prev.accounts, newAccount],
        settings: {
          ...prev.settings,
          clinicName: newAccount.clinicName,
          logoInitials: initials,
          ownerName: newAccount.ownerName,
          email: newAccount.email,
          phone: newAccount.phone,
          city: newAccount.city,
          plan: newAccount.plan,
        },
        currentUser: {
          id: newAccount.id,
          name: newAccount.ownerName,
          username: newAccount.username,
          email: newAccount.email,
          role: 'super_admin',
          mustChangePassword: false,
          guidanceSeen: false,
        },
      }));
      showToast(`Clinic account created for ${newAccount.clinicName}`);
      return { ok: true };
    },
    [state.accounts, hydrateFromApi, showToast]
  );

  const changeCredentials = useCallback(
    async (input: { username: string; password: string; confirmPassword: string }) => {
      const cleanUsername = input.username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
      if (cleanUsername.length < 4) {
        return { ok: false, error: 'Username must be at least 4 characters.' };
      }
      if (
        input.password.length < 8 ||
        !/[A-Z]/.test(input.password) ||
        !/[a-z]/.test(input.password) ||
        !/\d/.test(input.password)
      ) {
        return { ok: false, error: 'Password must be 8+ characters with uppercase, lowercase, and a number.' };
      }
      if (input.password !== input.confirmPassword) {
        return { ok: false, error: 'Passwords do not match.' };
      }

      if (dataMode === 'api') {
        const res = await apiRequest<{ user: AuthUser }>('/api/auth/change-credentials', {
          method: 'POST',
          body: JSON.stringify({
            username: cleanUsername,
            password: input.password,
            confirmPassword: input.confirmPassword,
          }),
        });
        if (!res.ok || !res.data?.user) {
          return { ok: false, error: res.error || 'Could not update credentials.' };
        }
        setState((prev) => ({
          ...prev,
          currentUser: {
            ...res.data!.user,
            role: normalizeRole(res.data!.user.role),
            mustChangePassword: false,
          },
        }));
        showToast('Username and password updated securely');
        return { ok: true };
      }

      // Demo mode
      setState((prev) => {
        if (!prev.currentUser) return prev;
        return {
          ...prev,
          accounts: prev.accounts.map((a) =>
            a.id === prev.currentUser!.id || a.email === prev.currentUser!.email
              ? { ...a, username: cleanUsername, password: input.password, mustChangePassword: false }
              : a
          ),
          currentUser: {
            ...prev.currentUser,
            username: cleanUsername,
            mustChangePassword: false,
          },
        };
      });
      showToast('Username and password updated securely (demo mode)');
      return { ok: true };
    },
    [dataMode, showToast]
  );

  const markGuidanceSeen = useCallback(async () => {
    if (dataMode === 'api') {
      await apiRequest('/api/auth/guidance-seen', { method: 'POST' });
    }
    setState((prev) => {
      if (!prev.currentUser) return prev;
      return {
        ...prev,
        accounts: prev.accounts.map((a) =>
          a.id === prev.currentUser!.id ? { ...a, guidanceSeen: true } : a
        ),
        currentUser: { ...prev.currentUser, guidanceSeen: true },
      };
    });
  }, [dataMode]);

  const logout = useCallback(() => {
    if (dataMode === 'api') {
      void apiRequest('/api/auth/logout', { method: 'POST' });
    }
    setState((prev) => ({ ...prev, currentUser: null }));
    showToast('You have been logged out', 'info');
  }, [dataMode, showToast]);

  const addPatient = useCallback(
    (input: Omit<Patient, 'id' | 'mrn' | 'createdAt' | 'lastVisit'>) => {
      const nextNum = 2401 + state.patients.length;
      const newPatient: Patient = {
        ...input,
        id: generateId('pat'),
        mrn: `MR-${nextNum}`,
        createdAt: todayISO(),
        lastVisit: todayISO(),
      };
      setState((prev) => ({
        ...prev,
        patients: [newPatient, ...prev.patients],
      }));
      if (dataMode === 'api') {
        void apiRequest<{ patient: Patient }>('/api/patients', {
          method: 'POST',
          body: JSON.stringify(input),
        }).then((res) => {
          if (res.ok && res.data?.patient) {
            setState((prev) => ({
              ...prev,
              patients: prev.patients.map((p) => (p.id === newPatient.id ? res.data!.patient : p)),
            }));
          }
        });
      }
      showToast(`Patient ${newPatient.name} added (${newPatient.mrn})`);
      return newPatient;
    },
    [state.patients.length, dataMode, showToast]
  );

  const updatePatient = useCallback(
    (id: string, updates: Partial<Omit<Patient, 'id' | 'mrn'>>) => {
      setState((prev) => ({
        ...prev,
        patients: prev.patients.map((p) => (p.id === id ? { ...p, ...updates } : p)),
      }));
      if (dataMode === 'api') {
        void apiRequest(`/api/patients/${id}`, {
          method: 'PUT',
          body: JSON.stringify(updates),
        });
      }
      showToast('Patient record updated');
    },
    [dataMode, showToast]
  );

  const deletePatient = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        patients: prev.patients.filter((p) => p.id !== id),
      }));
      if (dataMode === 'api') {
        void apiRequest(`/api/patients/${id}`, { method: 'DELETE' });
      }
      showToast('Patient removed', 'info');
    },
    [dataMode, showToast]
  );

  const addVital = useCallback(
    (vital: Omit<VitalRecord, 'id'>) => {
      const record: VitalRecord = { ...vital, id: generateId('vit') };
      setState((prev) => ({
        ...prev,
        vitals: [record, ...prev.vitals],
      }));
      if (dataMode === 'api') {
        void apiRequest<{ vital: VitalRecord }>('/api/vitals', {
          method: 'POST',
          body: JSON.stringify(vital),
        }).then((res) => {
          if (res.ok && res.data?.vital) {
            setState((prev) => ({
              ...prev,
              vitals: prev.vitals.map((v) => (v.id === record.id ? res.data!.vital : v)),
            }));
          }
        });
      }
      showToast('Vitals recorded');
    },
    [dataMode, showToast]
  );

  const addPrescription = useCallback(
    (rx: Omit<Prescription, 'id'>) => {
      const record: Prescription = { ...rx, id: generateId('rx') };
      setState((prev) => ({
        ...prev,
        prescriptions: [record, ...prev.prescriptions],
        patients: prev.patients.map((p) =>
          p.id === rx.patientId ? { ...p, lastVisit: rx.date } : p
        ),
      }));
      if (dataMode === 'api') {
        void apiRequest<{ prescription: Prescription }>('/api/prescriptions', {
          method: 'POST',
          body: JSON.stringify(rx),
        }).then((res) => {
          if (res.ok && res.data?.prescription) {
            setState((prev) => ({
              ...prev,
              prescriptions: prev.prescriptions.map((r) =>
                r.id === record.id ? res.data!.prescription : r
              ),
            }));
          }
        });
      }
      showToast('Prescription saved');
    },
    [dataMode, showToast]
  );

  const bookAppointment = useCallback(
    (input: {
      patientId: string;
      doctorId: string;
      date: string;
      time: string;
      reason: string;
      source?: AppointmentSource;
    }) => {
      const patient = state.patients.find((p) => p.id === input.patientId);
      const doctor = state.doctors.find((d) => d.id === input.doctorId);
      if (!patient || !doctor) return null;

      const existingSameDay = state.appointments.filter(
        (a) => a.doctorId === input.doctorId && a.date === input.date
      );
      const maxToken = existingSameDay.reduce((max, a) => Math.max(max, a.tokenNumber), 0);

      const apt: Appointment = {
        id: generateId('apt'),
        patientId: patient.id,
        patientName: patient.name,
        doctorId: doctor.id,
        doctorName: doctor.name,
        date: input.date,
        time: input.time,
        reason: input.reason.trim(),
        tokenNumber: maxToken + 1,
        status: 'Waiting',
        source: input.source || 'desk',
        createdAt: todayISO(),
      };

      setState((prev) => ({
        ...prev,
        appointments: [apt, ...prev.appointments],
        patients: prev.patients.map((p) =>
          p.id === patient.id ? { ...p, lastVisit: input.date } : p
        ),
      }));
      if (dataMode === 'api') {
        void apiRequest<{ appointment: Appointment }>('/api/appointments', {
          method: 'POST',
          body: JSON.stringify({ ...input, source: input.source || 'desk' }),
        }).then((res) => {
          if (res.ok && res.data?.appointment) {
            setState((prev) => ({
              ...prev,
              appointments: prev.appointments.map((a) =>
                a.id === apt.id ? res.data!.appointment : a
              ),
            }));
          }
        });
      }
      showToast(`Token #${apt.tokenNumber} booked for ${patient.name} with ${doctor.name}`);
      return apt;
    },
    [state.patients, state.doctors, state.appointments, dataMode, showToast]
  );

  const updateAppointmentStatus = useCallback(
    (id: string, status: AppointmentStatus) => {
      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) => (a.id === id ? { ...a, status } : a)),
      }));
      if (dataMode === 'api') {
        void apiRequest(`/api/appointments/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        });
      }
      showToast(`Appointment marked ${status}`);
    },
    [dataMode, showToast]
  );

  const callNextToken = useCallback(
    (doctorId?: string, date: string = todayISO()) => {
      const waiting = state.appointments
        .filter(
          (a) =>
            a.date === date &&
            a.status === 'Waiting' &&
            (!doctorId || a.doctorId === doctorId)
        )
        .sort((a, b) => a.tokenNumber - b.tokenNumber);

      if (waiting.length === 0) {
        showToast('No waiting patients in this queue', 'info');
        return null;
      }

      const next = waiting[0];
      const previousActive = state.appointments.find(
        (a) =>
          a.date === date &&
          a.doctorId === next.doctorId &&
          a.status === 'In Consultation'
      );

      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) => {
          if (a.id === next.id) return { ...a, status: 'In Consultation' };
          if (previousActive && a.id === previousActive.id) return { ...a, status: 'Completed' };
          return a;
        }),
      }));
      if (dataMode === 'api') {
        if (previousActive) {
          void apiRequest(`/api/appointments/${previousActive.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ status: 'Completed' }),
          });
        }
        void apiRequest(`/api/appointments/${next.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: 'In Consultation' }),
        });
      }
      showToast(`Now calling Token #${next.tokenNumber} — ${next.patientName}`);
      return next;
    },
    [state.appointments, dataMode, showToast]
  );

  const addDoctor = useCallback(
    async (doc: AddDoctorWithLoginInput): Promise<{ ok: boolean; error?: string }> => {
      if (dataMode === 'api') {
        const res = await apiRequest<{ doctor: Doctor }>('/api/doctors', {
          method: 'POST',
          body: JSON.stringify(doc),
        });
        if (!res.ok || !res.data?.doctor) {
          const err = res.error || 'Could not add doctor.';
          showToast(err, 'error');
          return { ok: false, error: err };
        }
        setState((prev) => ({
          ...prev,
          doctors: [...prev.doctors, res.data!.doctor],
        }));
        showToast(
          doc.enableLogin
            ? `${res.data.doctor.name} added with ERP login`
            : `${res.data.doctor.name} added to doctors directory`
        );
        return { ok: true };
      }

      const docId = generateId('doc');
      const newDoc: Doctor = {
        ...doc,
        id: docId,
        hasLogin: Boolean(doc.enableLogin),
        loginUsername: doc.enableLogin ? doc.loginUsername : undefined,
        loginEmail: doc.enableLogin ? doc.loginEmail || doc.email : undefined,
        loginActive: Boolean(doc.enableLogin),
      };
      setState((prev) => ({
        ...prev,
        doctors: [...prev.doctors, newDoc],
        staff: [
          ...prev.staff,
          {
            id: generateId('stf'),
            name: newDoc.name,
            email: newDoc.email,
            phone: newDoc.phone,
            role: 'doctor',
            shift: `${newDoc.startTime} – ${newDoc.endTime}`,
            joinedDate: todayISO(),
            active: true,
            doctorId: newDoc.id,
          },
        ],
        accounts: doc.enableLogin
          ? [
              ...prev.accounts,
              {
                id: generateId('acc'),
                clinicId: prev.currentUser?.clinicId || 'clinic_demo_1',
                clinicName: prev.settings.clinicName,
                ownerName: newDoc.name,
                username: doc.loginUsername || (doc.loginEmail || doc.email).split('@')[0],
                email: (doc.loginEmail || doc.email).toLowerCase(),
                phone: newDoc.phone,
                city: prev.settings.city,
                password: doc.tempPassword || 'temp1234',
                plan: prev.settings.plan,
                role: 'doctor',
                doctorId: docId,
                mustChangePassword: true,
                guidanceSeen: false,
              },
            ]
          : prev.accounts,
      }));
      showToast(
        doc.enableLogin
          ? `${newDoc.name} added with ERP login (demo mode)`
          : `${newDoc.name} added to doctors directory`
      );
      return { ok: true };
    },
    [dataMode, showToast]
  );

  const manageDoctorLogin = useCallback(
    async (
      doctorId: string,
      payload: {
        enableLogin?: boolean;
        loginEmail?: string;
        loginUsername?: string;
        tempPassword?: string;
        loginActive?: boolean;
        resetLoginPassword?: string;
      }
    ): Promise<{ ok: boolean; error?: string }> => {
      if (dataMode === 'api') {
        const res = await apiRequest<{
          hasLogin?: boolean;
          loginUserId?: string;
          loginEmail?: string;
          loginUsername?: string;
          loginActive?: boolean;
        }>(`/api/doctors/${encodeURIComponent(doctorId)}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          showToast(res.error || 'Could not update doctor login.', 'error');
          return { ok: false, error: res.error };
        }
        setState((prev) => ({
          ...prev,
          doctors: prev.doctors.map((d) =>
            d.id === doctorId
              ? {
                  ...d,
                  hasLogin: res.data?.hasLogin ?? d.hasLogin,
                  loginUserId: res.data?.loginUserId ?? d.loginUserId,
                  loginEmail: res.data?.loginEmail ?? d.loginEmail,
                  loginUsername: res.data?.loginUsername ?? d.loginUsername,
                  loginActive: res.data?.loginActive ?? d.loginActive,
                }
              : d
          ),
        }));
      } else {
        setState((prev) => {
          const doc = prev.doctors.find((d) => d.id === doctorId);
          if (!doc) return prev;
          const nextDoctors = prev.doctors.map((d) =>
            d.id === doctorId
              ? {
                  ...d,
                  hasLogin: payload.enableLogin ? true : d.hasLogin,
                  loginEmail: payload.loginEmail || d.loginEmail || d.email,
                  loginUsername: payload.loginUsername || d.loginUsername,
                  loginActive:
                    payload.loginActive !== undefined
                      ? payload.loginActive
                      : payload.enableLogin || Boolean(payload.resetLoginPassword)
                        ? true
                        : d.loginActive,
                }
              : d
          );
          let nextAccounts = [...prev.accounts];
          if (payload.enableLogin && !nextAccounts.some((a) => a.doctorId === doctorId)) {
            nextAccounts.push({
              id: generateId('acc'),
              clinicId: prev.currentUser?.clinicId || 'clinic_demo_1',
              clinicName: prev.settings.clinicName,
              ownerName: doc.name,
              username: payload.loginUsername || (payload.loginEmail || doc.email).split('@')[0],
              email: (payload.loginEmail || doc.email).toLowerCase(),
              phone: doc.phone,
              city: prev.settings.city,
              password: payload.tempPassword || 'temp1234',
              plan: prev.settings.plan,
              role: 'doctor',
              doctorId,
              mustChangePassword: true,
              guidanceSeen: false,
            });
          } else if (payload.resetLoginPassword) {
            nextAccounts = nextAccounts.map((a) =>
              a.doctorId === doctorId
                ? { ...a, password: payload.resetLoginPassword!, mustChangePassword: true }
                : a
            );
          }
          return { ...prev, doctors: nextDoctors, accounts: nextAccounts };
        });
      }
      showToast(
        payload.resetLoginPassword
          ? 'Doctor password reset (must change on next login)'
          : payload.enableLogin
            ? 'Doctor ERP login enabled'
            : payload.loginActive === false
              ? 'Doctor ERP login disabled'
              : 'Doctor ERP login enabled'
      );
      return { ok: true };
    },
    [dataMode, showToast]
  );

  const updateDoctor = useCallback(
    async (
      id: string,
      updates: Partial<Omit<Doctor, 'id'>>
    ): Promise<{ ok: boolean; error?: string }> => {
      if (dataMode === 'api') {
        const res = await apiRequest<{ doctor?: Doctor }>(`/api/doctors/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(updates),
        });
        if (!res.ok) {
          showToast(res.error || 'Could not update doctor.', 'error');
          return { ok: false, error: res.error || 'Could not update doctor.' };
        }
        setState((prev) => ({
          ...prev,
          doctors: prev.doctors.map((d) =>
            d.id === id ? { ...d, ...updates, ...(res.data?.doctor || {}) } : d
          ),
        }));
      } else {
        setState((prev) => ({
          ...prev,
          doctors: prev.doctors.map((d) => (d.id === id ? { ...d, ...updates } : d)),
        }));
      }
      showToast('Doctor profile updated');
      return { ok: true };
    },
    [dataMode, showToast]
  );

  const toggleDoctorAvailability = useCallback(
    (id: string) => {
      const target = state.doctors.find((d) => d.id === id);
      const nextAvailable = target ? !target.available : true;
      setState((prev) => ({
        ...prev,
        doctors: prev.doctors.map((d) =>
          d.id === id ? { ...d, available: nextAvailable } : d
        ),
      }));
      if (dataMode === 'api') {
        void apiRequest(`/api/doctors/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ available: nextAvailable }),
        });
      }
      showToast('Doctor availability updated', 'info');
    },
    [state.doctors, dataMode, showToast]
  );

  const fetchUnpaidBookings = useCallback(
    async (patientId?: string, appointmentId?: string): Promise<UnpaidBooking[]> => {
      if (dataMode === 'api') {
        const params = new URLSearchParams();
        if (patientId) params.set('patientId', patientId);
        if (appointmentId) params.set('appointmentId', appointmentId);
        const q = params.toString();
        const res = await apiRequest<{ bookings: UnpaidBooking[] }>(
          `/api/bills/unpaid-bookings${q ? `?${q}` : ''}`
        );
        return res.ok && Array.isArray(res.data?.bookings) ? res.data.bookings : [];
      }

      const isDoctor = state.currentUser?.role === 'doctor' && Boolean(state.currentUser?.doctorId);
      const list: UnpaidBooking[] = [];
      for (const a of state.appointments) {
        if (a.status === 'Cancelled' || a.billingStatus === 'paid') continue;
        if (isDoctor && a.doctorId !== state.currentUser?.doctorId) continue;
        if (patientId && a.patientId !== patientId) continue;
        if (appointmentId && a.id !== appointmentId) continue;

        const linkedBills = state.bills.filter((b) => b.appointmentId === a.id);
        if (linkedBills.some((b) => b.status === 'Paid')) continue;

        const openBill =
          linkedBills.find((b) => b.status === 'Partial' || b.status === 'Pending') || null;
        const doc = state.doctors.find((d) => d.id === a.doctorId);
        const pat = state.patients.find((p) => p.id === a.patientId);
        const services = a.services || [];
        const servicesTotal = services.reduce((s, item) => s + Math.max(0, Number(item.pricePkr || 0)), 0);
        const rawAptTotal =
          Number(a.billTotal || 0) > 0
            ? Number(a.billTotal)
            : Math.max(0, Number(doc?.fee || 0)) + servicesTotal;
        const totalFee = openBill ? Math.max(0, Number(openBill.totalAmount || 0)) : rawAptTotal;
        const verifiedAdvance =
          a.paymentStatus === 'advance_verified' ? Math.max(0, Number(a.advanceAmount || 0)) : 0;
        const advancePaid = openBill
          ? Math.max(verifiedAdvance, Number(openBill.advancePaid || 0))
          : verifiedAdvance;
        const paidSoFar = openBill
          ? Math.max(advancePaid, Number(openBill.paidAmount || 0))
          : Math.max(advancePaid, Number(a.paidTotal || 0));
        const remainingDue = Math.max(0, totalFee - paidSoFar);
        if (remainingDue <= 0) continue;

        const consultFee = Math.max(0, rawAptTotal - servicesTotal);
        const suggestedItems: Omit<BillLineItem, 'id'>[] = [];
        if (consultFee > 0 || services.length === 0) {
          suggestedItems.push({
            category: 'Consultation',
            description: `${a.doctorName} Consultation`,
            qty: 1,
            unitPrice: consultFee > 0 ? consultFee : rawAptTotal,
          });
        }
        for (const s of services) {
          suggestedItems.push({
            category: 'Procedure',
            description: s.name,
            qty: 1,
            unitPrice: Math.max(0, Number(s.pricePkr || 0)),
          });
        }

        list.push({
          appointmentId: a.id,
          patientId: a.patientId,
          patientName: a.patientName || pat?.name || '',
          patientMrn: a.patientMrn || pat?.mrn || '',
          patientPhone: a.patientPhone || pat?.phone || '',
          doctorId: a.doctorId,
          doctorName: a.doctorName,
          date: a.date,
          time: a.time,
          reason: a.reason,
          tokenNumber: Number(a.tokenNumber || 0),
          status: a.status,
          source: a.source,
          paymentStatus: a.paymentStatus || 'none',
          billingStatus: openBill ? (paidSoFar > 0 ? 'partial' : 'unpaid') : a.billingStatus || 'unpaid',
          totalFee,
          advancePaid,
          paidSoFar,
          remainingDue,
          existingBill: openBill
            ? {
                id: openBill.id,
                receiptNo: openBill.receiptNo,
                totalAmount: Number(openBill.totalAmount),
                paidAmount: Number(openBill.paidAmount),
                advancePaid: Number(openBill.advancePaid || 0),
                discount: Number(openBill.discount || 0),
                status: openBill.status,
                paymentMethod: openBill.paymentMethod,
                date: openBill.date,
              }
            : null,
          suggestedItems,
        });
      }
      return list.sort((x, y) => y.date.localeCompare(x.date) || x.tokenNumber - y.tokenNumber);
    },
    [dataMode, state.appointments, state.bills, state.doctors, state.patients, state.currentUser]
  );

  const createBill = useCallback(
    async (input: {
      patientId: string;
      doctorId: string;
      date: string;
      items: Omit<BillLineItem, 'id'>[];
      discount: number;
      taxPercent?: number;
      paidAmount: number;
      amountReceivedNow?: number;
      appointmentId?: string;
      advancePaid?: number;
      paymentMethod: PaymentMethod;
      notes?: string;
    }): Promise<{ ok: boolean; bill?: Bill; error?: string; existingBillId?: string }> => {
      const patient = state.patients.find((p) => p.id === input.patientId);
      const doctor = state.doctors.find((d) => d.id === input.doctorId);
      if (!patient || !doctor || input.items.length === 0) {
        return { ok: false, error: 'Patient, doctor, and at least one line item are required.' };
      }

      const taxPct = Math.max(0, input.taxPercent ?? state.settings.taxPercent ?? 0);

      if (dataMode === 'api') {
        const res = await apiRequest<{
          bill?: Bill;
          appointmentBillingStatus?: 'unpaid' | 'partial' | 'paid';
          appointmentPaidTotal?: number;
          existingBillId?: string;
        }>('/api/bills', {
          method: 'POST',
          body: JSON.stringify({ ...input, taxPercent: taxPct }),
        });
        if (!res.ok || !res.data?.bill) {
          const err = res.error || 'Could not create bill.';
          showToast(err, 'error');
          return { ok: false, error: err, existingBillId: res.data?.existingBillId };
        }
        const saved = res.data.bill;
        setState((prev) => ({
          ...prev,
          bills: [saved, ...prev.bills],
          appointments: input.appointmentId
            ? prev.appointments.map((a) =>
                a.id === input.appointmentId
                  ? {
                      ...a,
                      billingStatus: res.data!.appointmentBillingStatus || a.billingStatus,
                      paidTotal: res.data!.appointmentPaidTotal ?? saved.paidAmount,
                      billTotal: saved.totalAmount,
                    }
                  : a
              )
            : prev.appointments,
        }));
        showToast(`Receipt ${saved.receiptNo} created (${saved.status})`);
        return { ok: true, bill: saved };
      }

      // Demo mode duplicate check
      let linkedApt: Appointment | undefined;
      if (input.appointmentId) {
        linkedApt = state.appointments.find((a) => a.id === input.appointmentId);
        if (!linkedApt) return { ok: false, error: 'Linked appointment was not found.' };
        if (linkedApt.status === 'Cancelled') {
          return { ok: false, error: 'Cannot create a bill for a cancelled appointment.' };
        }
        if (linkedApt.billingStatus === 'paid') {
          return { ok: false, error: 'This booking is already fully paid.' };
        }
        const existing = state.bills.find((b) => b.appointmentId === input.appointmentId);
        if (existing) {
          return {
            ok: false,
            error: `An open bill (${existing.receiptNo}) already exists for this booking. Record a balance payment instead.`,
            existingBillId: existing.id,
          };
        }
      }

      const itemsWithId: BillLineItem[] = input.items.map((item) => ({
        ...item,
        id: generateId('bi'),
      }));
      const subtotal = itemsWithId.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
      const afterDiscount = Math.max(0, subtotal - input.discount);
      const taxAmount = Math.round((afterDiscount * taxPct) / 100);
      const totalAmount = afterDiscount + taxAmount;
      const verifiedAdvance =
        linkedApt?.paymentStatus === 'advance_verified'
          ? Math.max(0, Number(linkedApt.advanceAmount || 0))
          : Math.max(0, Number(input.advancePaid || 0));
      const advancePaid = Math.min(totalAmount, verifiedAdvance);
      const paidClamped =
        input.amountReceivedNow !== undefined
          ? Math.min(totalAmount, advancePaid + Math.max(0, input.amountReceivedNow))
          : Math.min(totalAmount, Math.max(advancePaid, input.paidAmount));
      const status: BillStatus =
        paidClamped >= totalAmount ? 'Paid' : paidClamped > 0 ? 'Partial' : 'Pending';
      const billingStatus: Appointment['billingStatus'] =
        status === 'Paid' ? 'paid' : paidClamped > 0 ? 'partial' : 'unpaid';

      const receiptNo = `MS-${new Date().getFullYear()}-${1045 + state.bills.length}`;
      const bill: Bill = {
        id: generateId('bill'),
        receiptNo,
        patientId: patient.id,
        patientName: patient.name,
        doctorId: doctor.id,
        doctorName: doctor.name,
        date: input.date,
        items: itemsWithId,
        discount: input.discount,
        taxPercent: taxPct,
        taxAmount,
        totalAmount,
        paidAmount: paidClamped,
        appointmentId: input.appointmentId,
        advancePaid,
        bookingToken: linkedApt?.tokenNumber,
        bookingDate: linkedApt?.date,
        bookingTime: linkedApt?.time,
        bookingReason: linkedApt?.reason,
        status,
        paymentMethod: input.paymentMethod,
        notes: input.notes,
      };

      setState((prev) => ({
        ...prev,
        bills: [bill, ...prev.bills],
        appointments: input.appointmentId
          ? prev.appointments.map((a) =>
              a.id === input.appointmentId
                ? { ...a, billingStatus, paidTotal: paidClamped, billTotal: totalAmount }
                : a
            )
          : prev.appointments,
      }));
      showToast(`Receipt ${receiptNo} created (${status})`);
      return { ok: true, bill };
    },
    [state.patients, state.doctors, state.appointments, state.bills, state.settings.taxPercent, dataMode, showToast]
  );

  const payBillBalance = useCallback(
    async (
      billId: string,
      payload: {
        amountReceived?: number;
        additionalItems?: Omit<BillLineItem, 'id'>[];
        discount?: number;
        paymentMethod?: PaymentMethod;
        notes?: string;
      }
    ): Promise<{ ok: boolean; bill?: Bill; error?: string }> => {
      if (dataMode === 'api') {
        const res = await apiRequest<{
          bill?: Bill;
          appointmentBillingStatus?: 'unpaid' | 'partial' | 'paid';
        }>(`/api/bills/${encodeURIComponent(billId)}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        if (!res.ok || !res.data?.bill) {
          const err = res.error || 'Could not update bill balance.';
          showToast(err, 'error');
          return { ok: false, error: err };
        }
        const saved = res.data.bill;
        setState((prev) => ({
          ...prev,
          bills: prev.bills.map((b) =>
            b.id === billId
              ? {
                  ...saved,
                  bookingToken: b.bookingToken,
                  bookingDate: b.bookingDate,
                  bookingTime: b.bookingTime,
                  bookingReason: b.bookingReason,
                }
              : b
          ),
          appointments: saved.appointmentId
            ? prev.appointments.map((a) =>
                a.id === saved.appointmentId
                  ? {
                      ...a,
                      billingStatus: res.data!.appointmentBillingStatus || a.billingStatus,
                      paidTotal: saved.paidAmount,
                      billTotal: saved.totalAmount,
                    }
                  : a
              )
            : prev.appointments,
        }));
        showToast(`Payment recorded on ${saved.receiptNo} (${saved.status})`);
        return { ok: true, bill: saved };
      }

      const target = state.bills.find((b) => b.id === billId);
      if (!target) return { ok: false, error: 'Bill not found.' };
      const added: BillLineItem[] = (payload.additionalItems || []).map((i) => ({
        ...i,
        id: generateId('bi'),
      }));
      const items = [...target.items, ...added];
      const discount = payload.discount !== undefined ? Math.max(0, payload.discount) : target.discount;
      const subtotal = items.reduce((s, it) => s + it.qty * it.unitPrice, 0);
      const afterDiscount = Math.max(0, subtotal - discount);
      const taxPct = Number(target.taxPercent || 0);
      const taxAmount = Math.round((afterDiscount * taxPct) / 100);
      const totalAmount = afterDiscount + taxAmount;
      const nextPaid =
        payload.amountReceived !== undefined
          ? Math.min(totalAmount, target.paidAmount + Math.max(0, payload.amountReceived))
          : totalAmount;
      const status: BillStatus =
        nextPaid >= totalAmount ? 'Paid' : nextPaid > 0 ? 'Partial' : 'Pending';
      const billingStatus: Appointment['billingStatus'] =
        status === 'Paid' ? 'paid' : nextPaid > 0 ? 'partial' : 'unpaid';
      const updatedBill: Bill = {
        ...target,
        items,
        discount,
        taxAmount,
        totalAmount,
        paidAmount: nextPaid,
        status,
        paymentMethod: payload.paymentMethod || target.paymentMethod,
        notes: payload.notes !== undefined ? payload.notes : target.notes,
      };
      setState((prev) => ({
        ...prev,
        bills: prev.bills.map((b) => (b.id === billId ? updatedBill : b)),
        appointments: updatedBill.appointmentId
          ? prev.appointments.map((a) =>
              a.id === updatedBill.appointmentId
                ? { ...a, billingStatus, paidTotal: nextPaid, billTotal: totalAmount }
                : a
            )
          : prev.appointments,
      }));
      showToast(`Payment recorded on ${updatedBill.receiptNo} (${status})`);
      return { ok: true, bill: updatedBill };
    },
    [dataMode, state.bills, showToast]
  );

  const markBillPaid = useCallback(
    async (id: string, method?: PaymentMethod) => {
      await payBillBalance(id, { paymentMethod: method });
    },
    [payBillBalance]
  );

  const addStaff = useCallback(
    async (member: Omit<StaffMember, 'id'> & { password?: string }) => {
      const normalizedRole = normalizeRole(member.role);
      if (dataMode === 'api') {
        const res = await apiRequest<{ member: StaffMember }>('/api/staff', {
          method: 'POST',
          body: JSON.stringify({ ...member, role: normalizedRole }),
        });
        if (!res.ok || !res.data?.member) {
          const err = res.error || 'Could not add staff member.';
          showToast(err, 'error');
          return { ok: false, error: err };
        }
        setState((prev) => ({
          ...prev,
          staff: [{ ...res.data!.member, role: normalizeRole(res.data!.member.role) }, ...prev.staff],
        }));
        showToast(`${member.name} added as ${normalizedRole}`);
        return { ok: true };
      }

      const newMember: StaffMember = {
        id: generateId('stf'),
        name: member.name,
        username: member.username,
        email: member.email,
        phone: member.phone,
        role: normalizedRole,
        shift: member.shift,
        joinedDate: member.joinedDate,
        active: member.active,
        doctorId: member.doctorId,
      };
      setState((prev) => ({
        ...prev,
        staff: [newMember, ...prev.staff],
        accounts: member.password
          ? [
              ...prev.accounts,
              {
                id: generateId('acc'),
                clinicId: prev.currentUser?.clinicId || 'clinic_demo_1',
                clinicName: prev.settings.clinicName,
                ownerName: member.name,
                username: member.username || member.email.split('@')[0],
                email: member.email.toLowerCase(),
                phone: member.phone,
                city: prev.settings.city,
                password: member.password,
                plan: prev.settings.plan,
                role: normalizedRole,
                mustChangePassword: false,
                guidanceSeen: false,
              },
            ]
          : prev.accounts,
      }));
      showToast(
        member.password
          ? `${newMember.name} added with login access (${normalizedRole})`
          : `${newMember.name} added as ${normalizedRole}`
      );
      return { ok: true };
    },
    [dataMode, showToast]
  );

  const toggleStaffActive = useCallback(
    (id: string) => {
      const target = state.staff.find((s) => s.id === id);
      const nextActive = target ? !target.active : true;
      setState((prev) => ({
        ...prev,
        staff: prev.staff.map((s) => (s.id === id ? { ...s, active: nextActive } : s)),
      }));
      if (dataMode === 'api') {
        void apiRequest(`/api/staff/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ active: nextActive }),
        });
      }
      showToast('Staff status updated', 'info');
    },
    [state.staff, dataMode, showToast]
  );

  const uploadPatientFile = useCallback(
    async (input: {
      patientId: string;
      category: FileCategory;
      title: string;
      date: string;
      file: File;
    }): Promise<{ ok: boolean; error?: string }> => {
      const allowedTypes = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);
      if (!allowedTypes.has(input.file.type)) {
        const msg = 'Only PDF, JPG, PNG, and WebP files are allowed.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
      if (input.file.size > 10 * 1024 * 1024) {
        const msg = 'File exceeds the 10 MB limit.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }

      if (dataMode === 'api') {
        try {
          const formData = new FormData();
          formData.append('file', input.file);
          formData.append('patientId', input.patientId);
          formData.append('category', input.category);
          formData.append('title', input.title.trim() || input.file.name);
          formData.append('date', input.date);

          const res = await fetch('/api/files', {
            method: 'POST',
            credentials: 'include',
            headers: { 'X-Requested-With': 'MediSaaS' },
            body: formData,
          });
          const data = (await res.json()) as { file?: PatientFile; error?: string };
          if (!res.ok || !data.file) {
            const msg = data?.error || 'Upload failed.';
            showToast(msg, 'error');
            return { ok: false, error: msg };
          }
          setState((prev) => ({ ...prev, files: [data.file!, ...prev.files] }));
          showToast(`Uploaded "${data.file.title}"`);
          return { ok: true };
        } catch {
          const msg = 'Could not reach upload server.';
          showToast(msg, 'error');
          return { ok: false, error: msg };
        }
      }

      try {
        const id = generateId('file');
        const dataUrl = await fileToDataUrl(input.file);
        await saveDemoFileDataUrl(id, dataUrl);
        const record: PatientFile = {
          id,
          patientId: input.patientId,
          category: input.category,
          title: input.title.trim() || input.file.name,
          fileName: input.file.name,
          contentType: input.file.type,
          size: input.file.size,
          uploadedBy: state.currentUser?.name || 'Clinic Staff',
          createdAt: input.date || todayISO(),
          isDemo: true,
        };
        setState((prev) => ({ ...prev, files: [record, ...prev.files] }));
        showToast(`Uploaded "${record.title}" (demo mode)`);
        return { ok: true };
      } catch {
        const msg = 'Failed to save file locally.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [dataMode, state.currentUser?.name, showToast]
  );

  const deletePatientFile = useCallback(
    async (id: string) => {
      if (dataMode === 'api') {
        const res = await apiRequest(`/api/files/${id}`, { method: 'DELETE' });
        if (!res.ok) {
          showToast(res.error || 'Could not delete file.', 'error');
          return;
        }
      } else {
        await deleteDemoFileDataUrl(id);
      }
      setState((prev) => ({
        ...prev,
        files: prev.files.filter((f) => f.id !== id),
      }));
      showToast('Document deleted', 'info');
    },
    [dataMode, showToast]
  );

  const resolveFileUrl = useCallback(
    async (file: PatientFile, inline = true): Promise<string | null> => {
      if (dataMode === 'api' && !file.demoDataUrl) {
        return `/api/files/${encodeURIComponent(file.id)}/download${inline ? '?inline=1' : ''}`;
      }
      if (file.demoDataUrl) return file.demoDataUrl;
      return await getDemoFileDataUrl(file.id);
    },
    [dataMode]
  );

  const uploadGuidanceVideo = useCallback(
    async (title: string, file: File): Promise<{ ok: boolean; error?: string }> => {
      if (!['video/mp4', 'video/webm'].includes(file.type)) {
        return { ok: false, error: 'Only MP4 and WebM video files are supported.' };
      }
      if (file.size > 18 * 1024 * 1024) {
        return { ok: false, error: 'Video file must be under 18 MB.' };
      }

      if (dataMode === 'api') {
        try {
          const fd = new FormData();
          fd.append('title', title);
          fd.append('video', file);
          const res = await fetch('/api/guidance', {
            method: 'POST',
            credentials: 'include',
            headers: { 'X-Requested-With': 'MediSaaS' },
            body: fd,
          });
          const data = (await res.json()) as { ok?: boolean; error?: string };
          if (!res.ok) {
            return { ok: false, error: data.error || 'Could not upload guidance video.' };
          }
          setState((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              guidanceVideoTitle: title,
              guidanceVideoHasFile: true,
            },
          }));
          showToast('Guidance video uploaded');
          return { ok: true };
        } catch {
          return { ok: false, error: 'Upload server unavailable.' };
        }
      }

      try {
        const dataUrl = await fileToDataUrl(file);
        await saveDemoFileDataUrl('guidance_video_demo', dataUrl);
        setState((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            guidanceVideoTitle: title,
            guidanceVideoHasFile: true,
          },
        }));
        showToast('Guidance video saved locally (demo mode)');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Could not save video in browser storage.' };
      }
    },
    [dataMode, showToast]
  );

  const resolveGuidanceVideoUrl = useCallback(async (): Promise<string | null> => {
    if (dataMode === 'api' && state.settings.guidanceVideoHasFile) {
      return '/api/guidance/video';
    }
    if (state.settings.guidanceVideoHasFile) {
      return await getDemoFileDataUrl('guidance_video_demo');
    }
    return null;
  }, [dataMode, state.settings.guidanceVideoHasFile]);

  const submitSubscriptionRequest = useCallback(
    async (
      input: SubmitSubscriptionInput
    ): Promise<{ ok: boolean; request?: SubscriptionRequest; error?: string }> => {
      if (dataMode === 'api') {
        try {
          const fd = new FormData();
          fd.append('clinicName', input.clinicName);
          fd.append('ownerName', input.ownerName);
          fd.append('email', input.email);
          fd.append('phone', input.phone);
          fd.append('city', input.city);
          fd.append('plan', input.plan);
          fd.append('billingCycle', 'monthly');
          fd.append('paymentMethod', input.paymentMethod);
          fd.append('transactionId', input.transactionId);
          fd.append('notes', input.notes || '');
          if (input.screenshotFile) {
            fd.append('screenshot', input.screenshotFile);
          }
          const res = await fetch('/api/subscription-requests', {
            method: 'POST',
            headers: { 'X-Requested-With': 'MediSaaS' },
            body: fd,
          });
          const data = (await res.json()) as { request?: SubscriptionRequest; error?: string };
          if (!res.ok || !data.request) {
            return { ok: false, error: data?.error || 'Could not submit request.' };
          }
          showToast(`Request ${data.request.referenceNo} submitted for admin approval`);
          return { ok: true, request: data.request };
        } catch {
          return { ok: false, error: 'Could not reach server. Please try again.' };
        }
      }

      // Offline demo fallback
      const id = generateId('req');
      const refNum = 1003 + state.subscriptionRequests.length;
      const referenceNo = `REQ-${new Date().getFullYear()}-${refNum}`;
      let screenshotName = '';
      let screenshotType = '';
      if (input.screenshotFile) {
        const dataUrl = await fileToDataUrl(input.screenshotFile);
        await saveDemoFileDataUrl(`sub_${id}`, dataUrl);
        screenshotName = input.screenshotFile.name;
        screenshotType = input.screenshotFile.type;
      }

      const record: SubscriptionRequest = {
        id,
        referenceNo,
        clinicName: input.clinicName.trim(),
        ownerName: input.ownerName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        city: input.city.trim(),
        plan: input.plan,
        billingCycle: 'monthly',
        amountPkr: computePlanPrice(input.plan, 'monthly', state.plans),
        paymentMethod: input.paymentMethod,
        transactionId: input.transactionId.trim(),
        screenshotName,
        screenshotType,
        hasScreenshot: Boolean(input.screenshotFile),
        notes: input.notes?.trim() || '',
        status: 'Pending',
        createdAt: todayISO(),
        isDemo: true,
      };
      setState((prev) => ({
        ...prev,
        subscriptionRequests: [record, ...prev.subscriptionRequests],
      }));
      showToast(`Request ${referenceNo} submitted (demo mode)`);
      return { ok: true, request: record };
    },
    [dataMode, state.subscriptionRequests.length, state.plans, showToast]
  );

  const resolveScreenshotUrl = useCallback(
    async (req: SubscriptionRequest, download = false): Promise<string | null> => {
      if (req.screenshotDataUrl) return req.screenshotDataUrl;
      if (dataMode === 'api' && req.hasScreenshot) {
        return `/api/platform/requests/${encodeURIComponent(req.id)}/screenshot${download ? '?download=1' : ''}`;
      }
      if (req.hasScreenshot) {
        return await getDemoFileDataUrl(`sub_${req.id}`);
      }
      return null;
    },
    [dataMode]
  );

  const approveSubscriptionRequest = useCallback(
    async (
      reqId: string,
      input: ProvisionClinicInput
    ): Promise<{ ok: boolean; upgraded?: boolean; credentials?: IssuedCredentials; error?: string }> => {
      const targetReq = state.subscriptionRequests.find((r) => r.id === reqId);
      const isUpgrade = targetReq?.requestType === 'upgrade' && Boolean(targetReq?.clinicId);

      if (isUpgrade && targetReq?.clinicId) {
        const targetPlan = input.plan || (targetReq.toPlan as PlanTier) || targetReq.plan;
        if (dataMode === 'api') {
          const res = await apiRequest<{
            ok: boolean;
            upgraded?: boolean;
            expiresAt?: string;
            websiteEnabled?: boolean;
          }>(`/api/platform/requests/${encodeURIComponent(reqId)}/approve`, {
            method: 'POST',
            body: JSON.stringify({ plan: targetPlan, expiresAt: input.expiresAt }),
          });
          if (!res.ok) {
            return { ok: false, error: res.error || 'Could not approve upgrade request.' };
          }
          const nextExpiry = res.data?.expiresAt || computeExpiryDate('monthly');
          setState((prev) => ({
            ...prev,
            clientClinics: prev.clientClinics.map((c) =>
              c.id === targetReq.clinicId
                ? {
                    ...c,
                    plan: targetPlan,
                    expiresAt: nextExpiry,
                    websiteEnabled:
                      res.data?.websiteEnabled !== undefined
                        ? Boolean(res.data.websiteEnabled)
                        : c.websiteEnabled,
                  }
                : c
            ),
            subscriptionRequests: prev.subscriptionRequests.map((r) =>
              r.id === reqId
                ? { ...r, status: 'Approved', rejectReason: '', reviewedAt: todayISO() }
                : r
            ),
          }));
          showToast(`${targetReq.clinicName} upgraded to ${targetPlan} plan`);
          return { ok: true, upgraded: true };
        }

        const nextExpiry = computeExpiryDate('monthly');
        setState((prev) => ({
          ...prev,
          clientClinics: prev.clientClinics.map((c) =>
            c.id === targetReq.clinicId
              ? { ...c, plan: targetPlan, expiresAt: nextExpiry }
              : c
          ),
          settings:
            prev.currentUser?.clinicId === targetReq.clinicId
              ? { ...prev.settings, plan: targetPlan, expiresAt: nextExpiry }
              : prev.settings,
          subscriptionRequests: prev.subscriptionRequests.map((r) =>
            r.id === reqId
              ? { ...r, status: 'Approved', rejectReason: '', reviewedBy: 'Platform Admin', reviewedAt: todayISO() }
              : r
          ),
        }));
        setClinicPlanRequests((prev) =>
          prev.map((r) => (r.id === reqId ? { ...r, status: 'Approved', rejectReason: '', reviewedAt: todayISO() } : r))
        );
        showToast(`${targetReq.clinicName} updated to ${targetPlan} (demo mode)`);
        return { ok: true, upgraded: true };
      }

      const requestedSlug = slugifyClinicName(input.slug || input.clinicName);
      if (dataMode === 'api') {
        const res = await apiRequest<{
          clinic: ClientClinic;
          credentials: {
            username: string;
            email: string;
            tempPassword: string;
            softwareLoginPath?: string;
          };
        }>(`/api/platform/requests/${encodeURIComponent(reqId)}/approve`, {
          method: 'POST',
          body: JSON.stringify({ ...input, slug: requestedSlug, billingCycle: 'monthly', websiteEnabled: false }),
        });
        if (!res.ok || !res.data?.clinic) {
          return { ok: false, error: res.error || 'Could not approve request.' };
        }
        const finalSlug = res.data.clinic.slug || requestedSlug;
        setState((prev) => ({
          ...prev,
          clientClinics: [res.data!.clinic, ...prev.clientClinics],
          subscriptionRequests: prev.subscriptionRequests.map((r) =>
            r.id === reqId
              ? { ...r, status: 'Approved', createdClinicId: res.data!.clinic.id, reviewedAt: todayISO() }
              : r
          ),
        }));
        showToast(`${input.clinicName} approved and Super Admin created`);
        return {
          ok: true,
          credentials: {
            clinicName: input.clinicName,
            slug: finalSlug,
            ownerName: input.ownerName,
            username: res.data.credentials.username,
            email: res.data.credentials.email,
            phone: input.phone,
            tempPassword: res.data.credentials.tempPassword,
            plan: input.plan,
          },
        };
      }

      const clinicId = generateId('clinic');
      const existingSlugs = new Set(state.clientClinics.map((c) => c.slug));
      let uniqueSlug = requestedSlug;
      let counter = 2;
      while (existingSlugs.has(uniqueSlug)) {
        uniqueSlug = `${requestedSlug}-${counter++}`;
      }
      const newClinic: ClientClinic = {
        id: clinicId,
        name: input.clinicName.trim(),
        slug: uniqueSlug,
        ownerName: input.ownerName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        city: input.city.trim(),
        plan: input.plan,
        billingCycle: 'monthly',
        status: 'active',
        primaryColor: input.primaryColor || '#0F766E',
        logoDataUrl: input.logoDataUrl || '',
        customDomain: input.customDomain?.trim() || '',
        websiteEnabled: false,
        hasApiKey: false,
        apiKeyPrefix: '',
        allowedOrigins: input.allowedOrigins?.trim() || '',
        guidanceVideoUrl: input.guidanceVideoUrl?.trim() || '',
        expiresAt: input.expiresAt || computeExpiryDate('monthly'),
        superAdminUsername: input.username.trim().toLowerCase(),
        superAdminEmail: input.email.trim().toLowerCase(),
        usersCount: 1,
        patientsCount: 0,
        createdAt: todayISO(),
      };
      setState((prev) => ({
        ...prev,
        clientClinics: [newClinic, ...prev.clientClinics],
        subscriptionRequests: prev.subscriptionRequests.map((r) =>
          r.id === reqId
            ? {
                ...r,
                status: 'Approved',
                createdClinicId: clinicId,
                reviewedBy: prev.currentUser?.name || 'Platform Admin',
                reviewedAt: todayISO(),
              }
            : r
        ),
        accounts: [
          ...prev.accounts,
          {
            id: generateId('acc'),
            clinicId,
            clinicName: newClinic.name,
            ownerName: newClinic.ownerName,
            username: newClinic.superAdminUsername,
            email: newClinic.email,
            phone: newClinic.phone,
            city: newClinic.city,
            password: input.tempPassword,
            plan: newClinic.plan,
            role: 'super_admin',
            mustChangePassword: true,
            guidanceSeen: false,
          },
        ],
      }));
      showToast(`${newClinic.name} approved (demo mode)`);
      return {
        ok: true,
        credentials: {
          clinicName: newClinic.name,
          slug: uniqueSlug,
          ownerName: newClinic.ownerName,
          username: newClinic.superAdminUsername || newClinic.email,
          email: newClinic.email,
          phone: newClinic.phone,
          tempPassword: input.tempPassword,
          plan: newClinic.plan,
        },
      };
    },
    [dataMode, state.clientClinics, state.subscriptionRequests, showToast]
  );

  const rejectSubscriptionRequest = useCallback(
    async (reqId: string, reason = '') => {
      if (dataMode === 'api') {
        await apiRequest(`/api/platform/requests/${encodeURIComponent(reqId)}/reject`, {
          method: 'POST',
          body: JSON.stringify({ reason }),
        });
      }
      setState((prev) => ({
        ...prev,
        subscriptionRequests: prev.subscriptionRequests.map((r) =>
          r.id === reqId
            ? {
                ...r,
                status: 'Rejected',
                rejectReason: reason,
                reviewedBy: prev.currentUser?.name || 'Platform Admin',
                reviewedAt: todayISO(),
              }
            : r
        ),
      }));
      setClinicPlanRequests((prev) =>
        prev.map((r) =>
          r.id === reqId ? { ...r, status: 'Rejected', rejectReason: reason, reviewedAt: todayISO() } : r
        )
      );
      showToast('Subscription request marked rejected', 'info');
    },
    [dataMode, showToast]
  );

  const deleteSubscriptionRequest = useCallback(
    async (reqId: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        if (dataMode === 'api') {
          await apiRequest(`/api/platform/requests/${encodeURIComponent(reqId)}`, {
            method: 'DELETE',
          });
        }
        setState((prev) => ({
          ...prev,
          subscriptionRequests: prev.subscriptionRequests.filter((r) => r.id !== reqId),
        }));
        setClinicPlanRequests((prev) => prev.filter((r) => r.id !== reqId));
        showToast('Request deleted permanently');
        return { ok: true };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Could not delete request.';
        showToast(message, 'error');
        return { ok: false, error: message };
      }
    },
    [dataMode, showToast]
  );

  const createClientClinic = useCallback(
    async (
      input: ProvisionClinicInput
    ): Promise<{ ok: boolean; credentials?: IssuedCredentials; error?: string }> => {
      const requestedSlug = slugifyClinicName(input.slug || input.clinicName);
      if (dataMode === 'api') {
        const res = await apiRequest<{
          clinic: ClientClinic;
          credentials: {
            username: string;
            email: string;
            tempPassword: string;
          };
        }>('/api/platform/clinics', {
          method: 'POST',
          body: JSON.stringify({ ...input, slug: requestedSlug, billingCycle: 'monthly', websiteEnabled: false }),
        });
        if (!res.ok || !res.data?.clinic) {
          return { ok: false, error: res.error || 'Could not create clinic.' };
        }
        const finalSlug = res.data.clinic.slug || requestedSlug;
        setState((prev) => ({
          ...prev,
          clientClinics: [res.data!.clinic, ...prev.clientClinics],
        }));
        showToast(`${input.clinicName} created`);
        return {
          ok: true,
          credentials: {
            clinicName: input.clinicName,
            slug: finalSlug,
            ownerName: input.ownerName,
            username: res.data.credentials.username,
            email: res.data.credentials.email,
            phone: input.phone,
            tempPassword: res.data.credentials.tempPassword,
            plan: input.plan,
          },
        };
      }

      const clinicId = generateId('clinic');
      const existingSlugs = new Set(state.clientClinics.map((c) => c.slug));
      let uniqueSlug = requestedSlug;
      let counter = 2;
      while (existingSlugs.has(uniqueSlug)) {
        uniqueSlug = `${requestedSlug}-${counter++}`;
      }
      const newClinic: ClientClinic = {
        id: clinicId,
        name: input.clinicName.trim(),
        slug: uniqueSlug,
        ownerName: input.ownerName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        city: input.city.trim(),
        plan: input.plan,
        billingCycle: 'monthly',
        status: 'active',
        primaryColor: input.primaryColor || '#0F766E',
        logoDataUrl: input.logoDataUrl || '',
        customDomain: input.customDomain?.trim() || '',
        websiteEnabled: false,
        hasApiKey: false,
        apiKeyPrefix: '',
        allowedOrigins: input.allowedOrigins?.trim() || '',
        guidanceVideoUrl: input.guidanceVideoUrl?.trim() || '',
        expiresAt: input.expiresAt || computeExpiryDate('monthly'),
        superAdminUsername: input.username.trim().toLowerCase(),
        superAdminEmail: input.email.trim().toLowerCase(),
        usersCount: 1,
        patientsCount: 0,
        createdAt: todayISO(),
      };
      setState((prev) => ({
        ...prev,
        clientClinics: [newClinic, ...prev.clientClinics],
        accounts: [
          ...prev.accounts,
          {
            id: generateId('acc'),
            clinicId,
            clinicName: newClinic.name,
            ownerName: newClinic.ownerName,
            username: newClinic.superAdminUsername,
            email: newClinic.email,
            phone: newClinic.phone,
            city: newClinic.city,
            password: input.tempPassword,
            plan: newClinic.plan,
            role: 'super_admin',
            mustChangePassword: true,
            guidanceSeen: false,
          },
        ],
      }));
      showToast(`${newClinic.name} created (demo mode)`);
      return {
        ok: true,
        credentials: {
          clinicName: newClinic.name,
          slug: uniqueSlug,
          ownerName: newClinic.ownerName,
          username: newClinic.superAdminUsername || newClinic.email,
          email: newClinic.email,
          phone: newClinic.phone,
          tempPassword: input.tempPassword,
          plan: newClinic.plan,
        },
      };
    },
    [dataMode, state.clientClinics, showToast]
  );

  const updateClientClinic = useCallback(
    async (
      clinicId: string,
      input: EditClinicInput
    ): Promise<{ ok: boolean; error?: string }> => {
      const cleanSlug = input.slug ? slugifyClinicName(input.slug) : undefined;
      if (dataMode === 'api') {
        const res = await apiRequest<{ ok: boolean; clinic?: Partial<ClientClinic> }>(
          `/api/platform/clinics/${encodeURIComponent(clinicId)}`,
          {
            method: 'PATCH',
            body: JSON.stringify({ ...input, slug: cleanSlug, billingCycle: 'monthly' }),
          }
        );
        if (!res.ok) {
          return { ok: false, error: res.error || 'Could not update clinic.' };
        }
      }
      setState((prev) => ({
        ...prev,
        clientClinics: prev.clientClinics.map((c) =>
          c.id === clinicId
            ? {
                ...c,
                name: input.name.trim(),
                slug: cleanSlug || c.slug,
                ownerName: input.ownerName.trim(),
                email: input.email.trim().toLowerCase(),
                phone: input.phone.trim(),
                city: input.city.trim(),
                plan: input.plan,
                billingCycle: 'monthly',
                primaryColor: input.primaryColor || c.primaryColor,
                logoDataUrl: input.logoDataUrl ?? c.logoDataUrl,
                customDomain: input.customDomain !== undefined ? input.customDomain.trim() : c.customDomain,
                websiteEnabled:
                  input.websiteEnabled !== undefined ? input.websiteEnabled : c.websiteEnabled,
                guidanceVideoUrl: input.guidanceVideoUrl ?? c.guidanceVideoUrl,
                expiresAt: input.expiresAt || c.expiresAt,
              }
            : c
        ),
        settings:
          prev.currentUser?.clinicId === clinicId
            ? {
                ...prev.settings,
                clinicName: input.name.trim(),
                slug: cleanSlug || prev.settings.slug,
                plan: input.plan,
                customDomain:
                  input.customDomain !== undefined
                    ? input.customDomain.trim()
                    : prev.settings.customDomain,
                websiteEnabled:
                  input.websiteEnabled !== undefined
                    ? input.websiteEnabled
                    : prev.settings.websiteEnabled,
              }
            : prev.settings,
        accounts: prev.accounts.map((a) =>
          a.clinicId === clinicId
            ? {
                ...a,
                clinicName: input.name.trim(),
                city: input.city.trim(),
                phone: input.phone.trim(),
                plan: input.plan,
              }
            : a
        ),
      }));
      showToast(`${input.name.trim()} updated`);
      return { ok: true };
    },
    [dataMode, showToast]
  );

  const setClinicStatus = useCallback(
    async (
      clinicId: string,
      status: Exclude<ClinicStatus, 'suspended'>
    ): Promise<{ ok: boolean; error?: string }> => {
      const target = state.clientClinics.find((c) => c.id === clinicId);
      if (!target) return { ok: false, error: 'Clinic not found.' };

      if (dataMode === 'api') {
        const res =
          status === 'removed'
            ? await apiRequest(`/api/platform/clinics/${encodeURIComponent(clinicId)}`, {
                method: 'DELETE',
              })
            : await apiRequest(`/api/platform/clinics/${encodeURIComponent(clinicId)}`, {
                method: 'PATCH',
                body: JSON.stringify({ status }),
              });
        if (!res.ok) {
          showToast(res.error || 'Could not update clinic status.', 'error');
          return { ok: false, error: res.error };
        }
      }

      setState((prev) => ({
        ...prev,
        clientClinics: prev.clientClinics.map((c) =>
          c.id === clinicId
            ? {
                ...c,
                status,
                removedAt: status === 'removed' ? todayISO() : undefined,
              }
            : c
        ),
      }));

      const labelMap = {
        active: 'reactivated',
        hold: 'placed on hold',
        banned: 'banned',
        removed: 'removed',
      };
      showToast(`${target.name} is now ${labelMap[status]}`, status === 'active' ? 'success' : 'info');
      return { ok: true };
    },
    [state.clientClinics, dataMode, showToast]
  );

  const deleteClientClinic = useCallback(
    async (clinicId: string) => setClinicStatus(clinicId, 'removed'),
    [setClinicStatus]
  );

  const toggleClinicStatus = useCallback(
    async (clinicId: string) => {
      const target = state.clientClinics.find((c) => c.id === clinicId);
      if (!target) return;
      const nextStatus = normalizeClinicStatus(target.status) === 'active' ? 'hold' : 'active';
      await setClinicStatus(clinicId, nextStatus);
    },
    [state.clientClinics, setClinicStatus]
  );

  const resetClinicSuperAdminPassword = useCallback(
    async (
      clinicId: string,
      newTempPassword: string
    ): Promise<{ ok: boolean; credentials?: IssuedCredentials; error?: string }> => {
      const clinic = state.clientClinics.find((c) => c.id === clinicId);
      if (!clinic) return { ok: false, error: 'Clinic not found.' };

      if (dataMode === 'api') {
        const res = await apiRequest<{
          credentials: { username: string; email: string; tempPassword: string };
        }>(`/api/platform/clinics/${encodeURIComponent(clinicId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ resetPassword: newTempPassword }),
        });
        if (!res.ok || !res.data?.credentials) {
          return { ok: false, error: res.error || 'Could not reset password.' };
        }
        showToast(`Temporary password reset for ${clinic.name}`);
        return {
          ok: true,
          credentials: {
            clinicName: clinic.name,
            ownerName: clinic.ownerName,
            username: res.data.credentials.username,
            email: res.data.credentials.email,
            phone: clinic.phone,
            tempPassword: res.data.credentials.tempPassword,
            plan: clinic.plan,
          },
        };
      }

      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) =>
          a.clinicId === clinicId && a.role === 'super_admin'
            ? { ...a, password: newTempPassword, mustChangePassword: true }
            : a
        ),
      }));
      showToast(`Temporary password reset for ${clinic.name} (demo mode)`);
      return {
        ok: true,
        credentials: {
          clinicName: clinic.name,
          ownerName: clinic.ownerName,
          username: clinic.superAdminUsername || clinic.email,
          email: clinic.email,
          phone: clinic.phone,
          tempPassword: newTempPassword,
          plan: clinic.plan,
        },
      };
    },
    [state.clientClinics, dataMode, showToast]
  );

  const updatePlans = useCallback(
    async (plans: PlanConfig[]): Promise<{ ok: boolean; error?: string }> => {
      const normalized = plans.map((p, idx) => ({
        ...p,
        monthlyPkr: Math.max(1, Math.round(Number(p.monthlyPkr) || 1)),
        yearlyPkr: null,
        sortOrder: p.sortOrder || idx + 1,
        features: p.features.map((f) => f.trim()).filter(Boolean),
      }));

      if (dataMode === 'api') {
        const res = await apiRequest<{ ok: boolean; plans?: PlanConfig[] }>('/api/plans', {
          method: 'PUT',
          body: JSON.stringify({ plans: normalized }),
        });
        if (!res.ok) {
          return { ok: false, error: res.error || 'Could not save plans.' };
        }
        setState((prev) => ({
          ...prev,
          plans: res.data?.plans?.length ? res.data.plans : normalized,
        }));
        showToast('Plans & pricing saved to database');
        return { ok: true };
      }

      setState((prev) => ({
        ...prev,
        plans: normalized,
      }));
      showToast('Plans & pricing updated (demo mode)');
      return { ok: true };
    },
    [dataMode, showToast]
  );

  const updateSettings = useCallback(
    (updates: Partial<ClinicSettings>) => {
      setState((prev) => {
        const merged = { ...prev.settings, ...updates };
        if (dataMode === 'api') {
          void apiRequest('/api/settings', {
            method: 'PUT',
            body: JSON.stringify(merged),
          });
        }
        const activeClinicId = prev.currentUser?.clinicId || 'clinic_demo_1';
        return {
          ...prev,
          settings: merged,
          clientClinics: prev.clientClinics.map((c) =>
            c.id === activeClinicId
              ? {
                  ...c,
                  name: merged.clinicName,
                  slug: merged.slug || c.slug,
                  primaryColor: merged.primaryColor || c.primaryColor,
                  logoDataUrl: merged.logoDataUrl ?? c.logoDataUrl,
                  customDomain:
                    merged.customDomain !== undefined ? merged.customDomain : c.customDomain,
                  websiteEnabled:
                    merged.websiteEnabled !== undefined
                      ? merged.websiteEnabled
                      : c.websiteEnabled,
                }
              : c
          ),
        };
      });
      showToast('Clinic settings saved');
    },
    [dataMode, showToast]
  );

  const uploadPublicMedia = useCallback(
    async (file: File): Promise<{ ok: boolean; url?: string; error?: string }> => {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        return { ok: false, error: 'Image must be JPG, PNG, or WebP.' };
      }
      if (file.size > 5 * 1024 * 1024) {
        return { ok: false, error: 'Image must be under 5 MB.' };
      }

      if (dataMode === 'api') {
        try {
          const fd = new FormData();
          fd.append('file', file);
          const res = await fetch('/api/settings/media', {
            method: 'POST',
            credentials: 'include',
            headers: { 'X-Requested-With': 'MediSaaS' },
            body: fd,
          });
          const data = (await res.json()) as { ok?: boolean; url?: string; error?: string };
          if (!res.ok || !data.url) {
            return { ok: false, error: data.error || 'Could not upload image.' };
          }
          return { ok: true, url: data.url };
        } catch {
          return { ok: false, error: 'Upload server unavailable.' };
        }
      }

      try {
        const dataUrl = await fileToDataUrl(file);
        return { ok: true, url: dataUrl };
      } catch {
        return { ok: false, error: 'Could not read image file.' };
      }
    },
    [dataMode]
  );

  const bookPublicDemoAppointment = useCallback(
    (slug: string, input: PublicDemoBookingInput): PublicDemoBookingResult => {
      const targetClinic = state.clientClinics.find((c) => c.slug === slug);
      const clinicPlan = targetClinic?.plan || state.settings.plan;
      const enabled =
        targetClinic !== undefined
          ? Boolean(targetClinic.websiteEnabled)
          : Boolean(state.settings.websiteEnabled);

      if (!isProPlan(clinicPlan) || !enabled) {
        return { ok: false, error: 'External website connect is not active for this clinic.' };
      }

      const doctor = state.doctors.find((d) => d.id === input.doctorId);
      if (!doctor) {
        return { ok: false, error: 'Selected doctor was not found.' };
      }

      const phoneDigits = normalizePhoneDigits(input.phone);
      if (phoneDigits.length < 10) {
        return { ok: false, error: 'Please enter a valid phone number.' };
      }

      let patient = state.patients.find((p) => normalizePhoneDigits(p.phone) === phoneDigits);
      let newPatient: Patient | null = null;
      if (!patient) {
        let maxMrnNum = 2400;
        const usedMrns = new Set<string>();
        for (const p of state.patients) {
          const m = String(p.mrn || '').trim().toUpperCase();
          if (m) usedMrns.add(m);
          const numMatch = m.match(/(\d+)$/);
          if (numMatch) {
            const n = Number(numMatch[1]);
            if (Number.isFinite(n) && n > maxMrnNum) maxMrnNum = n;
          }
        }
        let mrn = `MR-${maxMrnNum + 1}`;
        while (usedMrns.has(mrn)) {
          maxMrnNum += 1;
          mrn = `MR-${maxMrnNum + 1}`;
        }
        newPatient = {
          id: generateId('pat'),
          mrn,
          name: input.patientName.trim(),
          age: 30,
          gender: 'Other',
          phone: input.phone.trim(),
          cnic: '',
          bloodGroup: 'Unknown',
          city: state.settings.city || 'Lahore',
          allergies: 'None',
          chronicConditions: 'None',
          createdAt: todayISO(),
          lastVisit: input.date,
        };
        patient = newPatient;
      }

      const existingSameDay = state.appointments.filter(
        (a) => a.doctorId === doctor.id && a.date === input.date
      );
      if (
        existingSameDay.some(
          (a) => a.time === input.time && a.status !== 'Cancelled'
        )
      ) {
        return { ok: false, error: 'This time slot was just taken. Please pick another slot.' };
      }

      const nextToken = existingSameDay.reduce((max, a) => Math.max(max, a.tokenNumber), 0) + 1;
      const serviceList = state.settings.services || [];
      const selectedServices: AppointmentServiceItem[] = Array.from(new Set(input.serviceIds || []))
        .map((id) => serviceList.find((s) => s.id === id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s && s.active !== false))
        .map((s) => ({ id: s.id, name: s.name, pricePkr: Number(s.pricePkr || 0) }));
      const billTotal =
        Number(doctor.fee || 0) +
        selectedServices.reduce((sum, s) => sum + Number(s.pricePkr || 0), 0);
      const threshold = Number(state.settings.advanceThreshold ?? DEFAULT_ADVANCE_THRESHOLD);
      const percent = Number(state.settings.advancePercent ?? DEFAULT_ADVANCE_PERCENT);
      const advanceAmount = computeAdvanceAmount(billTotal, threshold, percent);
      const advanceRequired = advanceAmount > 0;

      if (advanceRequired) {
        if (!input.paymentMethod) {
          return { ok: false, error: 'Please select a payment method for the 5% advance transfer.' };
        }
        if (!input.transactionId || input.transactionId.trim().length < 4) {
          return { ok: false, error: 'Please enter a valid transaction ID for your advance transfer.' };
        }
        if (!input.screenshotDataUrl) {
          return {
            ok: false,
            error: `Bookings above PKR ${threshold.toLocaleString('en-PK')} require uploading your ${percent}% advance screenshot (PKR ${advanceAmount.toLocaleString('en-PK')}).`,
          };
        }
      }

      const aptId = generateId('apt');
      if (advanceRequired && input.screenshotDataUrl) {
        void saveDemoFileDataUrl(`apt_adv_${aptId}`, input.screenshotDataUrl);
      }

      const paymentStatus: Appointment['paymentStatus'] = advanceRequired
        ? 'advance_pending_verification'
        : 'none';
      const newApt: Appointment = {
        id: aptId,
        patientId: patient.id,
        patientName: patient.name,
        patientMrn: patient.mrn,
        patientPhone: patient.phone,
        doctorId: doctor.id,
        doctorName: doctor.name,
        date: input.date,
        time: input.time,
        reason:
          input.reason?.trim() ||
          (selectedServices.length > 0
            ? selectedServices.map((s) => s.name).join(', ').slice(0, 220)
            : 'Online website booking'),
        tokenNumber: nextToken,
        status: 'Waiting',
        source: input.source || 'website_ai',
        services: selectedServices,
        billTotal,
        advanceRequired,
        advanceAmount,
        paymentStatus,
        advancePaymentMethod: advanceRequired ? input.paymentMethod : '',
        transactionId: advanceRequired ? input.transactionId?.trim() || '' : '',
        hasAdvanceScreenshot: Boolean(advanceRequired && input.screenshotDataUrl),
        advanceScreenshotName: advanceRequired ? input.screenshotName || 'advance-proof.png' : '',
        advanceScreenshotType: advanceRequired ? input.screenshotType || 'image/png' : '',
        advanceScreenshotDataUrl: advanceRequired ? input.screenshotDataUrl : undefined,
        createdAt: todayISO(),
      };

      setState((prev) => ({
        ...prev,
        patients: newPatient
          ? [newPatient, ...prev.patients]
          : prev.patients.map((p) => (p.id === patient!.id ? { ...p, lastVisit: input.date } : p)),
        appointments: [newApt, ...prev.appointments],
      }));

      return {
        ok: true,
        booking: {
          tokenNumber: nextToken,
          doctorName: doctor.name,
          doctorRoom: doctor.room,
          feePkr: doctor.fee,
          services: selectedServices,
          billTotal,
          advanceRequired,
          advanceAmount,
          remainingDue: Math.max(0, billTotal - advanceAmount),
          paymentStatus,
          paymentMethod: advanceRequired ? input.paymentMethod : undefined,
          transactionId: advanceRequired ? input.transactionId?.trim() : undefined,
          date: input.date,
          time: input.time,
          status: 'Waiting',
          phone: input.phone.trim(),
          patientName: patient.name,
        },
      };
    },
    [state.clientClinics, state.settings, state.doctors, state.patients, state.appointments]
  );

  const reuploadPublicDemoAdvance = useCallback(
    (
      _slug: string,
      input: {
        phone: string;
        tokenNumber: number;
        paymentMethod: ManualPaymentMethod;
        transactionId: string;
        screenshotDataUrl: string;
        screenshotName: string;
        screenshotType: string;
      }
    ): { ok: boolean; error?: string } => {
      const targetPhone = normalizePhoneDigits(input.phone);
      const patientIds = new Set(
        state.patients
          .filter((p) => normalizePhoneDigits(p.phone) === targetPhone)
          .map((p) => p.id)
      );
      const match = state.appointments.find(
        (a) =>
          a.tokenNumber === input.tokenNumber &&
          (patientIds.has(a.patientId) || normalizePhoneDigits(a.patientPhone || '') === targetPhone)
      );
      if (!match) {
        return { ok: false, error: 'No appointment matched that phone number and token.' };
      }
      if (!match.advanceRequired) {
        return { ok: false, error: 'Advance payment is not required for this token.' };
      }
      if (match.paymentStatus === 'advance_verified') {
        return { ok: false, error: 'Advance payment is already verified.' };
      }
      void saveDemoFileDataUrl(`apt_adv_${match.id}`, input.screenshotDataUrl);
      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) =>
          a.id === match.id
            ? {
                ...a,
                paymentStatus: 'advance_pending_verification',
                advancePaymentMethod: input.paymentMethod,
                transactionId: input.transactionId.trim(),
                hasAdvanceScreenshot: true,
                advanceScreenshotName: input.screenshotName,
                advanceScreenshotType: input.screenshotType,
                advanceScreenshotDataUrl: input.screenshotDataUrl,
                advanceRejectReason: '',
              }
            : a
        ),
      }));
      return { ok: true };
    },
    [state.patients, state.appointments]
  );

  const verifyAppointmentAdvance = useCallback(
    async (appointmentId: string): Promise<{ ok: boolean; error?: string }> => {
      const target = state.appointments.find((a) => a.id === appointmentId);
      if (!target) return { ok: false, error: 'Appointment not found.' };

      if (dataMode === 'api') {
        const res = await apiRequest<{
          ok: boolean;
          paymentStatus: Appointment['paymentStatus'];
          advanceVerifiedBy?: string;
          advanceVerifiedAt?: string;
          bill?: Bill | null;
        }>(`/api/appointments/${encodeURIComponent(appointmentId)}/verify-advance`, {
          method: 'POST',
          body: JSON.stringify({}),
        });
        if (!res.ok) {
          showToast(res.error || 'Could not verify advance payment.', 'error');
          return { ok: false, error: res.error || 'Could not verify advance payment.' };
        }
        setState((prev) => {
          const verifiedAmt = res.data?.bill?.paidAmount ?? Number(target.advanceAmount || 0);
          const totalAmt = res.data?.bill?.totalAmount ?? Number(target.billTotal || 0);
          const updatedAppointments = prev.appointments.map((a) =>
            a.id === appointmentId
              ? {
                  ...a,
                  paymentStatus: 'advance_verified' as const,
                  advanceVerifiedBy: res.data?.advanceVerifiedBy || prev.currentUser?.name || 'Admin',
                  advanceVerifiedAt: res.data?.advanceVerifiedAt || todayISO(),
                  advanceRejectReason: '',
                  billingStatus: (totalAmt > 0 && verifiedAmt >= totalAmt ? 'paid' : 'partial') as Appointment['billingStatus'],
                  paidTotal: verifiedAmt,
                }
              : a
          );
          let nextBills = prev.bills;
          if (res.data?.bill) {
            const exists = prev.bills.some((b) => b.id === res.data!.bill!.id);
            nextBills = exists
              ? prev.bills.map((b) => (b.id === res.data!.bill!.id ? res.data!.bill! : b))
              : [res.data.bill, ...prev.bills];
          }
          return { ...prev, appointments: updatedAppointments, bills: nextBills };
        });
        showToast('Advance verified and added to billing ledger');
        return { ok: true };
      }

      // Demo mode
      const verifierName = state.currentUser?.name || 'Clinic Admin';
      const today = todayISO();
      const doc = state.doctors.find((d) => d.id === target.doctorId);
      const totalAmount = Math.max(Number(target.advanceAmount || 0), Number(target.billTotal || doc?.fee || 0));
      const advanceAmount = Number(target.advanceAmount || 0);
      const existingBill = state.bills.find((b) => b.appointmentId === target.id);
      const method: PaymentMethod =
        target.advancePaymentMethod === 'JazzCash' ||
        target.advancePaymentMethod === 'EasyPaisa' ||
        target.advancePaymentMethod === 'Bank Transfer'
          ? target.advancePaymentMethod
          : 'Bank Transfer';

      let generatedBill: Bill | null = null;
      if (!existingBill) {
        const services = target.services || [];
        const servicesSum = services.reduce((s, item) => s + Number(item.pricePkr || 0), 0);
        const consultFee = Math.max(0, totalAmount - servicesSum);
        const items: BillLineItem[] = [];
        if (consultFee > 0 || services.length === 0) {
          items.push({
            id: generateId('bi'),
            category: 'Consultation',
            description: `${target.doctorName} Consultation`,
            qty: 1,
            unitPrice: consultFee > 0 ? consultFee : totalAmount,
          });
        }
        services.forEach((s) => {
          items.push({
            id: generateId('bi'),
            category: 'Procedure',
            description: s.name,
            qty: 1,
            unitPrice: Number(s.pricePkr || 0),
          });
        });
        const paidAmount = Math.min(totalAmount, advanceAmount);
        generatedBill = {
          id: generateId('bill'),
          receiptNo: `MS-${new Date().getFullYear()}-${1045 + state.bills.length}`,
          patientId: target.patientId,
          patientName: target.patientName,
          doctorId: target.doctorId,
          doctorName: target.doctorName,
          date: target.date || today,
          items,
          discount: 0,
          totalAmount,
          paidAmount,
          appointmentId: target.id,
          advancePaid: advanceAmount,
          bookingToken: target.tokenNumber,
          bookingDate: target.date,
          bookingTime: target.time,
          bookingReason: target.reason,
          status: paidAmount >= totalAmount ? 'Paid' : 'Partial',
          paymentMethod: method,
          notes: `5% online advance verified (${method}${target.transactionId ? `, Txn ${target.transactionId}` : ''})`,
        };
      }

      const finalPaid = existingBill
        ? Math.min(existingBill.totalAmount, Math.max(existingBill.paidAmount, advanceAmount))
        : Math.min(totalAmount, advanceAmount);
      const finalTotal = existingBill ? existingBill.totalAmount : totalAmount;

      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) =>
          a.id === appointmentId
            ? {
                ...a,
                paymentStatus: 'advance_verified',
                advanceVerifiedBy: verifierName,
                advanceVerifiedAt: today,
                advanceRejectReason: '',
                billingStatus: finalPaid >= finalTotal ? 'paid' : 'partial',
                paidTotal: finalPaid,
              }
            : a
        ),
        bills: existingBill
          ? prev.bills.map((b) =>
              b.id === existingBill.id
                ? {
                    ...b,
                    paidAmount: finalPaid,
                    advancePaid: advanceAmount,
                    status: finalPaid >= b.totalAmount ? 'Paid' : 'Partial',
                  }
                : b
            )
          : generatedBill
            ? [generatedBill, ...prev.bills]
            : prev.bills,
      }));
      showToast('Advance payment verified (demo mode)');
      return { ok: true };
    },
    [state.appointments, state.bills, state.doctors, state.currentUser?.name, dataMode, showToast]
  );

  const rejectAppointmentAdvance = useCallback(
    async (appointmentId: string, reason: string): Promise<{ ok: boolean; error?: string }> => {
      const cleanReason = reason.trim();
      if (cleanReason.length < 3) {
        return { ok: false, error: 'Please provide a rejection reason (min 3 characters).' };
      }

      if (dataMode === 'api') {
        const res = await apiRequest<{
          ok: boolean;
          advanceVerifiedBy?: string;
          advanceVerifiedAt?: string;
        }>(`/api/appointments/${encodeURIComponent(appointmentId)}/reject-advance`, {
          method: 'POST',
          body: JSON.stringify({ reason: cleanReason }),
        });
        if (!res.ok) {
          showToast(res.error || 'Could not reject advance payment.', 'error');
          return { ok: false, error: res.error || 'Could not reject advance payment.' };
        }
        setState((prev) => ({
          ...prev,
          appointments: prev.appointments.map((a) =>
            a.id === appointmentId
              ? {
                  ...a,
                  paymentStatus: 'advance_rejected',
                  advanceRejectReason: cleanReason,
                  advanceVerifiedBy: res.data?.advanceVerifiedBy || prev.currentUser?.name,
                  advanceVerifiedAt: res.data?.advanceVerifiedAt || todayISO(),
                }
              : a
          ),
        }));
        showToast('Advance payment marked as rejected', 'info');
        return { ok: true };
      }

      setState((prev) => ({
        ...prev,
        appointments: prev.appointments.map((a) =>
          a.id === appointmentId
            ? {
                ...a,
                paymentStatus: 'advance_rejected',
                advanceRejectReason: cleanReason,
                advanceVerifiedBy: prev.currentUser?.name || 'Clinic Admin',
                advanceVerifiedAt: todayISO(),
              }
            : a
        ),
      }));
      showToast('Advance payment marked as rejected (demo mode)', 'info');
      return { ok: true };
    },
    [dataMode, showToast]
  );

  const resolveAdvanceScreenshotUrl = useCallback(
    async (apt: Appointment, download = false): Promise<string | null> => {
      if (apt.advanceScreenshotDataUrl) return apt.advanceScreenshotDataUrl;
      if (dataMode === 'api' && apt.hasAdvanceScreenshot) {
        return `/api/appointments/${encodeURIComponent(apt.id)}/screenshot${download ? '?download=1' : ''}`;
      }
      if (apt.hasAdvanceScreenshot) {
        return await getDemoFileDataUrl(`apt_adv_${apt.id}`);
      }
      return null;
    },
    [dataMode]
  );

  const refreshInbox = useCallback(async () => {
    if (dataMode !== 'api') return;
    const user = state.currentUser;
    if (
      !user ||
      (user.role !== 'super_admin' &&
        user.role !== 'admin' &&
        user.role !== 'receptionist' &&
        user.role !== 'doctor')
    ) {
      return;
    }
    const res = await apiRequest<{ messages: Record<string, unknown>[]; unreadCount: number }>(
      '/api/inbox'
    );
    if (res.ok && res.data?.messages) {
      setApiInboxUnread(Number(res.data.unreadCount || 0));
      setState((prev) => ({
        ...prev,
        inboxMessages: res.data!.messages.map(mapApiInboxMessage),
      }));
    }
  }, [dataMode, state.currentUser]);

  const refreshNotifications = useCallback(async () => {
    if (dataMode !== 'api') return;
    const user = state.currentUser;
    if (!user || user.role === 'platform_admin') return;
    const res = await apiRequest<{
      notifications: Record<string, unknown>[];
      unreadCount: number;
      recipients?: NotificationRecipient[];
    }>('/api/notifications');
    if (res.ok && res.data?.notifications) {
      const mapped = res.data.notifications.map(mapApiNotification);
      if (notifBootstrappedRef.current) {
        const newlyArrived = mapped.filter((n) => !n.read && !seenNotifIdsRef.current.has(n.id));
        if (newlyArrived.length > 0) {
          const newest = newlyArrived[0];
          showToast(newest.title, newest.priority === 'Urgent' ? 'error' : 'info');
        }
      }
      seenNotifIdsRef.current = new Set(mapped.map((n) => n.id));
      notifBootstrappedRef.current = true;
      if (res.data.recipients) {
        setNotificationRecipients(
          res.data.recipients.map((r) => ({ ...r, role: normalizeRole(r.role) }))
        );
      }
      setState((prev) => ({
        ...prev,
        notifications: mapped,
      }));
    }
  }, [dataMode, state.currentUser, showToast]);

  const refreshAppointments = useCallback(async () => {
    if (dataMode !== 'api') {
      setLastSyncedAt(new Date());
      return;
    }
    const user = state.currentUser;
    const canViewInbox =
      Boolean(user) &&
      (user!.role === 'super_admin' ||
        user!.role === 'admin' ||
        user!.role === 'receptionist' ||
        user!.role === 'doctor');

    const [aptsRes, patientsRes, billsRes, inboxRes, notifRes] = await Promise.all([
      apiRequest<{ appointments: Appointment[] }>('/api/appointments'),
      apiRequest<{ patients: Patient[] }>('/api/patients'),
      apiRequest<{ bills: Bill[] }>('/api/bills'),
      canViewInbox
        ? apiRequest<{ messages: Record<string, unknown>[]; unreadCount: number }>('/api/inbox')
        : Promise.resolve({ available: true, ok: false, status: 403, data: undefined }),
      apiRequest<{
        notifications: Record<string, unknown>[];
        unreadCount: number;
        recipients?: NotificationRecipient[];
      }>('/api/notifications'),
    ]);

    let mappedNotifications: ClinicNotification[] | null = null;
    if (notifRes.ok && notifRes.data?.notifications) {
      mappedNotifications = notifRes.data.notifications.map(mapApiNotification);
      if (notifBootstrappedRef.current) {
        const newlyArrived = mappedNotifications.filter(
          (n) => !n.read && !seenNotifIdsRef.current.has(n.id)
        );
        if (newlyArrived.length > 0) {
          const newest = newlyArrived[0];
          showToast(newest.title, newest.priority === 'Urgent' ? 'error' : 'info');
        }
      }
      seenNotifIdsRef.current = new Set(mappedNotifications.map((n) => n.id));
      notifBootstrappedRef.current = true;
      if (notifRes.data.recipients) {
        setNotificationRecipients(
          notifRes.data.recipients.map((r) => ({ ...r, role: normalizeRole(r.role) }))
        );
      }
    }
    if (inboxRes.ok && inboxRes.data) {
      setApiInboxUnread(Number(inboxRes.data.unreadCount || 0));
    }

    if (aptsRes.ok || patientsRes.ok || billsRes.ok || inboxRes.ok || notifRes.ok) {
      setState((prev) => ({
        ...prev,
        ...(aptsRes.ok && aptsRes.data?.appointments
          ? { appointments: aptsRes.data.appointments }
          : {}),
        ...(patientsRes.ok && patientsRes.data?.patients
          ? { patients: patientsRes.data.patients }
          : {}),
        ...(billsRes.ok && billsRes.data?.bills
          ? { bills: billsRes.data.bills }
          : {}),
        ...(inboxRes.ok && inboxRes.data?.messages
          ? { inboxMessages: inboxRes.data.messages.map(mapApiInboxMessage) }
          : {}),
        ...(mappedNotifications ? { notifications: mappedNotifications } : {}),
      }));
      setLastSyncedAt(new Date());
    }
  }, [dataMode, state.currentUser, showToast]);

  // Live auto-refresh appointments, patients, bills, inbox & notifications every 15s and on window focus
  useEffect(() => {
    const user = state.currentUser;
    if (!user || user.role === 'platform_admin' || dataMode !== 'api') return;
    const onFocus = () => {
      void refreshAppointments();
    };
    window.addEventListener('focus', onFocus);
    const id = window.setInterval(() => {
      void refreshAppointments();
    }, 15000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(id);
    };
  }, [state.currentUser, dataMode, refreshAppointments]);

  const sendInboxMessage = useCallback(
    async (
      input: SendInboxMessageInput
    ): Promise<{ ok: boolean; message?: InboxMessage; error?: string }> => {
      if (dataMode === 'api') {
        try {
          let res: Response;
          if (input.attachmentFile) {
            const fd = new FormData();
            fd.append('messageType', input.messageType);
            if (input.patientId) fd.append('patientId', input.patientId);
            if (input.doctorId) fd.append('doctorId', input.doctorId);
            fd.append('subject', input.subject.trim());
            fd.append('message', input.message.trim());
            fd.append('priority', input.priority);
            if (input.diagnosis) fd.append('diagnosis', input.diagnosis.trim());
            if (input.treatmentPlan) fd.append('treatmentPlan', input.treatmentPlan.trim());
            if (input.visits) fd.append('visits', JSON.stringify(input.visits));
            fd.append('attachment', input.attachmentFile);
            res = await fetch('/api/inbox', {
              method: 'POST',
              credentials: 'include',
              headers: { 'X-Requested-With': 'MediSaaS' },
              body: fd,
            });
          } else {
            res = await fetch('/api/inbox', {
              method: 'POST',
              credentials: 'include',
              headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'MediSaaS',
              },
              body: JSON.stringify({
                messageType: input.messageType,
                patientId: input.patientId || '',
                doctorId: input.doctorId || '',
                subject: input.subject.trim(),
                message: input.message.trim(),
                priority: input.priority,
                diagnosis: input.diagnosis?.trim() || '',
                treatmentPlan: input.treatmentPlan?.trim() || '',
                visits: input.visits || [],
              }),
            });
          }
          const data = (await res.json()) as {
            message?: Record<string, unknown>;
            error?: string;
          };
          if (!res.ok || !data.message) {
            const err = data?.error || 'Could not send message to Admin.';
            showToast(err, 'error');
            return { ok: false, error: err };
          }
          const saved = mapApiInboxMessage(data.message);
          setState((prev) => ({
            ...prev,
            inboxMessages: [saved, ...prev.inboxMessages],
          }));
          showToast(
            input.messageType === 'Treatment Schedule Report'
              ? 'Treatment Schedule Report sent to Admin'
              : 'Message sent to Admin'
          );
          return { ok: true, message: saved };
        } catch {
          const err = 'Could not reach server.';
          showToast(err, 'error');
          return { ok: false, error: err };
        }
      }

      // Demo mode
      const user = state.currentUser;
      const effectiveDoctorId =
        user?.role === 'doctor' ? user.doctorId : input.doctorId || state.doctors[0]?.id;
      const doc = state.doctors.find((d) => d.id === effectiveDoctorId);
      const patient = input.patientId ? state.patients.find((p) => p.id === input.patientId) : undefined;
      if (input.messageType === 'Treatment Schedule Report' && !patient) {
        return { ok: false, error: 'Please select a patient for a Treatment Schedule Report.' };
      }

      const msgId = generateId('rpt');
      let attachmentName = '';
      let attachmentType = '';
      let hasAttachment = false;
      if (input.attachmentFile) {
        const dataUrl = await fileToDataUrl(input.attachmentFile);
        await saveDemoFileDataUrl(`inbox_${msgId}`, dataUrl);
        attachmentName = input.attachmentFile.name;
        attachmentType = input.attachmentFile.type;
        hasAttachment = true;
      }

      const nowIso = new Date().toISOString();
      const newMsg: InboxMessage = {
        id: msgId,
        clinicId: user?.clinicId || 'clinic_demo_1',
        senderUserId: user?.id,
        senderName: user?.name || doc?.name || 'Doctor',
        doctorId: doc?.id || effectiveDoctorId,
        doctorName: doc?.name || user?.name || 'Doctor',
        messageType: input.messageType,
        patientId: patient?.id,
        patientName: patient?.name || '',
        patientMrn: patient?.mrn || '',
        patientPhone: patient?.phone,
        subject: input.subject.trim(),
        message: input.message.trim(),
        priority: input.priority,
        diagnosis: input.diagnosis?.trim() || '',
        treatmentPlan: input.treatmentPlan?.trim() || '',
        visits: (input.visits || []).map((v, idx) => ({
          id: v.id || `v${idx + 1}_${generateId('v').slice(-4)}`,
          date: v.date,
          time: v.time || '10:00',
          reason: v.reason.trim(),
          feeEstimate: Math.max(0, Math.round(Number(v.feeEstimate || 0))),
          notes: v.notes?.trim() || '',
          skipped: false,
        })),
        hasAttachment,
        attachmentName,
        attachmentType,
        status: 'New',
        adminRead: false,
        doctorRead: true,
        adminReply: '',
        createdAt: nowIso,
        updatedAt: nowIso,
        isDemo: true,
      };

      const notif: ClinicNotification = {
        id: generateId('notif'),
        clinicId: user?.clinicId || 'clinic_demo_1',
        senderUserId: user?.id,
        senderName: newMsg.doctorName,
        title:
          newMsg.messageType === 'Treatment Schedule Report'
            ? 'New Treatment Schedule Report'
            : `New Doctor ${newMsg.messageType}`,
        message:
          newMsg.messageType === 'Treatment Schedule Report'
            ? `${newMsg.doctorName} submitted ${newMsg.visits.length} scheduled visits for ${newMsg.patientName} (${newMsg.patientMrn}).`
            : `${newMsg.doctorName}: ${newMsg.subject}`,
        category: newMsg.messageType === 'Treatment Schedule Report' ? 'doctor_report' : 'inbox_message',
        audience: 'front_desk',
        priority: input.priority === 'Urgent' ? 'Urgent' : input.priority === 'High' ? 'High' : 'Normal',
        link: '/inbox',
        read: false,
        createdAt: nowIso,
        isDemo: true,
      };

      setState((prev) => ({
        ...prev,
        inboxMessages: [newMsg, ...prev.inboxMessages],
        notifications: [notif, ...prev.notifications],
      }));
      showToast(
        newMsg.messageType === 'Treatment Schedule Report'
          ? 'Treatment Schedule Report sent (demo mode)'
          : 'Message sent to Admin (demo mode)'
      );
      return { ok: true, message: newMsg };
    },
    [dataMode, state.currentUser, state.doctors, state.patients, showToast]
  );

  const replyInboxMessage = useCallback(
    async (
      id: string,
      adminReply: string,
      status?: InboxStatus
    ): Promise<{ ok: boolean; message?: InboxMessage; error?: string }> => {
      if (dataMode === 'api') {
        const res = await apiRequest<{ message?: Record<string, unknown> }>(
          `/api/inbox/${encodeURIComponent(id)}`,
          {
            method: 'PATCH',
            body: JSON.stringify({ adminReply, status }),
          }
        );
        if (!res.ok || !res.data?.message) {
          const err = res.error || 'Could not save reply.';
          showToast(err, 'error');
          return { ok: false, error: err };
        }
        const updated = mapApiInboxMessage(res.data.message);
        setState((prev) => ({
          ...prev,
          inboxMessages: prev.inboxMessages.map((m) => (m.id === id ? updated : m)),
        }));
        void refreshInbox();
        showToast(status === 'Done' ? 'Marked as Done' : 'Reply sent to doctor');
        return { ok: true, message: updated };
      }

      const actorName = state.currentUser?.name || 'Clinic Admin';
      const nowIso = new Date().toISOString();
      let updatedMsg: InboxMessage | undefined;
      setState((prev) => {
        const target = prev.inboxMessages.find((m) => m.id === id);
        if (!target) return prev;
        const hasNewReply = adminReply.trim().length > 0;
        const nextStatus = status || (hasNewReply && target.status === 'New' ? 'Replied' : target.status);
        updatedMsg = {
          ...target,
          adminReply: adminReply.trim() || target.adminReply,
          status: nextStatus,
          repliedBy: hasNewReply ? actorName : target.repliedBy,
          repliedAt: hasNewReply ? nowIso : target.repliedAt,
          adminRead: true,
          doctorRead: false,
          updatedAt: nowIso,
        };
        const notif: ClinicNotification = {
          id: generateId('notif'),
          clinicId: prev.currentUser?.clinicId || 'clinic_demo_1',
          senderName: actorName,
          title: hasNewReply ? 'Admin Replied to Your Message' : `Inbox Status: ${nextStatus}`,
          message: hasNewReply
            ? `${actorName}: "${adminReply.trim().slice(0, 120)}"`
            : `${actorName} updated "${target.subject}" to ${nextStatus}.`,
          category: 'inbox_reply',
          audience: 'specific_user',
          targetUserId: target.senderUserId,
          priority: 'Normal',
          link: '/inbox',
          read: false,
          createdAt: nowIso,
          isDemo: true,
        };
        return {
          ...prev,
          inboxMessages: prev.inboxMessages.map((m) => (m.id === id ? updatedMsg! : m)),
          notifications: target.senderUserId ? [notif, ...prev.notifications] : prev.notifications,
        };
      });
      showToast(status === 'Done' ? 'Marked as Done' : 'Reply sent (demo mode)');
      return { ok: true, message: updatedMsg };
    },
    [dataMode, state.currentUser?.name, refreshInbox, showToast]
  );

  const markInboxRead = useCallback(
    async (id: string) => {
      const isDoc = state.currentUser?.role === 'doctor';
      setState((prev) => ({
        ...prev,
        inboxMessages: prev.inboxMessages.map((m) =>
          m.id === id ? { ...m, ...(isDoc ? { doctorRead: true } : { adminRead: true }) } : m
        ),
      }));
      if (dataMode === 'api') {
        await apiRequest(`/api/inbox/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ markReadOnly: true }),
        });
        void refreshInbox();
      }
    },
    [dataMode, state.currentUser?.role, refreshInbox]
  );

  const bookInboxVisits = useCallback(
    async (
      id: string,
      visits: BookVisitSelectionInput[]
    ): Promise<{ ok: boolean; createdCount?: number; message?: InboxMessage; error?: string }> => {
      if (dataMode === 'api') {
        const res = await apiRequest<{
          createdCount?: number;
          createdAppointments?: Appointment[];
          message?: Record<string, unknown>;
        }>(`/api/inbox/${encodeURIComponent(id)}/book-visits`, {
          method: 'POST',
          body: JSON.stringify({ visits }),
        });
        if (!res.ok) {
          const err = res.error || 'Could not schedule visits from report.';
          showToast(err, 'error');
          return { ok: false, error: err };
        }
        const updated = res.data?.message ? mapApiInboxMessage(res.data.message) : undefined;
        const created = res.data?.createdAppointments || [];
        setState((prev) => ({
          ...prev,
          appointments: created.length > 0 ? [...created, ...prev.appointments] : prev.appointments,
          inboxMessages: updated
            ? prev.inboxMessages.map((m) => (m.id === id ? updated : m))
            : prev.inboxMessages,
        }));
        void refreshInbox();
        showToast(
          created.length > 0
            ? `Booked ${created.length} follow-up appointment(s)`
            : 'Visit selections saved'
        );
        return { ok: true, createdCount: created.length, message: updated };
      }

      // Demo mode
      const target = state.inboxMessages.find((m) => m.id === id);
      if (!target || !target.patientId) {
        return { ok: false, error: 'Report or linked patient not found.' };
      }
      const doc = state.doctors.find((d) => d.id === target.doctorId) || state.doctors[0];
      const pat = state.patients.find((p) => p.id === target.patientId);
      if (!doc || !pat) return { ok: false, error: 'Doctor or patient not found.' };

      const selMap = new Map(visits.map((v) => [v.id, v]));
      const tokenCursor = new Map<string, number>();
      const newAppointments: Appointment[] = [];
      const today = todayISO();

      const updatedVisits: TreatmentVisitItem[] = target.visits.map((visit) => {
        if (visit.bookedAppointmentId) return visit;
        const sel = selMap.get(visit.id);
        if (!sel) return visit;
        const date = sel.date || visit.date;
        const time = sel.time || visit.time;
        const reason = sel.reason || visit.reason;
        const feeEstimate = sel.feeEstimate ?? visit.feeEstimate ?? doc.fee;
        if (sel.skip || !sel.book) {
          return { ...visit, date, time, reason, feeEstimate, skipped: true };
        }
        let nextTok = tokenCursor.get(date);
        if (nextTok === undefined) {
          const maxExisting = state.appointments
            .filter((a) => a.doctorId === doc.id && a.date === date)
            .reduce((m, a) => Math.max(m, a.tokenNumber), 0);
          nextTok = maxExisting + 1;
        } else {
          nextTok += 1;
        }
        tokenCursor.set(date, nextTok);
        const aptId = generateId('apt');
        newAppointments.push({
          id: aptId,
          patientId: pat.id,
          patientName: pat.name,
          patientMrn: pat.mrn,
          patientPhone: pat.phone,
          doctorId: doc.id,
          doctorName: doc.name,
          date,
          time,
          reason,
          tokenNumber: nextTok,
          status: 'Waiting',
          source: 'doctor_report',
          billTotal: feeEstimate > 0 ? feeEstimate : doc.fee,
          paymentStatus: 'none',
          billingStatus: 'unpaid',
          paidTotal: 0,
          reportId: target.id,
          createdAt: today,
        });
        return {
          ...visit,
          date,
          time,
          reason,
          feeEstimate: feeEstimate > 0 ? feeEstimate : doc.fee,
          skipped: false,
          bookedAppointmentId: aptId,
          bookedToken: nextTok,
        };
      });

      const allBooked = updatedVisits.every((v) => Boolean(v.bookedAppointmentId));
      const anyBooked = updatedVisits.some((v) => Boolean(v.bookedAppointmentId));
      const nextStatus: InboxStatus = allBooked
        ? 'Booked'
        : anyBooked
          ? 'Partially Booked'
          : target.status;

      const updatedMsg: InboxMessage = {
        ...target,
        visits: updatedVisits,
        status: nextStatus,
        adminRead: true,
        doctorRead: newAppointments.length > 0 ? false : target.doctorRead,
        updatedAt: new Date().toISOString(),
      };

      const notif: ClinicNotification | null =
        newAppointments.length > 0 && target.senderUserId
          ? {
              id: generateId('notif'),
              clinicId: state.currentUser?.clinicId || 'clinic_demo_1',
              senderName: state.currentUser?.name || 'Reception',
              title: 'Appointments Booked from Schedule Report',
              message: `${state.currentUser?.name || 'Desk'} booked ${newAppointments.length} follow-up visit(s) for ${pat.name}.`,
              category: 'visits_booked',
              audience: 'specific_user',
              targetUserId: target.senderUserId,
              priority: 'Normal',
              link: '/inbox',
              read: false,
              createdAt: new Date().toISOString(),
              isDemo: true,
            }
          : null;

      setState((prev) => ({
        ...prev,
        appointments: [...newAppointments, ...prev.appointments],
        inboxMessages: prev.inboxMessages.map((m) => (m.id === id ? updatedMsg : m)),
        notifications: notif ? [notif, ...prev.notifications] : prev.notifications,
      }));
      showToast(
        newAppointments.length > 0
          ? `Booked ${newAppointments.length} follow-up appointment(s) (demo mode)`
          : 'Visit selections saved'
      );
      return { ok: true, createdCount: newAppointments.length, message: updatedMsg };
    },
    [dataMode, state.inboxMessages, state.doctors, state.patients, state.appointments, state.currentUser, refreshInbox, showToast]
  );

  const resolveInboxAttachmentUrl = useCallback(
    async (msg: InboxMessage, download = false): Promise<string | null> => {
      if (msg.attachmentDataUrl) return msg.attachmentDataUrl;
      if (dataMode === 'api' && msg.hasAttachment) {
        return `/api/inbox/${encodeURIComponent(msg.id)}/attachment${download ? '?download=1' : ''}`;
      }
      if (msg.hasAttachment) {
        return await getDemoFileDataUrl(`inbox_${msg.id}`);
      }
      return null;
    },
    [dataMode]
  );

  const markNotificationRead = useCallback(
    async (id: string) => {
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }));
      if (dataMode === 'api') {
        await apiRequest('/api/notifications/read', {
          method: 'POST',
          body: JSON.stringify({ id }),
        });
      }
    },
    [dataMode]
  );

  const markAllNotificationsRead = useCallback(async () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    if (dataMode === 'api') {
      await apiRequest('/api/notifications/read', {
        method: 'POST',
        body: JSON.stringify({ all: true }),
      });
    }
  }, [dataMode]);

  const sendBroadcastNotification = useCallback(
    async (input: SendNotificationInput): Promise<{ ok: boolean; error?: string }> => {
      if (dataMode === 'api') {
        const res = await apiRequest<{ notification?: Record<string, unknown> }>(
          '/api/notifications',
          {
            method: 'POST',
            body: JSON.stringify({
              title: input.title.trim(),
              message: input.message.trim(),
              audienceType: input.audience,
              targetUserId: input.targetUserId,
              priority: input.priority,
              link: input.link?.trim() || '',
            }),
          }
        );
        if (!res.ok) {
          const err = res.error || 'Could not send notification.';
          showToast(err, 'error');
          return { ok: false, error: err };
        }
        await refreshNotifications();
        showToast('Notification broadcast sent');
        return { ok: true };
      }

      const notif: ClinicNotification = {
        id: generateId('notif'),
        clinicId: state.currentUser?.clinicId || 'clinic_demo_1',
        senderUserId: state.currentUser?.id,
        senderName: state.currentUser?.name || 'Admin',
        title: input.title.trim(),
        message: input.message.trim(),
        category: 'broadcast',
        audience: input.audience,
        targetUserId: input.audience === 'specific_user' ? input.targetUserId : undefined,
        priority: input.priority,
        link: input.link?.trim() || '',
        read: false,
        createdAt: new Date().toISOString(),
        isDemo: true,
      };
      setState((prev) => ({
        ...prev,
        notifications: [notif, ...prev.notifications],
      }));
      showToast('Notification sent (demo mode)');
      return { ok: true };
    },
    [dataMode, state.currentUser, refreshNotifications, showToast]
  );

  const visibleDemoNotifications = state.notifications.filter((n) =>
    isDemoNotificationVisible(n, state.currentUser)
  );
  const notificationUnreadCount =
    dataMode === 'api'
      ? state.notifications.filter((n) => !n.read).length
      : visibleDemoNotifications.filter((n) => !n.read).length;

  const inboxUnreadCount =
    dataMode === 'api'
      ? apiInboxUnread
      : state.currentUser?.role === 'doctor'
        ? state.inboxMessages.filter(
            (m) =>
              (m.doctorId === state.currentUser?.doctorId ||
                m.senderUserId === state.currentUser?.id) &&
              m.doctorRead === false &&
              (Boolean(m.adminReply) ||
                m.status === 'Booked' ||
                m.status === 'Partially Booked' ||
                m.status === 'Done' ||
                m.status === 'Replied')
          ).length
        : state.inboxMessages.filter((m) => !m.adminRead).length;

  const effectiveRecipients: NotificationRecipient[] =
    dataMode === 'api'
      ? notificationRecipients
      : state.accounts
          .filter(
            (a) =>
              a.role !== 'platform_admin' &&
              (a.clinicId || 'clinic_demo_1') === (state.currentUser?.clinicId || 'clinic_demo_1')
          )
          .map((a) => ({
            id: a.id,
            name: a.ownerName,
            role: normalizeRole(a.role),
            doctorId: a.doctorId,
          }));

  const loadClinicUsers = useCallback(async () => {
    if (dataMode === 'api') {
      const res = await apiRequest<{ users: ClinicUser[] }>('/api/users');
      if (res.ok && res.data?.users) {
        setClinicUsers(res.data.users);
      }
      return;
    }
    const activeClinicId = state.currentUser?.clinicId || 'clinic_demo_1';
    const mapped: ClinicUser[] = state.accounts
      .filter((a) => a.role !== 'platform_admin' && (a.clinicId || 'clinic_demo_1') === activeClinicId)
      .map((a) => {
        const doc = a.doctorId ? state.doctors.find((d) => d.id === a.doctorId) : undefined;
        return {
          id: a.id,
          name: a.ownerName,
          username: a.username,
          email: a.email,
          role: normalizeRole(a.role),
          doctorId: a.doctorId,
          doctorName: doc?.name,
          doctorSpecialty: doc?.specialty,
          mustChangePassword: Boolean(a.mustChangePassword),
          guidanceSeen: Boolean(a.guidanceSeen),
          active: true,
        };
      });
    setClinicUsers(mapped);
  }, [dataMode, state.accounts, state.currentUser?.clinicId, state.doctors]);

  const createClinicUser = useCallback(
    async (input: CreateClinicUserInput): Promise<{ ok: boolean; error?: string }> => {
      if (dataMode === 'api') {
        const res = await apiRequest<{ user?: ClinicUser }>('/api/users', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        if (!res.ok || !res.data?.user) {
          return { ok: false, error: res.error || 'Could not create user.' };
        }
        setClinicUsers((prev) => [res.data!.user!, ...prev]);
        showToast(`${input.name} login created (must change password on first login)`);
        return { ok: true };
      }
      const cleanEmail = input.email.trim().toLowerCase();
      if (state.accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
        return { ok: false, error: 'A user with this email already exists.' };
      }
      const id = generateId('acc');
      setState((prev) => ({
        ...prev,
        accounts: [
          ...prev.accounts,
          {
            id,
            clinicId: prev.currentUser?.clinicId || 'clinic_demo_1',
            clinicName: prev.settings.clinicName,
            ownerName: input.name.trim(),
            username: input.username?.trim().toLowerCase() || cleanEmail.split('@')[0],
            email: cleanEmail,
            phone: input.phone || '',
            city: prev.settings.city,
            password: input.tempPassword,
            plan: prev.settings.plan,
            role: normalizeRole(input.role),
            doctorId: input.doctorId,
            mustChangePassword: true,
            guidanceSeen: false,
          },
        ],
      }));
      setClinicUsers((prev) => [
        {
          id,
          name: input.name.trim(),
          username: input.username?.trim().toLowerCase() || cleanEmail.split('@')[0],
          email: cleanEmail,
          role: normalizeRole(input.role),
          doctorId: input.doctorId,
          mustChangePassword: true,
          guidanceSeen: false,
          active: true,
        },
        ...prev,
      ]);
      showToast(`${input.name} login created (demo mode)`);
      return { ok: true };
    },
    [dataMode, state.accounts, showToast]
  );

  const updateClinicUser = useCallback(
    async (
      userId: string,
      updates: { active?: boolean; role?: UserRole; name?: string }
    ): Promise<{ ok: boolean; error?: string }> => {
      if (dataMode === 'api') {
        const res = await apiRequest(`/api/users/${encodeURIComponent(userId)}`, {
          method: 'PATCH',
          body: JSON.stringify(updates),
        });
        if (!res.ok) return { ok: false, error: res.error || 'Could not update user.' };
      }
      setClinicUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, ...updates } : u))
      );
      showToast('User account updated');
      return { ok: true };
    },
    [dataMode, showToast]
  );

  const resetClinicUserPassword = useCallback(
    async (userId: string, tempPassword: string): Promise<{ ok: boolean; error?: string }> => {
      if (tempPassword.length < 6) {
        return { ok: false, error: 'Temporary password must be at least 6 characters.' };
      }
      if (dataMode === 'api') {
        const res = await apiRequest(`/api/users/${encodeURIComponent(userId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ resetPassword: tempPassword }),
        });
        if (!res.ok) return { ok: false, error: res.error || 'Could not reset password.' };
      } else {
        setState((prev) => ({
          ...prev,
          accounts: prev.accounts.map((a) =>
            a.id === userId ? { ...a, password: tempPassword, mustChangePassword: true } : a
          ),
        }));
      }
      setClinicUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, mustChangePassword: true, active: true } : u))
      );
      showToast('Password reset. User must change password on next login.');
      return { ok: true };
    },
    [dataMode, showToast]
  );

  const deleteClinicUser = useCallback(
    async (userId: string): Promise<{ ok: boolean; error?: string }> => {
      if (dataMode === 'api') {
        const res = await apiRequest(`/api/users/${encodeURIComponent(userId)}`, {
          method: 'DELETE',
        });
        if (!res.ok) return { ok: false, error: res.error || 'Could not delete user.' };
      } else {
        setState((prev) => ({
          ...prev,
          accounts: prev.accounts.filter((a) => a.id !== userId),
        }));
      }
      setClinicUsers((prev) => prev.filter((u) => u.id !== userId));
      showToast('User account removed', 'info');
      return { ok: true };
    },
    [dataMode, showToast]
  );

  const loadMyPlan = useCallback(async () => {
    if (dataMode === 'api') {
      const res = await apiRequest<{
        plan?: { currentPlan: PlanTier; expiresAt?: string; websiteEnabled?: boolean; slug?: string };
        requests?: SubscriptionRequest[];
      }>('/api/plan');
      if (res.ok && res.data) {
        if (res.data.plan) {
          setState((prev) => ({
            ...prev,
            settings: {
              ...prev.settings,
              plan: res.data!.plan!.currentPlan,
              expiresAt: res.data!.plan!.expiresAt || prev.settings.expiresAt,
              websiteEnabled: res.data!.plan!.websiteEnabled ?? prev.settings.websiteEnabled,
              slug: res.data!.plan!.slug || prev.settings.slug,
            },
          }));
        }
        if (res.data.requests) {
          setClinicPlanRequests(res.data.requests);
        }
      }
      return;
    }
    const activeClinicId = state.currentUser?.clinicId || 'clinic_demo_1';
    setClinicPlanRequests(
      state.subscriptionRequests.filter(
        (r) => r.clinicId === activeClinicId || r.createdClinicId === activeClinicId
      )
    );
  }, [dataMode, state.currentUser?.clinicId, state.subscriptionRequests]);

  const submitPlanUpgradeRequest = useCallback(
    async (
      input: SubmitPlanUpgradeInput
    ): Promise<{ ok: boolean; request?: SubscriptionRequest; error?: string }> => {
      if (dataMode === 'api') {
        try {
          const fd = new FormData();
          fd.append('toPlan', input.toPlan);
          fd.append('paymentMethod', input.paymentMethod);
          fd.append('transactionId', input.transactionId);
          fd.append('notes', input.notes || '');
          if (input.screenshotFile) {
            fd.append('screenshot', input.screenshotFile);
          }
          const res = await fetch('/api/plan', {
            method: 'POST',
            credentials: 'include',
            headers: { 'X-Requested-With': 'MediSaaS' },
            body: fd,
          });
          const data = (await res.json()) as { request?: SubscriptionRequest; error?: string };
          if (!res.ok || !data.request) {
            return { ok: false, error: data.error || 'Could not submit upgrade request.' };
          }
          setClinicPlanRequests((prev) => [data.request!, ...prev]);
          showToast(`Plan change request ${data.request.referenceNo} submitted`);
          return { ok: true, request: data.request };
        } catch {
          return { ok: false, error: 'Could not reach server.' };
        }
      }

      const id = generateId('req');
      const referenceNo = `UPG-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;
      let screenshotName = '';
      let screenshotType = '';
      if (input.screenshotFile) {
        const dataUrl = await fileToDataUrl(input.screenshotFile);
        await saveDemoFileDataUrl(`sub_${id}`, dataUrl);
        screenshotName = input.screenshotFile.name;
        screenshotType = input.screenshotFile.type;
      }
      const activeClinicId = state.currentUser?.clinicId || 'clinic_demo_1';
      const record: SubscriptionRequest = {
        id,
        referenceNo,
        clinicId: activeClinicId,
        clinicName: state.settings.clinicName,
        ownerName: state.settings.ownerName,
        email: state.settings.email,
        phone: state.settings.phone,
        city: state.settings.city,
        requestType: 'upgrade',
        fromPlan: state.settings.plan,
        toPlan: input.toPlan,
        plan: input.toPlan,
        billingCycle: 'monthly',
        amountPkr: computePlanPrice(input.toPlan, 'monthly', state.plans),
        paymentMethod: input.paymentMethod,
        transactionId: input.transactionId.trim(),
        screenshotName,
        screenshotType,
        hasScreenshot: Boolean(input.screenshotFile),
        notes: input.notes?.trim() || '',
        status: 'Pending',
        rejectReason: '',
        createdAt: todayISO(),
        isDemo: true,
      };
      setState((prev) => ({
        ...prev,
        subscriptionRequests: [record, ...prev.subscriptionRequests],
      }));
      setClinicPlanRequests((prev) => [record, ...prev]);
      showToast(`Plan request ${referenceNo} submitted (demo mode)`);
      return { ok: true, request: record };
    },
    [dataMode, state.currentUser?.clinicId, state.plans, state.settings, showToast]
  );

  const generateClinicApiKey = useCallback(async (): Promise<{
    ok: boolean;
    apiKey?: string;
    prefix?: string;
    error?: string;
  }> => {
    const message = 'Ask MediSaaS platform admin to generate your API key.';
    showToast(message, 'info');
    return { ok: false, error: message };
  }, [showToast]);

  const revokeClinicApiKey = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    const message = 'Ask MediSaaS platform admin to manage or revoke your API key.';
    showToast(message, 'info');
    return { ok: false, error: message };
  }, [showToast]);

  const updateApiSettings = useCallback(
    async (input: {
      allowedOrigins?: string;
      doctorCanEditFee?: boolean;
    }): Promise<{ ok: boolean; error?: string }> => {
      if (dataMode === 'api') {
        const res = await apiRequest('/api/settings/api-key', {
          method: 'PATCH',
          body: JSON.stringify({ doctorCanEditFee: input.doctorCanEditFee }),
        });
        if (!res.ok) return { ok: false, error: res.error || 'Could not save settings.' };
      }
      setState((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          ...(input.doctorCanEditFee !== undefined ? { doctorCanEditFee: input.doctorCanEditFee } : {}),
        },
      }));
      showToast('Clinic policy saved');
      return { ok: true };
    },
    [dataMode, showToast]
  );

  const generatePlatformClinicApiKey = useCallback(
    async (
      clinicId: string
    ): Promise<{ ok: boolean; apiKey?: string; apiKeyPrefix?: string; apiKeyCreatedAt?: string; error?: string }> => {
      if (dataMode === 'api') {
        const res = await apiRequest<{
          apiKey?: string;
          apiKeyPrefix?: string;
          apiKeyCreatedAt?: string;
          clinic?: ClientClinic;
        }>(`/api/platform/clinics/${encodeURIComponent(clinicId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ generateApiKey: true }),
        });
        if (!res.ok || !res.data?.apiKey) {
          return { ok: false, error: res.error || 'Could not generate API key.' };
        }
        setState((prev) => ({
          ...prev,
          clientClinics: prev.clientClinics.map((c) =>
            c.id === clinicId
              ? {
                  ...c,
                  hasApiKey: true,
                  apiKeyPrefix: res.data!.apiKeyPrefix || c.apiKeyPrefix,
                  apiKeyCreatedAt: res.data!.apiKeyCreatedAt || new Date().toISOString(),
                }
              : c
          ),
        }));
        showToast('New clinic API key generated. Copy it now—it will not be shown again.');
        return {
          ok: true,
          apiKey: res.data.apiKey,
          apiKeyPrefix: res.data.apiKeyPrefix,
          apiKeyCreatedAt: res.data.apiKeyCreatedAt,
        };
      }

      const bytes = new Uint8Array(18);
      crypto.getRandomValues(bytes);
      const plain = `msk_live_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
      const prefix = `${plain.slice(0, 15)}…${plain.slice(-4)}`;
      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        clientClinics: prev.clientClinics.map((c) =>
          c.id === clinicId ? { ...c, hasApiKey: true, apiKeyPrefix: prefix, apiKeyCreatedAt: nowIso } : c
        ),
        settings:
          prev.currentUser?.clinicId === clinicId
            ? { ...prev.settings, hasApiKey: true, apiKeyPrefix: prefix, apiKeyCreatedAt: nowIso }
            : prev.settings,
      }));
      showToast('Clinic API key generated (demo mode)');
      return { ok: true, apiKey: plain, apiKeyPrefix: prefix, apiKeyCreatedAt: nowIso };
    },
    [dataMode, showToast]
  );

  const updatePlatformClinicWebsiteApi = useCallback(
    async (
      clinicId: string,
      input: {
        slug: string;
        allowedOrigins: string;
        customDomain?: string;
        websiteEnabled: boolean;
      }
    ): Promise<{ ok: boolean; slug?: string; error?: string }> => {
      const cleanSlug = slugifyClinicName(input.slug);
      const cleanOrigins = input.allowedOrigins.trim();
      const cleanDomain = (input.customDomain || '').trim();
      if (dataMode === 'api') {
        const res = await apiRequest<{ ok: boolean; clinic?: ClientClinic }>(
          `/api/platform/clinics/${encodeURIComponent(clinicId)}`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              slug: cleanSlug,
              allowedOrigins: cleanOrigins,
              customDomain: cleanDomain,
              websiteEnabled: input.websiteEnabled,
            }),
          }
        );
        if (!res.ok) {
          return { ok: false, error: res.error || 'Could not save website API settings.' };
        }
        const savedSlug = res.data?.clinic?.slug || cleanSlug;
        setState((prev) => ({
          ...prev,
          clientClinics: prev.clientClinics.map((c) =>
            c.id === clinicId
              ? {
                  ...c,
                  slug: savedSlug,
                  allowedOrigins: cleanOrigins,
                  customDomain: cleanDomain,
                  websiteEnabled: res.data?.clinic?.websiteEnabled ?? input.websiteEnabled,
                }
              : c
          ),
        }));
        showToast('External Website API settings saved');
        return { ok: true, slug: savedSlug };
      }

      setState((prev) => ({
        ...prev,
        clientClinics: prev.clientClinics.map((c) =>
          c.id === clinicId
            ? {
                ...c,
                slug: cleanSlug,
                allowedOrigins: cleanOrigins,
                customDomain: cleanDomain,
                websiteEnabled: input.websiteEnabled,
              }
            : c
        ),
      }));
      showToast('External Website API settings saved (demo mode)');
      return { ok: true, slug: cleanSlug };
    },
    [dataMode, showToast]
  );

  const revokePlatformClinicApiKey = useCallback(
    async (clinicId: string): Promise<{ ok: boolean; error?: string }> => {
      if (dataMode === 'api') {
        const res = await apiRequest(`/api/platform/clinics/${encodeURIComponent(clinicId)}`, {
          method: 'PATCH',
          body: JSON.stringify({ revokeApiKey: true }),
        });
        if (!res.ok) return { ok: false, error: res.error || 'Could not revoke clinic API key.' };
      }
      setState((prev) => ({
        ...prev,
        clientClinics: prev.clientClinics.map((c) =>
          c.id === clinicId ? { ...c, hasApiKey: false, apiKeyPrefix: '', apiKeyCreatedAt: '' } : c
        ),
      }));
      showToast('Clinic API key revoked', 'info');
      return { ok: true };
    },
    [dataMode, showToast]
  );

  const fetchSetupCounts = useCallback(async (): Promise<{
    ok: boolean;
    counts?: DatabaseCounts;
    error?: string;
  }> => {
    if (dataMode === 'api') {
      const res = await apiRequest<{ ok: boolean; counts?: DatabaseCounts }>('/api/setup?counts=1');
      if (!res.ok || !res.data?.counts) {
        return { ok: false, error: res.error || 'Could not load database counts.' };
      }
      return { ok: true, counts: res.data.counts };
    }
    return {
      ok: true,
      counts: {
        clinics: state.clientClinics.filter((c) => c.status !== 'removed').length,
        users: state.accounts.filter((a) => a.role !== 'platform_admin').length,
        patients: state.patients.length,
        appointments: state.appointments.length,
        bills: state.bills.length,
        orders: state.subscriptionRequests.length,
        doctors: state.doctors.length,
        services: state.settings.services?.length || 0,
      },
    };
  }, [dataMode, state]);

  const runDemoDataCleanup = useCallback(
    async (
      confirmText: string
    ): Promise<{ ok: boolean; result?: DemoCleanupResult; error?: string }> => {
      if (confirmText.trim() !== 'CLEAN SHIFA CARE') {
        return { ok: false, error: 'Please type CLEAN SHIFA CARE exactly to confirm.' };
      }
      if (dataMode === 'api') {
        const res = await apiRequest<DemoCleanupResult & { ok: boolean }>(
          '/api/platform/cleanup',
          {
            method: 'POST',
            body: JSON.stringify({ confirmText: confirmText.trim() }),
          }
        );
        if (!res.ok || !res.data) {
          return { ok: false, error: res.error || 'Could not clean demo data.' };
        }
        await loadPlatformData();
        showToast('Demo clinic test data cleaned');
        return {
          ok: true,
          result: {
            clinicId: res.data.clinicId,
            clinicSlug: res.data.clinicSlug,
            deleted: res.data.deleted || {},
            counts: res.data.counts,
          },
        };
      }

      const fresh = createSeedData();
      const seedOrderIds = new Set(fresh.subscriptionRequests.map((r) => r.id));
      const removedAppointments = Math.max(0, state.appointments.length - fresh.appointments.length);
      const removedPatients = Math.max(0, state.patients.length - fresh.patients.length);
      const removedOrders = state.subscriptionRequests.filter(
        (r) => !seedOrderIds.has(r.id) && (r.clinicId === 'clinic_demo_1' || r.createdClinicId === 'clinic_demo_1')
      ).length;
      setState((prev) => ({
        ...prev,
        patients: fresh.patients,
        doctors: fresh.doctors,
        appointments: fresh.appointments,
        prescriptions: fresh.prescriptions,
        vitals: fresh.vitals,
        bills: fresh.bills,
        staff: fresh.staff,
        files: fresh.files,
        inboxMessages: fresh.inboxMessages,
        notifications: fresh.notifications,
        subscriptionRequests: prev.subscriptionRequests.filter(
          (r) =>
            seedOrderIds.has(r.id) ||
            (r.clinicId !== 'clinic_demo_1' && r.createdClinicId !== 'clinic_demo_1')
        ),
        clientClinics: prev.clientClinics.map((c) =>
          c.id === 'clinic_demo_1'
            ? {
                ...c,
                plan: 'Pro',
                status: 'active',
                websiteEnabled: true,
                hasApiKey: true,
                apiKeyPrefix: 'msk_demo_shifa_…2026',
                usersCount: fresh.clientClinics[0]?.usersCount ?? 5,
                patientsCount: fresh.patients.length,
              }
            : c
        ),
      }));
      const nextCounts: DatabaseCounts = {
        clinics: state.clientClinics.filter((c) => c.status !== 'removed').length,
        users: state.accounts.filter((a) => a.role !== 'platform_admin').length,
        patients: fresh.patients.length,
        appointments: fresh.appointments.length,
        bills: fresh.bills.length,
        orders: state.subscriptionRequests.length - removedOrders,
        doctors: fresh.doctors.length,
        services: fresh.settings.services?.length || 0,
      };
      showToast('Shifa Care demo data restored cleanly (demo mode)');
      return {
        ok: true,
        result: {
          clinicId: 'clinic_demo_1',
          clinicSlug: 'shifa-care',
          deleted: {
            appointments: removedAppointments,
            patients: removedPatients,
            orders: removedOrders,
          },
          counts: nextCounts,
        },
      };
    },
    [dataMode, loadPlatformData, showToast, state]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedData();
    setState((prev) => ({
      ...fresh,
      currentUser: prev.currentUser
        ? {
            ...(prev.currentUser),
          }
        : null,
    }));
    showToast('Demo data restored to default records', 'info');
  }, [showToast]);

  return (
    <StoreContext.Provider
      value={{
        state,
        dataMode,
        lastSyncedAt,
        clinicUsers,
        clinicPlanRequests,
        inboxUnreadCount,
        notificationUnreadCount,
        visibleNotifications:
          dataMode === 'api' ? state.notifications : visibleDemoNotifications,
        notificationRecipients: effectiveRecipients,
        toasts,
        showToast,
        dismissToast,
        login,
        demoLogin,
        signup,
        logout,
        changeCredentials,
        markGuidanceSeen,
        addPatient,
        updatePatient,
        deletePatient,
        addVital,
        addPrescription,
        bookAppointment,
        updateAppointmentStatus,
        verifyAppointmentAdvance,
        rejectAppointmentAdvance,
        resolveAdvanceScreenshotUrl,
        callNextToken,
        addDoctor,
        updateDoctor,
        manageDoctorLogin,
        toggleDoctorAvailability,
        fetchUnpaidBookings,
        createBill,
        payBillBalance,
        markBillPaid,
        refreshInbox,
        sendInboxMessage,
        replyInboxMessage,
        markInboxRead,
        bookInboxVisits,
        resolveInboxAttachmentUrl,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        sendBroadcastNotification,
        addStaff,
        toggleStaffActive,
        loadClinicUsers,
        createClinicUser,
        updateClinicUser,
        resetClinicUserPassword,
        deleteClinicUser,
        loadMyPlan,
        submitPlanUpgradeRequest,
        generateClinicApiKey,
        revokeClinicApiKey,
        updateApiSettings,
        generatePlatformClinicApiKey,
        updatePlatformClinicWebsiteApi,
        revokePlatformClinicApiKey,
        fetchSetupCounts,
        runDemoDataCleanup,
        uploadPatientFile,
        deletePatientFile,
        resolveFileUrl,
        uploadGuidanceVideo,
        resolveGuidanceVideoUrl,
        submitSubscriptionRequest,
        loadPlatformData,
        resolveScreenshotUrl,
        approveSubscriptionRequest,
        rejectSubscriptionRequest,
        deleteSubscriptionRequest,
        createClientClinic,
        updateClientClinic,
        setClinicStatus,
        deleteClientClinic,
        toggleClinicStatus,
        resetClinicSuperAdminPassword,
        updatePlans,
        updateSettings,
        uploadPublicMedia,
        bookPublicDemoAppointment,
        reuploadPublicDemoAdvance,
        refreshAppointments,
        resetDemoData,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
