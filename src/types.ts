export type UserRole = 'Admin' | 'Doctor' | 'Receptionist' | 'Nurse';

export type PlanTier = 'Starter' | 'Growth' | 'Pro';

export type Gender = 'Male' | 'Female' | 'Other';

export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'Unknown';

export type AppointmentStatus = 'Waiting' | 'In Consultation' | 'Completed' | 'Cancelled';

export type BillStatus = 'Paid' | 'Pending' | 'Partial';

export type BillItemCategory = 'Consultation' | 'Lab' | 'Medicine' | 'Procedure';

export type PaymentMethod = 'Cash' | 'JazzCash' | 'EasyPaisa' | 'Card' | 'Bank Transfer';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  doctorId?: string;
}

export interface RegisteredAccount {
  id: string;
  clinicName: string;
  ownerName: string;
  email: string;
  phone: string;
  city: string;
  password: string;
  plan: PlanTier;
  role: UserRole;
  doctorId?: string;
}

export interface ClinicSettings {
  clinicName: string;
  logoInitials: string;
  logoDataUrl?: string;
  ownerName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  plan: PlanTier;
  openTime: string;
  closeTime: string;
  workingDays: string[];
  defaultConsultationFee: number;
  followUpFee: number;
  emergencyFee: number;
  taxPercent: number;
  receiptFooter: string;
  registrationNo: string;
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
  fee: number;
  room: string;
  phone: string;
  email: string;
  days: string[];
  startTime: string;
  endTime: string;
  avatarUrl?: string;
  available: boolean;
  maxTokensPerDay: number;
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  date: string;
  time: string;
  reason: string;
  tokenNumber: number;
  status: AppointmentStatus;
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
  status: BillStatus;
  paymentMethod: PaymentMethod;
  notes?: string;
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  shift: string;
  joinedDate: string;
  active: boolean;
  doctorId?: string;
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
  accounts: RegisteredAccount[];
  currentUser: AuthUser | null;
}
