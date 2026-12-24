export type UserRole =
  | 'platform_admin'
  | 'super_admin'
  | 'admin'
  | 'doctor'
  | 'receptionist'
  | 'nurse';

export type PlanTier = 'Starter' | 'Growth' | 'Pro';

export interface PlanConfig {
  id: PlanTier;
  tier: PlanTier;
  name: string;
  monthlyPkr: number;
  yearlyPkr: number | null; // unused (monthly-only pricing)
  doctorLimit: string;
  staffLimit: string;
  tagline: string;
  popular: boolean;
  active: boolean;
  sortOrder: number;
  features: string[];
}

export type BillingCycle = 'monthly' | 'yearly';

export type Gender = 'Male' | 'Female' | 'Other';

export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'Unknown';

export type AppointmentStatus = 'Waiting' | 'In Consultation' | 'Completed' | 'Cancelled';

export type AppointmentPaymentStatus =
  | 'none'
  | 'advance_pending_verification'
  | 'advance_verified'
  | 'advance_rejected';

export interface AppointmentServiceItem {
  id: string;
  name: string;
  pricePkr: number;
}

export type BillStatus = 'Paid' | 'Pending' | 'Partial';

export type BillItemCategory = 'Consultation' | 'Lab' | 'Medicine' | 'Procedure';

export type PaymentMethod = 'Cash' | 'JazzCash' | 'EasyPaisa' | 'Card' | 'Bank Transfer';

export type ManualPaymentMethod = 'Bank Transfer' | 'JazzCash' | 'EasyPaisa';

export type SubscriptionRequestStatus = 'Pending' | 'Approved' | 'Rejected';

export type ClinicStatus = 'active' | 'hold' | 'banned' | 'removed' | 'suspended';

export interface AuthUser {
  id: string;
  name: string;
  username?: string;
  email: string;
  role: UserRole;
  doctorId?: string;
  clinicId?: string;
  clinicSlug?: string;
  mustChangePassword?: boolean;
  guidanceSeen?: boolean;
}

export interface RegisteredAccount {
  id: string;
  clinicId?: string;
  clinicName: string;
  ownerName: string;
  username?: string;
  email: string;
  phone: string;
  city: string;
  password: string;
  plan: PlanTier;
  role: UserRole;
  doctorId?: string;
  mustChangePassword?: boolean;
  guidanceSeen?: boolean;
}

