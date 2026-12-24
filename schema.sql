-- MediSaaS — Cloudflare D1 SQL Schema
-- Multi-tenant design: every record carries clinic_id so each clinic only accesses its own data.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS clinics (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT 'Lahore',
  plan TEXT NOT NULL DEFAULT 'Growth' CHECK (plan IN ('Starter', 'Growth', 'Pro')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('Admin', 'Doctor', 'Receptionist', 'Nurse')),
  doctor_id TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS settings (
  clinic_id TEXT PRIMARY KEY,
  clinic_name TEXT NOT NULL,
  logo_initials TEXT NOT NULL DEFAULT 'MS',
  owner_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT 'Lahore',
  plan TEXT NOT NULL DEFAULT 'Growth',
  open_time TEXT NOT NULL DEFAULT '09:00',
  close_time TEXT NOT NULL DEFAULT '21:00',
  working_days TEXT NOT NULL DEFAULT '["Mon","Tue","Wed","Thu","Fri","Sat"]',
  default_consultation_fee INTEGER NOT NULL DEFAULT 2000,
  follow_up_fee INTEGER NOT NULL DEFAULT 1000,
  emergency_fee INTEGER NOT NULL DEFAULT 3500,
  tax_percent REAL NOT NULL DEFAULT 0,
  receipt_footer TEXT NOT NULL DEFAULT 'Thank you for visiting. Please bring this receipt on your next follow-up visit.',
  registration_no TEXT NOT NULL DEFAULT '',
  logo_data_url TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS doctors (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  name TEXT NOT NULL,
  specialty TEXT NOT NULL,
  qualification TEXT NOT NULL DEFAULT 'MBBS',
  fee INTEGER NOT NULL DEFAULT 2000,
  room TEXT NOT NULL DEFAULT 'Room 101',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  days TEXT NOT NULL DEFAULT '["Mon","Tue","Wed","Thu","Fri"]',
  start_time TEXT NOT NULL DEFAULT '09:00',
  end_time TEXT NOT NULL DEFAULT '15:00',
  avatar_url TEXT,
  available INTEGER NOT NULL DEFAULT 1,
  max_tokens_per_day INTEGER NOT NULL DEFAULT 25,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS patients (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  mrn TEXT NOT NULL,
  name TEXT NOT NULL,
  age INTEGER NOT NULL,
  gender TEXT NOT NULL CHECK (gender IN ('Male', 'Female', 'Other')),
  phone TEXT NOT NULL,
  cnic TEXT DEFAULT '',
  blood_group TEXT NOT NULL DEFAULT 'Unknown',
  city TEXT NOT NULL DEFAULT 'Lahore',
  allergies TEXT NOT NULL DEFAULT 'None',
  chronic_conditions TEXT NOT NULL DEFAULT 'None',
  created_at TEXT NOT NULL,
  last_visit TEXT NOT NULL,
  UNIQUE(clinic_id, mrn),
  FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS appointments (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  patient_id TEXT NOT NULL,
  patient_name TEXT NOT NULL,
  doctor_id TEXT NOT NULL,
  doctor_name TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  reason TEXT NOT NULL,
  token_number INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'Waiting' CHECK (status IN ('Waiting', 'In Consultation', 'Completed', 'Cancelled')),
  created_at TEXT NOT NULL,
  FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE CASCADE,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS prescriptions (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  patient_id TEXT NOT NULL,
  doctor_id TEXT NOT NULL,
  doctor_name TEXT NOT NULL,
  date TEXT NOT NULL,
  diagnosis TEXT NOT NULL,
  notes TEXT DEFAULT '',
  items_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE CASCADE,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS vitals (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  patient_id TEXT NOT NULL,
  date TEXT NOT NULL,
  bp TEXT NOT NULL,
  pulse INTEGER NOT NULL DEFAULT 76,
  temperature TEXT NOT NULL DEFAULT '98.4°F',
  weight TEXT NOT NULL DEFAULT '',
  spo2 INTEGER NOT NULL DEFAULT 98,
  recorded_by TEXT NOT NULL DEFAULT 'Clinic Staff',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE CASCADE,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS bills (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  receipt_no TEXT NOT NULL,
  patient_id TEXT NOT NULL,
  patient_name TEXT NOT NULL,
  doctor_id TEXT NOT NULL,
  doctor_name TEXT NOT NULL,
  date TEXT NOT NULL,
  discount REAL NOT NULL DEFAULT 0,
  tax_percent REAL NOT NULL DEFAULT 0,
  tax_amount REAL NOT NULL DEFAULT 0,
  total_amount REAL NOT NULL,
  paid_amount REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Paid', 'Pending', 'Partial')),
  payment_method TEXT NOT NULL DEFAULT 'Cash',
  notes TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(clinic_id, receipt_no),
  FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE CASCADE,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS bill_items (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  bill_id TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Consultation', 'Lab', 'Medicine', 'Procedure')),
  description TEXT NOT NULL,
  qty INTEGER NOT NULL DEFAULT 1,
  unit_price REAL NOT NULL,
  FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE CASCADE,
  FOREIGN KEY (bill_id) REFERENCES bills(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS staff (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('Admin', 'Doctor', 'Receptionist', 'Nurse')),
  shift TEXT NOT NULL DEFAULT '09:00 AM – 05:00 PM',
  joined_date TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  doctor_id TEXT,
  FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS files (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  patient_id TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Prescription', 'Lab Report', 'X-Ray-Scan', 'CNIC-ID', 'Other')),
  title TEXT NOT NULL,
  file_name TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size INTEGER NOT NULL,
  r2_key TEXT NOT NULL,
  uploaded_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE CASCADE,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
);

-- Indexes for fast multi-tenant clinic lookups
CREATE INDEX IF NOT EXISTS idx_users_clinic ON users(clinic_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_patients_clinic ON patients(clinic_id);
CREATE INDEX IF NOT EXISTS idx_patients_phone ON patients(clinic_id, phone);
CREATE INDEX IF NOT EXISTS idx_doctors_clinic ON doctors(clinic_id);
CREATE INDEX IF NOT EXISTS idx_appointments_clinic_date ON appointments(clinic_id, date);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor_date ON appointments(clinic_id, doctor_id, date);
CREATE INDEX IF NOT EXISTS idx_prescriptions_patient ON prescriptions(clinic_id, patient_id);
CREATE INDEX IF NOT EXISTS idx_vitals_patient ON vitals(clinic_id, patient_id);
CREATE INDEX IF NOT EXISTS idx_bills_clinic_date ON bills(clinic_id, date);
CREATE INDEX IF NOT EXISTS idx_bill_items_bill ON bill_items(clinic_id, bill_id);
CREATE INDEX IF NOT EXISTS idx_staff_clinic ON staff(clinic_id);
CREATE INDEX IF NOT EXISTS idx_files_patient ON files(clinic_id, patient_id);

-- ==========================================================
-- Demo Clinic Seed (Password for all 3 demo users: demo123)
-- ==========================================================

INSERT OR IGNORE INTO clinics (id, name, owner_name, email, phone, address, city, plan)
VALUES (
  'clinic_demo_1',
  'Shifa Care Medical Center',
  'Imran Qadir',
  'admin@medisaas.demo',
  '042-35781920',
  '24-B Gulberg III, Main Boulevard',
  'Lahore',
  'Growth'
);

INSERT OR IGNORE INTO settings (
  clinic_id, clinic_name, logo_initials, owner_name, email, phone, address, city, plan,
  open_time, close_time, working_days, default_consultation_fee, follow_up_fee,
  emergency_fee, tax_percent, receipt_footer, registration_no
) VALUES (
  'clinic_demo_1',
  'Shifa Care Medical Center',
  'SC',
  'Imran Qadir',
  'admin@medisaas.demo',
  '042-35781920',
  '24-B Gulberg III, Main Boulevard',
  'Lahore',
  'Growth',
  '09:00',
  '21:00',
  '["Mon","Tue","Wed","Thu","Fri","Sat"]',
  2000,
  1000,
  3500,
  0,
  'Thank you for visiting Shifa Care. Please bring this receipt on your next follow-up visit within 7 days.',
  'PHC-LHR-88412'
);

INSERT OR IGNORE INTO doctors (id, clinic_id, name, specialty, qualification, fee, room, phone, email, days, start_time, end_time, available, max_tokens_per_day) VALUES
('doc_1', 'clinic_demo_1', 'Dr. Tariq Khan', 'General Physician', 'MBBS, FCPS (Medicine)', 2000, 'Room 101', '0300-4411220', 'doctor@medisaas.demo', '["Mon","Tue","Wed","Thu","Fri","Sat"]', '09:00', '14:00', 1, 30),
('doc_2', 'clinic_demo_1', 'Dr. Hira Khan', 'Pediatrician', 'MBBS, FCPS (Pediatrics)', 2500, 'Room 102', '0321-8899114', 'hira.khan@medisaas.demo', '["Mon","Tue","Wed","Thu","Fri"]', '10:00', '16:00', 1, 25),
('doc_3', 'clinic_demo_1', 'Dr. Usman Farooq', 'Cardiologist', 'MBBS, MD (Cardiology)', 3500, 'Room 201', '0333-5544229', 'usman.farooq@medisaas.demo', '["Mon","Wed","Fri","Sat"]', '15:00', '20:00', 1, 20),
('doc_4', 'clinic_demo_1', 'Dr. Sana Qureshi', 'Dermatologist', 'MBBS, FCPS (Dermatology)', 3000, 'Room 202', '0345-6677881', 'sana.qureshi@medisaas.demo', '["Tue","Thu","Sat"]', '11:00', '17:00', 0, 22);

-- PBKDF2-SHA256 (100,000 iterations) salted hashes for "demo123"
INSERT OR IGNORE INTO users (id, clinic_id, name, email, password_hash, role, doctor_id, active) VALUES
('usr_admin', 'clinic_demo_1', 'Imran Qadir', 'admin@medisaas.demo', 'pbkdf2$100000$42218f0edcf52d50233a23f9dbe18b76$63fb07fe7229e492b52d92a8bf775c9ea11af8224a9008d7d88622aa6cfb9093', 'Admin', NULL, 1),
('usr_doctor', 'clinic_demo_1', 'Dr. Tariq Khan', 'doctor@medisaas.demo', 'pbkdf2$100000$551b79546a8ed04ac8e63317b5a80982$38e1b32e1e20e09f6650fe2cf73739ef3235213c49d7dff39b9945fbef23a189', 'Doctor', 'doc_1', 1),
('usr_reception', 'clinic_demo_1', 'Amna Rasheed', 'reception@medisaas.demo', 'pbkdf2$100000$2fd43dc32d235d9bfddac9ef677ae266$0a129d03860fa3885a8fd5be8d261449da7dbfcb2648898887a1ba755dea5c39', 'Receptionist', NULL, 1);

INSERT OR IGNORE INTO staff (id, clinic_id, name, email, phone, role, shift, joined_date, active, doctor_id) VALUES
('stf_1', 'clinic_demo_1', 'Imran Qadir', 'admin@medisaas.demo', '0300-1122334', 'Admin', '09:00 AM – 06:00 PM', '2024-01-15', 1, NULL),
('stf_2', 'clinic_demo_1', 'Dr. Tariq Khan', 'doctor@medisaas.demo', '0300-4411220', 'Doctor', '09:00 AM – 02:00 PM', '2024-02-01', 1, 'doc_1'),
('stf_3', 'clinic_demo_1', 'Dr. Hira Khan', 'hira.khan@medisaas.demo', '0321-8899114', 'Doctor', '10:00 AM – 04:00 PM', '2024-03-10', 1, 'doc_2'),
('stf_4', 'clinic_demo_1', 'Dr. Usman Farooq', 'usman.farooq@medisaas.demo', '0333-5544229', 'Doctor', '03:00 PM – 08:00 PM', '2024-05-05', 1, 'doc_3'),
('stf_5', 'clinic_demo_1', 'Dr. Sana Qureshi', 'sana.qureshi@medisaas.demo', '0345-6677881', 'Doctor', '11:00 AM – 05:00 PM', '2024-08-20', 1, 'doc_4'),
('stf_6', 'clinic_demo_1', 'Amna Rasheed', 'reception@medisaas.demo', '0322-9900441', 'Receptionist', '08:30 AM – 04:30 PM', '2024-02-12', 1, NULL),
('stf_7', 'clinic_demo_1', 'Rabia Bano', 'rabia.nurse@medisaas.demo', '0301-7766554', 'Nurse', '09:00 AM – 05:00 PM', '2024-04-01', 1, NULL);

INSERT OR IGNORE INTO patients (id, clinic_id, mrn, name, age, gender, phone, cnic, blood_group, city, allergies, chronic_conditions, created_at, last_visit) VALUES
('pat_1', 'clinic_demo_1', 'MR-2401', 'Muhammad Bilal Ahmed', 42, 'Male', '0301-4529811', '35202-4812930-1', 'B+', 'Lahore', 'Penicillin', 'Type 2 Diabetes, Hypertension', date('now', '-30 days'), date('now')),
('pat_2', 'clinic_demo_1', 'MR-2402', 'Ayesha Siddiqui', 29, 'Female', '0322-7741023', '35201-9921044-8', 'O+', 'Lahore', 'None', 'Migraine', date('now', '-22 days'), date('now')),
('pat_3', 'clinic_demo_1', 'MR-2403', 'Hamza Raza', 6, 'Male', '0334-1190822', '', 'A+', 'Islamabad', 'Dust', 'Mild Asthma', date('now', '-18 days'), date('now')),
('pat_4', 'clinic_demo_1', 'MR-2404', 'Fatima Noor', 54, 'Female', '0300-8832190', '42101-6653219-4', 'AB+', 'Karachi', 'Sulfa drugs', 'Ischemic Heart Disease', date('now', '-40 days'), date('now')),
('pat_5', 'clinic_demo_1', 'MR-2405', 'Kamran Malik', 37, 'Male', '0345-9081234', '33100-7483920-5', 'A-', 'Faisalabad', 'Aspirin', 'Gastritis', date('now', '-14 days'), date('now')),
('pat_6', 'clinic_demo_1', 'MR-2406', 'Sadia Mehmood', 34, 'Female', '0302-6612398', '35202-3318290-6', 'B+', 'Lahore', 'None', 'Hypothyroidism', date('now', '-12 days'), date('now'));

INSERT OR IGNORE INTO appointments (id, clinic_id, patient_id, patient_name, doctor_id, doctor_name, date, time, reason, token_number, status, created_at) VALUES
('apt_1', 'clinic_demo_1', 'pat_1', 'Muhammad Bilal Ahmed', 'doc_1', 'Dr. Tariq Khan', date('now'), '09:15', 'Diabetes & BP follow-up', 1, 'Completed', date('now')),
('apt_2', 'clinic_demo_1', 'pat_5', 'Kamran Malik', 'doc_1', 'Dr. Tariq Khan', date('now'), '09:45', 'Persistent acidity & nausea', 2, 'In Consultation', date('now')),
('apt_3', 'clinic_demo_1', 'pat_6', 'Sadia Mehmood', 'doc_1', 'Dr. Tariq Khan', date('now'), '10:15', 'Thyroid lab review', 3, 'Waiting', date('now')),
('apt_4', 'clinic_demo_1', 'pat_3', 'Hamza Raza', 'doc_2', 'Dr. Hira Khan', date('now'), '10:30', 'Wheezing & cough', 1, 'Waiting', date('now')),
('apt_5', 'clinic_demo_1', 'pat_4', 'Fatima Noor', 'doc_3', 'Dr. Usman Farooq', date('now'), '15:15', 'ECG review', 1, 'Waiting', date('now'));

INSERT OR IGNORE INTO prescriptions (id, clinic_id, patient_id, doctor_id, doctor_name, date, diagnosis, notes, items_json) VALUES
('rx_1', 'clinic_demo_1', 'pat_1', 'doc_1', 'Dr. Tariq Khan', date('now'), 'Type 2 Diabetes Mellitus', 'Repeat HbA1c in 3 months.', '[{"medicine":"Tab. Glucophage 500mg","dosage":"1-0-1","duration":"30 days","instructions":"After meals"}]'),
('rx_2', 'clinic_demo_1', 'pat_3', 'doc_2', 'Dr. Hira Khan', date('now'), 'Mild Pediatric Asthma', 'Avoid cold drinks and dust.', '[{"medicine":"Ventolin Inhaler 100mcg","dosage":"2 puffs SOS","duration":"As needed","instructions":"Use with spacer"}]');

INSERT OR IGNORE INTO bills (id, clinic_id, receipt_no, patient_id, patient_name, doctor_id, doctor_name, date, discount, tax_percent, tax_amount, total_amount, paid_amount, status, payment_method, notes) VALUES
('bill_1', 'clinic_demo_1', 'MS-2026-1041', 'pat_1', 'Muhammad Bilal Ahmed', 'doc_1', 'Dr. Tariq Khan', date('now'), 200, 0, 0, 4600, 4600, 'Paid', 'Cash', ''),
('bill_2', 'clinic_demo_1', 'MS-2026-1042', 'pat_5', 'Kamran Malik', 'doc_1', 'Dr. Tariq Khan', date('now'), 0, 0, 0, 3200, 1500, 'Partial', 'JazzCash', ''),
('bill_3', 'clinic_demo_1', 'MS-2026-1043', 'pat_4', 'Fatima Noor', 'doc_3', 'Dr. Usman Farooq', date('now'), 0, 0, 0, 6700, 0, 'Pending', 'Cash', '');

INSERT OR IGNORE INTO bill_items (id, clinic_id, bill_id, category, description, qty, unit_price) VALUES
('bi_1', 'clinic_demo_1', 'bill_1', 'Consultation', 'Follow-up Consultation', 1, 2000),
('bi_2', 'clinic_demo_1', 'bill_1', 'Lab', 'HbA1c & Fasting Glucose', 1, 2800),
('bi_3', 'clinic_demo_1', 'bill_2', 'Consultation', 'General Consultation', 1, 2000),
('bi_4', 'clinic_demo_1', 'bill_2', 'Procedure', 'IV Drip & Antiemetic', 1, 1200),
('bi_5', 'clinic_demo_1', 'bill_3', 'Consultation', 'Cardiology Consultation', 1, 3500),
('bi_6', 'clinic_demo_1', 'bill_3', 'Lab', '12-Lead ECG & Lipid Profile', 1, 3200);

INSERT OR IGNORE INTO files (id, clinic_id, patient_id, category, title, file_name, content_type, size, r2_key, uploaded_by, created_at) VALUES
('file_demo_1', 'clinic_demo_1', 'pat_1', 'Lab Report', 'HbA1c & Fasting Glucose Report (Demo)', 'hba1c-report-demo.pdf', 'application/pdf', 248320, 'clinics/clinic_demo_1/patients/pat_1/demo-hba1c-report.pdf', 'Dr. Tariq Khan', date('now')),
('file_demo_2', 'clinic_demo_1', 'pat_1', 'Prescription', 'Signed OPD Prescription (Demo)', 'prescription-demo.png', 'image/png', 184320, 'clinics/clinic_demo_1/patients/pat_1/demo-prescription.png', 'Dr. Tariq Khan', date('now', '-6 days')),
('file_demo_3', 'clinic_demo_1', 'pat_1', 'X-Ray-Scan', 'Chest X-Ray PA View (Demo)', 'chest-xray-demo.jpg', 'image/jpeg', 612400, 'clinics/clinic_demo_1/patients/pat_1/demo-chest-xray.jpg', 'Rabia Bano', date('now', '-18 days'));
