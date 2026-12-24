import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  ClinicDataState,
  Patient,
  Doctor,
  Appointment,
  AppointmentStatus,
  Prescription,
  VitalRecord,
  Bill,
  BillLineItem,
  BillStatus,
  PaymentMethod,
  StaffMember,
  ClinicSettings,
  PlanTier,
  ToastMessage,
  UserRole,
  AuthUser,
  FileCategory,
  PatientFile,
} from './types';
import { createSeedData } from './seed';
import { generateId, todayISO } from './utils';
import { apiRequest } from './api';
import {
  saveDemoFileDataUrl,
  getDemoFileDataUrl,
  deleteDemoFileDataUrl,
  fileToDataUrl,
} from './fileDb';

const STORAGE_KEY = 'medisaas_clinic_data_v1';

export type DataMode = 'checking' | 'api' | 'demo';

interface SignupInput {
  clinicName: string;
  ownerName: string;
  email: string;
  phone: string;
  city: string;
  password: string;
  plan: PlanTier;
}

interface StoreContextValue {
  state: ClinicDataState;
  dataMode: DataMode;
  toasts: ToastMessage[];
  showToast: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  // Auth
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  demoLogin: (role: UserRole) => void;
  signup: (input: SignupInput) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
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
  }) => Appointment | null;
  updateAppointmentStatus: (id: string, status: AppointmentStatus) => void;
  callNextToken: (doctorId?: string, date?: string) => Appointment | null;
  // Doctors
  addDoctor: (doc: Omit<Doctor, 'id'>) => void;
  toggleDoctorAvailability: (id: string) => void;
  // Billing
  createBill: (input: {
    patientId: string;
    doctorId: string;
    date: string;
    items: Omit<BillLineItem, 'id'>[];
    discount: number;
    taxPercent?: number;
    paidAmount: number;
    paymentMethod: PaymentMethod;
    notes?: string;
  }) => Bill | null;
  markBillPaid: (id: string, method?: PaymentMethod) => void;
  // Staff
  addStaff: (member: Omit<StaffMember, 'id'>) => void;
  toggleStaffActive: (id: string) => void;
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
  // Settings
  updateSettings: (updates: Partial<ClinicSettings>) => void;
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function normalizeSettings(raw: Partial<ClinicSettings> | undefined, fallback: ClinicSettings): ClinicSettings {
  return {
    ...fallback,
    ...(raw || {}),
    logoInitials: (raw?.logoInitials || fallback.logoInitials || 'MS').slice(0, 3).toUpperCase(),
    taxPercent: Number.isFinite(Number(raw?.taxPercent)) ? Number(raw?.taxPercent) : 0,
  };
}