export interface SubscriptionRequest {
  id: string;
  referenceNo: string;
  clinicName: string;
  ownerName: string;
  email: string;
  phone: string;
  city: string;
  plan: PlanTier;
  billingCycle: BillingCycle;
  amountPkr: number;
  paymentMethod: ManualPaymentMethod;
  transactionId: string;
  screenshotName?: string;
  screenshotType?: string;
  screenshotDataUrl?: string;
  hasScreenshot?: boolean;
  notes?: string;
  status: SubscriptionRequestStatus;
  requestType?: 'new' | 'upgrade';
  clinicId?: string;
  fromPlan?: PlanTier | '';
  toPlan?: PlanTier | '';
  rejectReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdClinicId?: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface ClinicService {
  id: string;
  name: string;
  description: string;
  pricePkr: number;
  durationMin?: number;
  duration?: string;
  active?: boolean;
}

export interface ClinicGalleryItem {
  id: string;
  url: string;
  caption?: string;
}

export interface ClinicFaq {
  id?: string;
  q: string;
  a: string;
}

export interface ClinicReview {
  id?: string;
  author: string;
  rating: number;
  text?: string;
  comment?: string;
  date?: string;
  isDemo?: boolean;
}

export type AppointmentSource = 'desk' | 'website' | 'website_ai' | 'doctor_report';

export interface ClientClinic {
  id: string;
  name: string;
  slug?: string;
  ownerName: string;
  email: string;
  phone: string;
  city: string;
  plan: PlanTier;
  billingCycle: BillingCycle;
  status: ClinicStatus;
  primaryColor: string;
  logoDataUrl?: string;
  customDomain?: string;
  websiteEnabled?: boolean;
  hasApiKey?: boolean;
  apiKeyPrefix?: string;
  apiKeyCreatedAt?: string;
  allowedOrigins?: string;
  guidanceVideoUrl?: string;
  superAdminUsername?: string;
  superAdminEmail?: string;
  expiresAt?: string;
  removedAt?: string;
  usersCount?: number;
  patientsCount?: number;
  createdAt: string;
}

export interface ClinicSettings {
  clinicName: string;
  slug?: string;
  logoInitials: string;
  logoDataUrl?: string;
  primaryColor?: string;
  ownerName: string;
  email: string;
  phone: string;
  whatsappNumber?: string;
  address: string;
  city: string;
  plan: PlanTier;
  expiresAt?: string;
  openTime: string;
  closeTime: string;
  workingDays: string[];
  defaultConsultationFee: number;
  followUpFee: number;
  emergencyFee: number;
  taxPercent: number;
  receiptFooter: string;
  registrationNo: string;
  tagline?: string;
  about?: string;
  mapsUrl?: string;
  coverImageUrl?: string;
  gallery?: ClinicGalleryItem[];
  faqs?: ClinicFaq[];
  reviews?: ClinicReview[];
  services?: ClinicService[];
  websiteEnabled?: boolean;
  customDomain?: string;
  hasApiKey?: boolean;
  apiKeyPrefix?: string;
  apiKeyCreatedAt?: string;
  allowedOrigins?: string;
  doctorCanEditFee?: boolean;
  guidanceVideoUrl?: string;
  guidanceVideoTitle?: string;
  guidanceVideoHasFile?: boolean;
  guidanceVideoDemoDataUrl?: string;
  advanceThreshold?: number;
  advancePercent?: number;
  advancePaymentDetails?: string;
}

export interface VitalRecord {
  id: string;
  patientId: string;
  date: string;
  bp: string;
  pulse: number;
  temperature: string;
  weight: string;
  spo2: number;
  recordedBy: string;
}

export interface PrescriptionItem {
  medicine: string;
  dosage: string;
  duration: string;
  instructions?: string;
}

export interface Prescription {
  id: string;
  patientId: string;
  doctorId: string;
  doctorName: string;
  date: string;
  diagnosis: string;
  notes?: string;
  items: PrescriptionItem[];
}

export interface Patient {
  id: string;
  mrn: string;
  name: string;
  age: number;
  gender: Gender;
  phone: string;
  cnic?: string;
  bloodGroup: BloodGroup;
  city: string;
  allergies: string;
  chronicConditions: string;
  createdAt: string;
  lastVisit: string;
}

export interface Doctor {
  id: string;
  name: string;
  specialty: string;
  qualification: string;
  bio?: string;
  fee: number;
  room: string;
  phone: string;
  email: string;
  days: string[];
  startTime: string;
  endTime: string;
  avatarUrl?: string;
  available: boolean;
  showOnWebsite?: boolean;
  maxTokensPerDay: number;
  hasLogin?: boolean;
  loginUserId?: string;
  loginUsername?: string;
  loginEmail?: string;
  loginActive?: boolean;
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  patientMrn?: string;
  patientPhone?: string;
  doctorId: string;
  doctorName: string;
  date: string;
  time: string;
  reason: string;
  tokenNumber: number;
  status: AppointmentStatus;
  source?: AppointmentSource;
  services?: AppointmentServiceItem[];
  billTotal?: number;
  advanceRequired?: boolean;
  advanceAmount?: number;
  paymentStatus?: AppointmentPaymentStatus;
  advancePaymentMethod?: ManualPaymentMethod | string;
  transactionId?: string;
  hasAdvanceScreenshot?: boolean;
  advanceScreenshotName?: string;
  advanceScreenshotType?: string;
  advanceScreenshotDataUrl?: string;
  advanceVerifiedBy?: string;
  advanceVerifiedAt?: string;
  advanceRejectReason?: string;
  billingStatus?: 'unpaid' | 'partial' | 'paid';
  paidTotal?: number;
  reportId?: string;
  createdAt: string;
}

export interface BillLineItem {
  id: string;
  category: BillItemCategory;
  description: string;
  qty: number;
  unitPrice: number;
}

export interface Bill {
  id: string;
  receiptNo: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  date: string;
  items: BillLineItem[];
  discount: number;
  taxPercent?: number;
  taxAmount?: number;
  totalAmount: number;
  paidAmount: number;
  appointmentId?: string;
  advancePaid?: number;
  bookingToken?: number;
  bookingDate?: string;
  bookingTime?: string;
  bookingReason?: string;
  status: BillStatus;
  paymentMethod: PaymentMethod;
  notes?: string;
}

export interface UnpaidBooking {
  appointmentId: string;
  patientId: string;
  patientName: string;
  patientMrn?: string;
  patientPhone?: string;
  doctorId: string;
  doctorName: string;
  date: string;
  time: string;
  reason: string;
  tokenNumber: number;
  status: AppointmentStatus;
  source?: AppointmentSource;
  paymentStatus: AppointmentPaymentStatus;
  billingStatus: 'unpaid' | 'partial' | 'paid';
  totalFee: number;
  advancePaid: number;
  paidSoFar: number;
  remainingDue: number;
  existingBill?: {
    id: string;
    receiptNo: string;
    totalAmount: number;
    paidAmount: number;
    advancePaid: number;
    discount: number;
    status: BillStatus;
    paymentMethod: PaymentMethod;
    date?: string;
  } | null;
  suggestedItems: Omit<BillLineItem, 'id'>[];
}

export interface StaffMember {
  id: string;
  name: string;
  username?: string;
  email: string;
  phone: string;
  role: UserRole;
  shift: string;
  joinedDate: string;
  active: boolean;
  doctorId?: string;
}

export interface ClinicUser {
  id: string;
  name: string;
  username?: string;
  email: string;
  role: UserRole;
  doctorId?: string;
  doctorName?: string;
  doctorSpecialty?: string;
  mustChangePassword?: boolean;
  guidanceSeen?: boolean;
  active: boolean;
  createdAt?: string;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

export type FileCategory = 'Prescription' | 'Lab Report' | 'X-Ray-Scan' | 'CNIC-ID' | 'Other';

export interface PatientFile {
  id: string;
  patientId: string;
  category: FileCategory;
  title: string;
  fileName: string;
  contentType: string;
  size: number;
  uploadedBy: string;
  createdAt: string;
  isDemo?: boolean;
  demoDataUrl?: string;
}

export type InboxMessageType =
  | 'Treatment Schedule Report'
  | 'Patient Note'
  | 'Leave Request'
  | 'Stock/Equipment Request'
  | 'General Message';

export type InboxPriority = 'Low' | 'Normal' | 'High' | 'Urgent';

export type InboxStatus = 'New' | 'Replied' | 'Partially Booked' | 'Booked' | 'Done';

export interface TreatmentVisitItem {
  id: string;
  date: string;
  time: string;
  reason: string;
  feeEstimate?: number;
  notes?: string;
  bookedAppointmentId?: string;
  bookedToken?: number;
  bookedDate?: string;
  bookedTime?: string;
  skipped?: boolean;
}

export interface InboxMessage {
  id: string;
  clinicId?: string;
  senderUserId?: string;
  senderName: string;
  doctorId?: string;
  doctorName?: string;
  messageType: InboxMessageType;
  patientId?: string;
  patientName?: string;
  patientMrn?: string;
  patientPhone?: string;
  subject: string;
  message: string;
  priority: InboxPriority;
  diagnosis?: string;
  treatmentPlan?: string;
  visits: TreatmentVisitItem[];
  hasAttachment?: boolean;
  attachmentName?: string;
  attachmentType?: string;
  attachmentSize?: number;
  attachmentDataUrl?: string;
  status: InboxStatus;
  adminRead?: boolean;
  doctorRead?: boolean;
  adminReply?: string;
  repliedBy?: string;
  repliedAt?: string;
  createdAt: string;
  updatedAt?: string;
  isDemo?: boolean;
}

export type NotificationAudience =
  | 'all_staff'
  | 'doctors'
  | 'admins'
  | 'receptionists'
  | 'front_desk'
  | 'specific_user';

export type NotificationPriority = 'Normal' | 'High' | 'Urgent';

export interface ClinicNotification {
  id: string;
  clinicId?: string;
  senderUserId?: string;
  senderName?: string;
  title: string;
  message: string;
  category: string;
  audience: NotificationAudience;
  targetUserId?: string;
  priority: NotificationPriority;
  link?: string;
  read: boolean;
  readAt?: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface NotificationRecipient {
  id: string;
  name: string;
  role: UserRole;
  doctorId?: string;
}

export interface ClinicDataState {
  settings: ClinicSettings;
  patients: Patient[];
  doctors: Doctor[];
  appointments: Appointment[];
  prescriptions: Prescription[];
  vitals: VitalRecord[];
  bills: Bill[];
  staff: StaffMember[];
  files: PatientFile[];
  inboxMessages: InboxMessage[];
  notifications: ClinicNotification[];
  accounts: RegisteredAccount[];
  subscriptionRequests: SubscriptionRequest[];
  clientClinics: ClientClinic[];
  plans: PlanConfig[];
  currentUser: AuthUser | null;
}

export interface DatabaseCounts {
  clinics: number;
  users: number;
  patients: number;
  appointments: number;
  bills: number;
  orders: number;
  doctors: number;
  services: number;
}

export interface DemoCleanupResult {
  clinicId?: string;
  clinicSlug?: string;
  deleted: Record<string, number>;
  counts?: DatabaseCounts;
}