function loadInitialState(): ClinicDataState {
  const seed = createSeedData();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ClinicDataState;
      if (parsed && Array.isArray(parsed.patients) && parsed.settings) {
        return {
          ...parsed,
          files: Array.isArray(parsed.files) ? parsed.files : seed.files,
          settings: normalizeSettings(parsed.settings, seed.settings),
        };
      }
    }
  } catch {
    // Fallback to seed data if localStorage is unavailable or corrupted
  }
  return seed;
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<ClinicDataState>(loadInitialState);
  const [dataMode, setDataMode] = useState<DataMode>('demo');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    if (dataMode === 'demo') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [state, dataMode]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const hydrateFromApi = useCallback(async (user: AuthUser) => {
    const seed = createSeedData();
    const [settingsRes, patientsRes, doctorsRes, aptsRes, rxRes, vitalsRes, billsRes, filesRes, staffRes] =
      await Promise.all([
        apiRequest<{ settings: ClinicSettings }>('/api/settings'),
        apiRequest<{ patients: Patient[] }>('/api/patients'),
        apiRequest<{ doctors: Doctor[] }>('/api/doctors'),
        apiRequest<{ appointments: Appointment[] }>('/api/appointments'),
        apiRequest<{ prescriptions: Prescription[] }>('/api/prescriptions'),
        apiRequest<{ vitals: VitalRecord[] }>('/api/vitals'),
        apiRequest<{ bills: Bill[] }>('/api/bills'),
        apiRequest<{ files: PatientFile[] }>('/api/files'),
        user.role === 'Admin'
          ? apiRequest<{ staff: StaffMember[] }>('/api/staff')
          : Promise.resolve({ available: true, ok: false, status: 403, data: undefined }),
      ]);

    setState((prev) => ({
      ...prev,
      currentUser: user,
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
      staff: staffRes.ok && staffRes.data?.staff ? staffRes.data.staff : prev.staff,
    }));
  }, []);

  // Probe Cloudflare Pages Functions /api/auth/me once on boot
  useEffect(() => {
    let active = true;
    apiRequest<{ user: AuthUser }>('/api/auth/me').then((res) => {
      if (!active) return;
      if (res.available) {
        setDataMode('api');
        if (res.ok && res.data?.user) {
          void hydrateFromApi(res.data.user);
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
    async (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();

      // Try Cloudflare backend first
      const apiRes = await apiRequest<{ user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail, password }),
      });

      if (apiRes.available) {
        setDataMode('api');
        if (!apiRes.ok || !apiRes.data?.user) {
          return { ok: false, error: apiRes.error || 'Invalid email or password.' };
        }
        await hydrateFromApi(apiRes.data.user);
        showToast(`Welcome back, ${apiRes.data.user.name}`);
        return { ok: true };
      }

      // Offline localStorage demo fallback
      setDataMode('demo');
      const found = state.accounts.find(
        (acc) => acc.email.toLowerCase() === cleanEmail && acc.password === password
      );
      if (!found) {
        return { ok: false, error: 'Invalid email or password. Try a demo account below.' };
      }
      setState((prev) => ({
        ...prev,
        currentUser: {
          id: found.id,
          name: found.ownerName,
          email: found.email,
          role: found.role,
          doctorId: found.doctorId,
        },
      }));
      showToast(`Welcome back, ${found.ownerName}`);
      return { ok: true };
    },
    [state.accounts, hydrateFromApi, showToast]
  );

  const demoLogin = useCallback(
    (role: UserRole) => {
      const targetEmail =
        role === 'Admin'
          ? 'admin@medisaas.demo'
          : role === 'Doctor'
            ? 'doctor@medisaas.demo'
            : 'reception@medisaas.demo';

      if (dataMode === 'api') {
        void login(targetEmail, 'demo123');
        return;
      }

      const found =
        state.accounts.find((a) => a.email === targetEmail) ||
        createSeedData().accounts.find((a) => a.email === targetEmail)!;
      setState((prev) => ({
        ...prev,
        currentUser: {
          id: found.id,
          name: found.ownerName,
          email: found.email,
          role: found.role,
          doctorId: found.doctorId,
        },
      }));
      showToast(`Signed in as ${found.role} (${found.ownerName})`);
    },
    [dataMode, login, state.accounts, showToast]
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
      const initials = input.clinicName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('') || 'MS';
      const newAccount = {
        id: generateId('acc'),
        clinicName: input.clinicName.trim(),
        ownerName: input.ownerName.trim(),
        email: cleanEmail,
        phone: input.phone.trim(),
        city: input.city.trim(),
        password: input.password,
        plan: input.plan,
        role: 'Admin' as UserRole,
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
          email: newAccount.email,
          role: 'Admin',
        },
      }));
      showToast(`Clinic account created for ${newAccount.clinicName}`);
      return { ok: true };
    },
    [state.accounts, hydrateFromApi, showToast]
  );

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
    (input: { patientId: string; doctorId: string; date: string; time: string; reason: string }) => {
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
          body: JSON.stringify(input),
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
    (doc: Omit<Doctor, 'id'>) => {
      const newDoc: Doctor = { ...doc, id: generateId('doc') };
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
            role: 'Doctor',
            shift: `${newDoc.startTime} – ${newDoc.endTime}`,
            joinedDate: todayISO(),
            active: true,
            doctorId: newDoc.id,
          },
        ],
      }));
      if (dataMode === 'api') {
        void apiRequest<{ doctor: Doctor }>('/api/doctors', {
          method: 'POST',
          body: JSON.stringify(doc),
        }).then((res) => {
          if (res.ok && res.data?.doctor) {
            setState((prev) => ({
              ...prev,
              doctors: prev.doctors.map((d) => (d.id === newDoc.id ? res.data!.doctor : d)),
            }));
          }
        });
      }
      showToast(`${newDoc.name} added to doctors directory`);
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

  const createBill = useCallback(
    (input: {
      patientId: string;
      doctorId: string;
      date: string;
      items: Omit<BillLineItem, 'id'>[];
      discount: number;
      taxPercent?: number;
      paidAmount: number;
      paymentMethod: PaymentMethod;
      notes?: string;
    }) => {
      const patient = state.patients.find((p) => p.id === input.patientId);
      const doctor = state.doctors.find((d) => d.id === input.doctorId);
      if (!patient || !doctor || input.items.length === 0) return null;

      const itemsWithId: BillLineItem[] = input.items.map((item) => ({
        ...item,
        id: generateId('bi'),
      }));
      const subtotal = itemsWithId.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
      const afterDiscount = Math.max(0, subtotal - input.discount);
      const taxPct = Math.max(0, input.taxPercent ?? state.settings.taxPercent ?? 0);
      const taxAmount = Math.round((afterDiscount * taxPct) / 100);
      const totalAmount = afterDiscount + taxAmount;
      const paidClamped = Math.min(totalAmount, Math.max(0, input.paidAmount));
      const status: BillStatus =
        paidClamped >= totalAmount ? 'Paid' : paidClamped > 0 ? 'Partial' : 'Pending';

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
        status,
        paymentMethod: input.paymentMethod,
        notes: input.notes,
      };

      setState((prev) => ({
        ...prev,
        bills: [bill, ...prev.bills],
      }));
      if (dataMode === 'api') {
        void apiRequest<{ bill: Bill }>('/api/bills', {
          method: 'POST',
          body: JSON.stringify({ ...input, taxPercent: taxPct }),
        }).then((res) => {
          if (res.ok && res.data?.bill) {
            setState((prev) => ({
              ...prev,
              bills: prev.bills.map((b) => (b.id === bill.id ? res.data!.bill : b)),
            }));
          }
        });
      }
      showToast(`Receipt ${receiptNo} created (${status})`);
      return bill;
    },
    [state.patients, state.doctors, state.bills.length, state.settings.taxPercent, dataMode, showToast]
  );

  const markBillPaid = useCallback(
    (id: string, method?: PaymentMethod) => {
      setState((prev) => ({
        ...prev,
        bills: prev.bills.map((b) =>
          b.id === id
            ? {
                ...b,
                paidAmount: b.totalAmount,
                status: 'Paid',
                paymentMethod: method || b.paymentMethod,
              }
            : b
        ),
      }));
      if (dataMode === 'api') {
        void apiRequest(`/api/bills/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ paymentMethod: method }),
        });
      }
      showToast('Bill marked as Paid');
    },
    [dataMode, showToast]
  );

  const addStaff = useCallback(
    (member: Omit<StaffMember, 'id'>) => {
      const newMember: StaffMember = { ...member, id: generateId('stf') };
      setState((prev) => ({
        ...prev,
        staff: [newMember, ...prev.staff],
      }));
      if (dataMode === 'api') {
        void apiRequest<{ member: StaffMember }>('/api/staff', {
          method: 'POST',
          body: JSON.stringify(member),
        }).then((res) => {
          if (res.ok && res.data?.member) {
            setState((prev) => ({
              ...prev,
              staff: prev.staff.map((s) => (s.id === newMember.id ? res.data!.member : s)),
            }));
          }
        });
      }
      showToast(`${newMember.name} added as ${newMember.role}`);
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

      // Offline demo mode: store metadata in localStorage & file blob in IndexedDB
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
        return {
          ...prev,
          settings: merged,
        };
      });
      showToast('Clinic settings saved');
    },
    [dataMode, showToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedData();
    setState((prev) => ({
      ...fresh,
      currentUser: prev.currentUser
        ? fresh.accounts.find((a) => a.role === prev.currentUser?.role)
          ? {
              id: fresh.accounts.find((a) => a.role === prev.currentUser?.role)!.id,
              name: fresh.accounts.find((a) => a.role === prev.currentUser?.role)!.ownerName,
              email: fresh.accounts.find((a) => a.role === prev.currentUser?.role)!.email,
              role: prev.currentUser.role,
              doctorId: fresh.accounts.find((a) => a.role === prev.currentUser?.role)?.doctorId,
            }
          : prev.currentUser
        : null,
    }));
    showToast('Demo data restored to default records', 'info');
  }, [showToast]);

  return (
    <StoreContext.Provider
      value={{
        state,
        dataMode,
        toasts,
        showToast,
        dismissToast,
        login,
        demoLogin,
        signup,
        logout,
        addPatient,
        updatePatient,
        deletePatient,
        addVital,
        addPrescription,
        bookAppointment,
        updateAppointmentStatus,
        callNextToken,
        addDoctor,
        toggleDoctorAvailability,
        createBill,
        markBillPaid,
        addStaff,
        toggleStaffActive,
        uploadPatientFile,
        deletePatientFile,
        resolveFileUrl,
        updateSettings,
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
