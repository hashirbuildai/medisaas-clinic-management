-- MediSaaS — Cloudflare D1 SQL Schema
-- Two-section multi-tenant SaaS:
--   1) Platform sales site, manual payment subscription requests, and client clinics
--   2) Per-clinic isolated software data (clinic_id scoped across all tables)

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS clinics (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT,
  owner_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT 'Lahore',
  plan TEXT NOT NULL DEFAULT 'Growth' CHECK (plan IN ('Starter', 'Growth', 'Pro')),
  billing_cycle TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'yearly')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'hold', 'banned', 'removed', 'suspended')),
  primary_color TEXT NOT NULL DEFAULT '#0F766E',
  logo_data_url TEXT NOT NULL DEFAULT '',
  custom_domain TEXT NOT NULL DEFAULT '',
  website_enabled INTEGER NOT NULL DEFAULT 0,
  api_key_hash TEXT,
  api_key_prefix TEXT,
  api_key_created_at TEXT,
  allowed_origins TEXT NOT NULL DEFAULT '',
  doctor_can_edit_fee INTEGER NOT NULL DEFAULT 1,
  expires_at TEXT,
  removed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  name TEXT NOT NULL,
  username TEXT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN (
    'platform_admin', 'super_admin', 'admin', 'doctor', 'receptionist', 'nurse',
    'Admin', 'Doctor', 'Receptionist', 'Nurse'
  )),
  doctor_id TEXT,
  must_change_password INTEGER NOT NULL DEFAULT 0,
  guidance_seen INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS settings (
  clinic_id TEXT PRIMARY KEY,
  clinic_name TEXT NOT NULL,
  slug TEXT NOT NULL DEFAULT '',
  logo_initials TEXT NOT NULL DEFAULT 'MS',
  owner_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  whatsapp_number TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT 'Lahore',
  plan TEXT NOT NULL DEFAULT 'Growth',
  primary_color TEXT NOT NULL DEFAULT '#0F766E',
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
  tagline TEXT NOT NULL DEFAULT '',
  about TEXT NOT NULL DEFAULT '',
  maps_url TEXT NOT NULL DEFAULT '',
  cover_image_url TEXT NOT NULL DEFAULT '',
  gallery_json TEXT NOT NULL DEFAULT '[]',
  faqs_json TEXT NOT NULL DEFAULT '[]',
  reviews_json TEXT NOT NULL DEFAULT '[]',
  website_enabled INTEGER NOT NULL DEFAULT 0,
  custom_domain TEXT NOT NULL DEFAULT '',
  doctor_can_edit_fee INTEGER NOT NULL DEFAULT 1,
  guidance_video_url TEXT NOT NULL DEFAULT '',
  guidance_video_title TEXT NOT NULL DEFAULT 'Getting Started with MediSaaS',
  guidance_video_file_key TEXT NOT NULL DEFAULT '',
  guidance_video_file_type TEXT NOT NULL DEFAULT '',
  guidance_video_file_name TEXT NOT NULL DEFAULT '',
  advance_threshold INTEGER NOT NULL DEFAULT 5000,
  advance_percent REAL NOT NULL DEFAULT 5,
  advance_payment_details TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS services (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_pkr INTEGER NOT NULL DEFAULT 0,
  duration_min INTEGER NOT NULL DEFAULT 20,
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS subscription_requests (
  id TEXT PRIMARY KEY,
  reference_no TEXT NOT NULL UNIQUE,
  clinic_name TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  city TEXT NOT NULL,
  plan TEXT NOT NULL CHECK (plan IN ('Starter', 'Growth', 'Pro')),
  billing_cycle TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'yearly')),
  amount_pkr INTEGER NOT NULL,
  payment_method TEXT NOT NULL,
  transaction_id TEXT NOT NULL,
  screenshot_key TEXT NOT NULL DEFAULT '',
  screenshot_name TEXT NOT NULL DEFAULT '',
  screenshot_type TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
  request_type TEXT NOT NULL DEFAULT 'new',
  clinic_id TEXT,
  from_plan TEXT,
  to_plan TEXT,
  reject_reason TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT,
  reviewed_at TEXT,
  created_clinic_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY CHECK (id IN ('Starter', 'Growth', 'Pro')),
  name TEXT NOT NULL,
  monthly_pkr INTEGER NOT NULL,
  yearly_pkr INTEGER,
  tagline TEXT NOT NULL DEFAULT '',
  doctor_limit TEXT NOT NULL DEFAULT '1 Doctor',
  staff_limit TEXT NOT NULL DEFAULT 'Up to 3 Staff',
  features_json TEXT NOT NULL DEFAULT '[]',
  popular INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS doctors (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  name TEXT NOT NULL,
  specialty TEXT NOT NULL,
  qualification TEXT NOT NULL DEFAULT 'MBBS',
  bio TEXT NOT NULL DEFAULT '',
  fee INTEGER NOT NULL DEFAULT 2000,
  room TEXT NOT NULL DEFAULT 'Room 101',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  days TEXT NOT NULL DEFAULT '["Mon","Tue","Wed","Thu","Fri"]',
  start_time TEXT NOT NULL DEFAULT '09:00',
  end_time TEXT NOT NULL DEFAULT '15:00',
  avatar_url TEXT,
  available INTEGER NOT NULL DEFAULT 1,
  show_on_website INTEGER NOT NULL DEFAULT 1,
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
  source TEXT NOT NULL DEFAULT 'desk',
  services_json TEXT NOT NULL DEFAULT '[]',
  bill_total REAL NOT NULL DEFAULT 0,
  advance_required INTEGER NOT NULL DEFAULT 0,
  advance_amount REAL NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'none' CHECK (payment_status IN ('none', 'advance_pending_verification', 'advance_verified', 'advance_rejected')),
  advance_payment_method TEXT NOT NULL DEFAULT '',
  transaction_id TEXT NOT NULL DEFAULT '',
  advance_screenshot_key TEXT NOT NULL DEFAULT '',
  advance_screenshot_name TEXT NOT NULL DEFAULT '',
  advance_screenshot_type TEXT NOT NULL DEFAULT '',
  advance_verified_by TEXT,
  advance_verified_at TEXT,
  advance_reject_reason TEXT NOT NULL DEFAULT '',
  billing_status TEXT NOT NULL DEFAULT 'unpaid',
  paid_total REAL NOT NULL DEFAULT 0,
  report_id TEXT,
  updated_at TEXT,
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
  appointment_id TEXT,
  advance_paid REAL NOT NULL DEFAULT 0,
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
  role TEXT NOT NULL CHECK (role IN (
    'super_admin', 'admin', 'doctor', 'receptionist', 'nurse',
    'Admin', 'Doctor', 'Receptionist', 'Nurse'
  )),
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

CREATE TABLE IF NOT EXISTS inbox_messages (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  sender_user_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL,
  doctor_id TEXT,
  doctor_name TEXT NOT NULL DEFAULT '',
  message_type TEXT NOT NULL DEFAULT 'General Message',
  patient_id TEXT,
  patient_name TEXT NOT NULL DEFAULT '',
  patient_mrn TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'Normal',
  status TEXT NOT NULL DEFAULT 'New',
  diagnosis TEXT NOT NULL DEFAULT '',
  treatment_plan TEXT NOT NULL DEFAULT '',
  visits_json TEXT NOT NULL DEFAULT '[]',
  booked_appointment_ids_json TEXT NOT NULL DEFAULT '[]',
  attachment_key TEXT NOT NULL DEFAULT '',
  attachment_name TEXT NOT NULL DEFAULT '',
  attachment_type TEXT NOT NULL DEFAULT '',
  admin_reply TEXT NOT NULL DEFAULT '',
  replied_by TEXT,
  replied_at TEXT,
  read_by_admin INTEGER NOT NULL DEFAULT 0,
  read_by_doctor INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  clinic_id TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'general',
  priority TEXT NOT NULL DEFAULT 'Normal',
  link TEXT NOT NULL DEFAULT '',
  audience_type TEXT NOT NULL DEFAULT 'all_staff',
  target_user_id TEXT,
  target_role TEXT,
  created_by_user_id TEXT,
  created_by_name TEXT NOT NULL DEFAULT 'System',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS notification_reads (
  notification_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  clinic_id TEXT NOT NULL,
  read_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (notification_id, user_id),
  FOREIGN KEY (notification_id) REFERENCES notifications(id) ON DELETE CASCADE
);

-- Indexes for fast multi-tenant clinic lookups
CREATE INDEX IF NOT EXISTS idx_clinics_status ON clinics(status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_clinics_slug ON clinics(slug);
CREATE INDEX IF NOT EXISTS idx_services_clinic ON services(clinic_id);
CREATE INDEX IF NOT EXISTS idx_users_clinic ON users(clinic_id);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_sub_requests_status ON subscription_requests(status);
CREATE INDEX IF NOT EXISTS idx_patients_clinic ON patients(clinic_id);
CREATE INDEX IF NOT EXISTS idx_patients_phone ON patients(clinic_id, phone);
CREATE INDEX IF NOT EXISTS idx_doctors_clinic ON doctors(clinic_id);
CREATE INDEX IF NOT EXISTS idx_appointments_clinic_date ON appointments(clinic_id, date);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor_date ON appointments(clinic_id, doctor_id, date);
CREATE INDEX IF NOT EXISTS idx_prescriptions_patient ON prescriptions(clinic_id, patient_id);
CREATE INDEX IF NOT EXISTS idx_vitals_patient ON vitals(clinic_id, patient_id);
CREATE INDEX IF NOT EXISTS idx_bills_clinic_date ON bills(clinic_id, date);
CREATE INDEX IF NOT EXISTS idx_bills_appointment ON bills(clinic_id, appointment_id);
CREATE INDEX IF NOT EXISTS idx_bill_items_bill ON bill_items(clinic_id, bill_id);
CREATE INDEX IF NOT EXISTS idx_staff_clinic ON staff(clinic_id);
CREATE INDEX IF NOT EXISTS idx_files_patient ON files(clinic_id, patient_id);
CREATE INDEX IF NOT EXISTS idx_inbox_clinic_status ON inbox_messages(clinic_id, status, created_at);
CREATE INDEX IF NOT EXISTS idx_inbox_clinic_doctor ON inbox_messages(clinic_id, doctor_id);
CREATE INDEX IF NOT EXISTS idx_inbox_clinic_patient ON inbox_messages(clinic_id, patient_id);
CREATE INDEX IF NOT EXISTS idx_notifications_clinic_created ON notifications(clinic_id, created_at);
CREATE INDEX IF NOT EXISTS idx_notification_reads_user ON notification_reads(user_id, clinic_id);

-- ==========================================================
-- Platform Tenant + Demo Clinic Seed
-- Demo passwords:
--   platform@medisaas.demo -> demo123 (platform_admin)
--   super@medisaas.demo    -> demo123 (super_admin, must_change_password=0)
--   first@medisaas.demo    -> temp123 (super_admin, must_change_password=1)
--   admin@medisaas.demo    -> demo123 (admin)
--   doctor@medisaas.demo   -> demo123 (doctor)
--   reception@medisaas.demo-> demo123 (receptionist)
-- ==========================================================

INSERT OR IGNORE INTO clinics (id, name, slug, owner_name, email, phone, address, city, plan, billing_cycle, status, primary_color, custom_domain, website_enabled, api_key_hash, api_key_prefix, api_key_created_at, allowed_origins, expires_at) VALUES
('platform', 'MediSaaS Platform HQ', 'platform', 'Platform Owner', 'platform@medisaas.demo', '0300-0000000', 'Gulberg III', 'Lahore', 'Pro', 'monthly', 'active', '#0F766E', '', 0, NULL, NULL, NULL, '', date('now', '+10 years')),
('clinic_demo_1', 'Shifa Care Medical Center', 'shifa-care', 'Imran Qadir', 'super@medisaas.demo', '042-35781920', '24-B Gulberg III, Main Boulevard', 'Lahore', 'Pro', 'monthly', 'active', '#0F766E', 'shifacare.pk', 1, 'cf46eb2a3a6720be58dacba5e7efb75918ae230c8887346da141544d0cb8ff16', 'msk_demo_shifa_…2026', '2026-01-01T00:00:00.000Z', 'shifa-care-clinic.pages.dev,shifacare.pk', date('now', '+300 days')),
('clinic_demo_2', 'Al-Noor Family Clinic', 'al-noor-family', 'Dr. Adeel Siddiqui', 'adeel@alnoor.demo', '021-34561122', 'Block 10, Gulshan-e-Iqbal', 'Karachi', 'Starter', 'monthly', 'active', '#0369A1', '', 0, NULL, NULL, NULL, '', date('now', '+18 days')),
('clinic_demo_3', 'Margalla Ortho Care', 'margalla-ortho', 'Dr. Kamran Aziz', 'kamran@margallaortho.demo', '051-2288334', 'F-10 Markaz', 'Islamabad', 'Growth', 'monthly', 'hold', '#1D4ED8', '', 0, NULL, NULL, NULL, '', date('now', '-3 days'));

INSERT OR IGNORE INTO settings (
  clinic_id, clinic_name, slug, logo_initials, owner_name, email, phone, whatsapp_number, address, city, plan, primary_color,
  open_time, close_time, working_days, default_consultation_fee, follow_up_fee,
  emergency_fee, tax_percent, receipt_footer, registration_no, tagline, about, maps_url, cover_image_url,
  gallery_json, faqs_json, reviews_json, website_enabled, custom_domain, guidance_video_title,
  advance_threshold, advance_percent, advance_payment_details
) VALUES
(
  'platform', 'MediSaaS Platform HQ', 'platform', 'MS', 'Platform Owner', 'platform@medisaas.demo', '0300-0000000', '923000000000',
  'Gulberg III', 'Lahore', 'Pro', '#0F766E', '09:00', '21:00',
  '["Mon","Tue","Wed","Thu","Fri","Sat"]', 2000, 1000, 3500, 0,
  'MediSaaS Clinic Management Platform', 'PLATFORM', '', '', '', '', '[]', '[]', '[]', 0, '', 'Getting Started with MediSaaS',
  5000, 5, ''
),
(
  'clinic_demo_1', 'Shifa Care Medical Center', 'shifa-care', 'SC', 'Imran Qadir', 'super@medisaas.demo', '042-35781920', '923004411220',
  '24-B Gulberg III, Main Boulevard', 'Lahore', 'Pro', '#0F766E', '09:00', '21:00',
  '["Mon","Tue","Wed","Thu","Fri","Sat"]', 2000, 1000, 3500, 0,
  'Thank you for visiting Shifa Care. Please bring this receipt on your next follow-up visit within 7 days.',
  'PHC-LHR-88412',
  'Multi-specialty outpatient care with instant online token booking.',
  'Shifa Care Medical Center serves families across Gulberg III and central Lahore with FCPS-qualified specialists in General Medicine, Pediatrics, Cardiology, and Dermatology.',
  'https://maps.google.com/?q=Gulberg+III+Main+Boulevard+Lahore',
  '/src/assets/images/clinic_auth_interior_1798117795408.jpg',
  '[{"id":"gal_1","url":"/src/assets/images/clinic_auth_interior_1798117795408.jpg","caption":"Main reception & waiting lounge — Gulberg III"},{"id":"gal_2","url":"/src/assets/images/doctor_tariq_portrait_1798117795678.jpg","caption":"Internal Medicine consultation desk"},{"id":"gal_3","url":"/src/assets/images/doctor_ayesha_portrait_1798117796094.jpg","caption":"Dedicated Pediatrics wing"},{"id":"gal_4","url":"/src/assets/images/doctor_usman_portrait_1798117796397.jpg","caption":"Cardiology & ECG assessment unit"}]',
  '[{"q":"How do I book an appointment online?","a":"Use the AI Booking Assistant to pick a doctor, date, and time slot. You will receive a live token number immediately."},{"q":"How can I check my live token status?","a":"Open Check Token Status, enter your phone number and token number, and view your queue status."}]',
  '[{"author":"Usman H.","rating":5,"text":"Booked my father’s cardiology token online in under a minute.","isDemo":true},{"author":"Sana R.","rating":5,"text":"Checking patients ahead from home saved us 40 minutes.","isDemo":true}]',
  1, 'shifacare.pk', 'Shifa Care Quick Staff Orientation',
  5000, 5,
  'Bank Transfer: Meezan Bank · Acct 0214-0105992211 (Title: Shifa Care Medical Center)
JazzCash: 0300-4411220 (Imran Qadir)
EasyPaisa: 0345-4411220 (Imran Qadir)'
),
(
  'clinic_demo_2', 'Al-Noor Family Clinic', 'al-noor-family', 'AN', 'Dr. Adeel Siddiqui', 'adeel@alnoor.demo', '021-34561122', '923001122334',
  'Block 10, Gulshan-e-Iqbal', 'Karachi', 'Starter', '#0369A1', '10:00', '22:00',
  '["Mon","Tue","Wed","Thu","Fri","Sat"]', 1500, 800, 2500, 0,
  'Thank you for visiting Al-Noor Family Clinic.', 'SHCC-KHI-44109', 'Trusted family healthcare.', '', '', '', '[]', '[]', '[]', 0, '', 'Getting Started with MediSaaS',
  5000, 5, ''
),
(
  'clinic_demo_3', 'Margalla Ortho Care', 'margalla-ortho', 'MO', 'Dr. Kamran Aziz', 'kamran@margallaortho.demo', '051-2288334', '923335566778',
  'F-10 Markaz', 'Islamabad', 'Growth', '#1D4ED8', '09:00', '20:00',
  '["Mon","Tue","Wed","Thu","Fri","Sat"]', 3000, 1500, 4500, 0,
  'Thank you for visiting Margalla Ortho Care.', 'IHRA-ISB-55210', 'Orthopedic & joint care clinic.', '', '', '', '[]', '[]', '[]', 0, '', 'Getting Started with MediSaaS',
  5000, 5, ''
);

INSERT OR IGNORE INTO services (id, clinic_id, name, description, price_pkr, duration_min, active, sort_order) VALUES
('srv_1', 'clinic_demo_1', 'General Physician OPD', 'Fever, diabetes, hypertension, thyroid, and routine adult checkups.', 2000, 15, 1, 1),
('srv_2', 'clinic_demo_1', 'Pediatrics & Child Care', 'Newborn checkups, vaccinations, growth monitoring, and seasonal illness.', 2500, 20, 1, 2),
('srv_3', 'clinic_demo_1', 'Cardiology & 12-Lead ECG', 'Heart evaluation, blood pressure management, and in-clinic ECG.', 3500, 25, 1, 3),
('srv_4', 'clinic_demo_1', 'Dermatology & Skin Care', 'Acne, eczema, hair loss, allergy testing, and minor skin procedures.', 3000, 20, 1, 4),
('srv_5', 'clinic_demo_1', 'Lab Sample Collection', 'HbA1c, CBC, lipid profile, thyroid panel, and fasting glucose.', 1200, 10, 1, 5),
('srv_6', 'clinic_demo_1', 'Emergency & IV Stabilization', 'Priority walk-in triage, nebulization, dressing, and IV drip.', 3500, 30, 1, 6),
('srv_7', 'clinic_demo_1', 'Executive Cardiac Echo & Full Checkup', 'Complete echocardiography, lipid panel, HbA1c, and specialist cardiac consultation.', 6500, 45, 1, 7);

INSERT OR IGNORE INTO doctors (id, clinic_id, name, specialty, qualification, bio, fee, room, phone, email, days, start_time, end_time, avatar_url, available, show_on_website, max_tokens_per_day) VALUES
('doc_1', 'clinic_demo_1', 'Dr. Tariq Khan', 'General Physician', 'MBBS, FCPS (Medicine)', '14+ years managing diabetes, hypertension, thyroid disorders, and preventive adult medicine.', 2000, 'Room 101', '0300-4411220', 'doctor@medisaas.demo', '["Mon","Tue","Wed","Thu","Fri","Sat"]', '09:00', '14:00', '/src/assets/images/doctor_tariq_portrait_1798117795678.jpg', 1, 1, 30),
('doc_2', 'clinic_demo_1', 'Dr. Hira Khan', 'Pediatrician', 'MBBS, FCPS (Pediatrics)', 'Dedicated child specialist focused on pediatric asthma, immunization, and family nutrition.', 2500, 'Room 102', '0321-8899114', 'hira.khan@medisaas.demo', '["Mon","Tue","Wed","Thu","Fri"]', '10:00', '16:00', '/src/assets/images/doctor_ayesha_portrait_1798117796094.jpg', 1, 1, 25),
('doc_3', 'clinic_demo_1', 'Dr. Usman Farooq', 'Cardiologist', 'MBBS, MD (Cardiology)', 'Senior consultant cardiologist experienced in ECG interpretation and heart risk control.', 3500, 'Room 201', '0333-5544229', 'usman.farooq@medisaas.demo', '["Mon","Wed","Fri","Sat"]', '15:00', '20:00', '/src/assets/images/doctor_usman_portrait_1798117796397.jpg', 1, 1, 20),
('doc_4', 'clinic_demo_1', 'Dr. Sana Qureshi', 'Dermatologist', 'MBBS, FCPS (Dermatology)', 'Board-certified dermatologist treating acne, eczema, pigmentation, and hair restoration.', 3000, 'Room 202', '0345-6677881', 'sana.qureshi@medisaas.demo', '["Tue","Thu","Sat"]', '11:00', '17:00', '/src/assets/images/doctor_hina_portrait_1798117795066.jpg', 1, 1, 22);

-- PBKDF2-SHA256 (100,000 iterations) salted hashes
INSERT OR IGNORE INTO users (id, clinic_id, name, username, email, password_hash, role, doctor_id, must_change_password, guidance_seen, active) VALUES
('usr_platform', 'platform', 'Platform Admin', 'platform.admin', 'platform@medisaas.demo', 'pbkdf2$100000$423d26691c9a3345bf48649022823daa$2047fe8a9aeaf56bc1eeb7c646e52f0558eca78671f5c39bbeba68ddbe623b35', 'platform_admin', NULL, 0, 1, 1),
('usr_super', 'clinic_demo_1', 'Imran Qadir (Owner)', 'imran.owner', 'super@medisaas.demo', 'pbkdf2$100000$e5bed047be763bb5735bda2b166d9f16$98ff926bdb6611792a0c4ab20b8b66838d26c3f2b90b431c9df81e75e52dbe75', 'super_admin', NULL, 0, 1, 1),
('usr_first', 'clinic_demo_1', 'New Clinic Owner (Demo)', 'shifa.temp', 'first@medisaas.demo', 'pbkdf2$100000$202626224da76176af371275980b39f7$58bd3b3f740707b9b54bebb43f05414e10e1e21075287820c602fdcf37c621e9', 'super_admin', NULL, 1, 0, 1),
('usr_admin', 'clinic_demo_1', 'Imran Qadir', 'admin.shifa', 'admin@medisaas.demo', 'pbkdf2$100000$42218f0edcf52d50233a23f9dbe18b76$63fb07fe7229e492b52d92a8bf775c9ea11af8224a9008d7d88622aa6cfb9093', 'admin', NULL, 0, 1, 1),
('usr_doctor', 'clinic_demo_1', 'Dr. Tariq Khan', 'dr.tariq', 'doctor@medisaas.demo', 'pbkdf2$100000$551b79546a8ed04ac8e63317b5a80982$38e1b32e1e20e09f6650fe2cf73739ef3235213c49d7dff39b9945fbef23a189', 'doctor', 'doc_1', 0, 1, 1),
('usr_reception', 'clinic_demo_1', 'Amna Rasheed', 'amna.desk', 'reception@medisaas.demo', 'pbkdf2$100000$2fd43dc32d235d9bfddac9ef677ae266$0a129d03860fa3885a8fd5be8d261449da7dbfcb2648898887a1ba755dea5c39', 'receptionist', NULL, 0, 0, 1);

INSERT INTO plans (
  id, name, monthly_pkr, yearly_pkr, tagline, doctor_limit, staff_limit, features_json, popular, active, sort_order, updated_at
) VALUES
(
  'Starter', 'Starter', 2999, NULL,
  'Essential clinic desk software for solo practitioners.',
  '1 Doctor', 'Up to 3 Staff',
  '["1 Doctor profile & schedule","Patient records & visit history","Token queue & appointments","PKR billing & printable receipts","WhatsApp-ready clinic support"]',
  0, 1, 1, datetime('now')
),
(
  'Growth', 'Growth', 6999, NULL,
  'Full clinic software with lab files, reports, and staff roles.',
  'Up to 5 Doctors', 'Up to 15 Staff',
  '["Up to 5 Doctors with live queues","Everything in Starter","Digital prescriptions & vitals","Patient lab & scan file uploads","Monthly revenue & doctor reports","Staff roles & admin permissions"]',
  1, 1, 2, datetime('now')
),
(
  'Pro', 'Pro', 15000, NULL,
  'Complete software + External website connect (slug + API key).',
  'Unlimited Doctors', 'Unlimited Staff',
  '["Everything in Growth (unlimited doctors & staff)","External website connect (slug + API key)","Remote booking & live token status API","5% advance payment verification workflow","Allowed-domain CORS & priority support","Multi-branch ready architecture"]',
  0, 1, 3, datetime('now')
)
ON CONFLICT(id) DO UPDATE SET
  monthly_pkr = excluded.monthly_pkr,
  yearly_pkr = NULL,
  tagline = excluded.tagline,
  doctor_limit = excluded.doctor_limit,
  staff_limit = excluded.staff_limit,
  features_json = excluded.features_json,
  popular = excluded.popular,
  active = 1,
  sort_order = excluded.sort_order,
  updated_at = datetime('now');

INSERT OR IGNORE INTO subscription_requests (
  id, reference_no, clinic_name, owner_name, email, phone, city, plan, billing_cycle,
  amount_pkr, payment_method, transaction_id, notes, status, reviewed_by, reviewed_at, created_clinic_id, created_at
) VALUES
(
  'req_demo_1', 'REQ-2026-1001', 'Rehman Heart & Medical Clinic', 'Dr. Salman Rehman',
  'salman@rehmanclinic.pk', '0300-7744112', 'Rawalpindi', 'Pro', 'monthly',
  15000, 'Bank Transfer', 'HBL-88492014', 'Monthly Pro plan with External website connect.', 'Pending', NULL, NULL, NULL, datetime('now')
),
(
  'req_demo_2', 'REQ-2026-1002', 'City Care Poly Clinic', 'Faisal Mahmood',
  'faisal@citycare.pk', '0321-5519820', 'Faisalabad', 'Growth', 'monthly',
  6999, 'JazzCash', 'JC-29104488', 'JazzCash transfer completed from 0301-5519820.', 'Pending', NULL, NULL, NULL, datetime('now', '-1 days')
),
(
  'req_demo_3', 'REQ-2026-1000', 'Al-Noor Family Clinic', 'Dr. Adeel Siddiqui',
  'adeel@alnoor.demo', '021-34561122', 'Karachi', 'Starter', 'monthly',
  2999, 'EasyPaisa', 'EP-66120983', 'Approved & provisioned Starter portal.', 'Approved', 'Platform Admin', datetime('now', '-24 days'), 'clinic_demo_2', datetime('now', '-25 days')
),
(
  'req_demo_4', 'REQ-2026-0999', 'Indus Valley Health', 'Tariq Mahmood',
  'tariq@indusvalley.pk', '0333-4499110', 'Multan', 'Growth', 'monthly',
  6999, 'Bank Transfer', 'MEZ-00019283', 'Payment slip amount did not match Growth plan.', 'Rejected', 'Platform Admin', datetime('now', '-12 days'), NULL, datetime('now', '-13 days')
);

INSERT OR IGNORE INTO staff (id, clinic_id, name, email, phone, role, shift, joined_date, active, doctor_id) VALUES
('stf_0', 'clinic_demo_1', 'Imran Qadir (Owner)', 'super@medisaas.demo', '0300-1122334', 'super_admin', '09:00 AM – 06:00 PM', '2024-01-01', 1, NULL),
('stf_1', 'clinic_demo_1', 'Imran Qadir', 'admin@medisaas.demo', '0300-1122334', 'admin', '09:00 AM – 06:00 PM', '2024-01-15', 1, NULL),
('stf_2', 'clinic_demo_1', 'Dr. Tariq Khan', 'doctor@medisaas.demo', '0300-4411220', 'doctor', '09:00 AM – 02:00 PM', '2024-02-01', 1, 'doc_1'),
('stf_3', 'clinic_demo_1', 'Dr. Hira Khan', 'hira.khan@medisaas.demo', '0321-8899114', 'doctor', '10:00 AM – 04:00 PM', '2024-03-10', 1, 'doc_2'),
('stf_4', 'clinic_demo_1', 'Dr. Usman Farooq', 'usman.farooq@medisaas.demo', '0333-5544229', 'doctor', '03:00 PM – 08:00 PM', '2024-05-05', 1, 'doc_3'),
('stf_5', 'clinic_demo_1', 'Dr. Sana Qureshi', 'sana.qureshi@medisaas.demo', '0345-6677881', 'doctor', '11:00 AM – 05:00 PM', '2024-08-20', 1, 'doc_4'),
('stf_6', 'clinic_demo_1', 'Amna Rasheed', 'reception@medisaas.demo', '0322-9900441', 'receptionist', '08:30 AM – 04:30 PM', '2024-02-12', 1, NULL),
('stf_7', 'clinic_demo_1', 'Rabia Bano', 'rabia.nurse@medisaas.demo', '0301-7766554', 'nurse', '09:00 AM – 05:00 PM', '2024-04-01', 1, NULL);

INSERT OR IGNORE INTO patients (id, clinic_id, mrn, name, age, gender, phone, cnic, blood_group, city, allergies, chronic_conditions, created_at, last_visit) VALUES
('pat_1', 'clinic_demo_1', 'MR-2401', 'Muhammad Bilal Ahmed', 42, 'Male', '0301-4529811', '35202-4812930-1', 'B+', 'Lahore', 'Penicillin', 'Type 2 Diabetes, Hypertension', date('now', '-30 days'), date('now')),
('pat_2', 'clinic_demo_1', 'MR-2402', 'Ayesha Siddiqui', 29, 'Female', '0322-7741023', '35201-9921044-8', 'O+', 'Lahore', 'None', 'Migraine', date('now', '-22 days'), date('now')),
('pat_3', 'clinic_demo_1', 'MR-2403', 'Hamza Raza', 6, 'Male', '0334-1190822', '', 'A+', 'Islamabad', 'Dust', 'Mild Asthma', date('now', '-18 days'), date('now')),
('pat_4', 'clinic_demo_1', 'MR-2404', 'Fatima Noor', 54, 'Female', '0300-8832190', '42101-6653219-4', 'AB+', 'Karachi', 'Sulfa drugs', 'Ischemic Heart Disease', date('now', '-40 days'), date('now')),
('pat_5', 'clinic_demo_1', 'MR-2405', 'Kamran Malik', 37, 'Male', '0345-9081234', '33100-7483920-5', 'A-', 'Faisalabad', 'Aspirin', 'Gastritis', date('now', '-14 days'), date('now')),
('pat_6', 'clinic_demo_1', 'MR-2406', 'Sadia Mehmood', 34, 'Female', '0302-6612398', '35202-3318290-6', 'B+', 'Lahore', 'None', 'Hypothyroidism', date('now', '-12 days'), date('now'));

INSERT OR IGNORE INTO appointments (
  id, clinic_id, patient_id, patient_name, doctor_id, doctor_name, date, time, reason, token_number, status, source,
  services_json, bill_total, advance_required, advance_amount, payment_status, advance_payment_method, transaction_id,
  advance_screenshot_key, advance_screenshot_name, advance_screenshot_type, advance_verified_by, advance_verified_at, advance_reject_reason, created_at
) VALUES
('apt_1', 'clinic_demo_1', 'pat_1', 'Muhammad Bilal Ahmed', 'doc_1', 'Dr. Tariq Khan', date('now'), '09:15', 'Diabetes & BP follow-up', 1, 'Completed', 'desk', '[]', 2000, 0, 0, 'none', '', '', '', '', '', NULL, NULL, '', date('now')),
('apt_2', 'clinic_demo_1', 'pat_5', 'Kamran Malik', 'doc_1', 'Dr. Tariq Khan', date('now'), '09:45', 'Persistent acidity & nausea', 2, 'In Consultation', 'desk', '[]', 2000, 0, 0, 'none', '', '', '', '', '', NULL, NULL, '', date('now')),
('apt_3', 'clinic_demo_1', 'pat_6', 'Sadia Mehmood', 'doc_1', 'Dr. Tariq Khan', date('now'), '10:15', 'Thyroid lab review', 3, 'Waiting', 'website_ai', '[]', 2000, 0, 0, 'none', '', '', '', '', '', NULL, NULL, '', date('now')),
('apt_4', 'clinic_demo_1', 'pat_3', 'Hamza Raza', 'doc_2', 'Dr. Hira Khan', date('now'), '10:30', 'Wheezing & cough', 1, 'Waiting', 'website_ai', '[]', 2500, 0, 0, 'none', '', '', '', '', '', NULL, NULL, '', date('now')),
('apt_5', 'clinic_demo_1', 'pat_4', 'Fatima Noor', 'doc_3', 'Dr. Usman Farooq', date('now'), '15:15', 'ECG review', 1, 'Waiting', 'desk', '[]', 3500, 0, 0, 'none', '', '', '', '', '', NULL, NULL, '', date('now')),
('apt_adv_pending', 'clinic_demo_1', 'pat_2', 'Ayesha Siddiqui', 'doc_3', 'Dr. Usman Farooq', date('now'), '16:00', 'Executive Cardiac Echo & Full Checkup', 2, 'Waiting', 'website_ai', '[{"id":"srv_7","name":"Executive Cardiac Echo & Full Checkup","pricePkr":6500}]', 10000, 1, 500, 'advance_pending_verification', 'Bank Transfer', 'HBL-77441122', 'demo:apt_adv_pending', 'hbl-advance-500.svg', 'image/svg+xml', NULL, NULL, '', date('now')),
('apt_adv_verified', 'clinic_demo_1', 'pat_1', 'Muhammad Bilal Ahmed', 'doc_1', 'Dr. Tariq Khan', date('now'), '11:00', 'Executive Cardiac Echo & Full Checkup', 4, 'Waiting', 'website', '[{"id":"srv_7","name":"Executive Cardiac Echo & Full Checkup","pricePkr":6500}]', 8500, 1, 425, 'advance_verified', 'JazzCash', 'JC-55889911', 'demo:apt_adv_verified', 'jazzcash-advance-425.svg', 'image/svg+xml', 'Amna Rasheed', date('now'), '', date('now'));

UPDATE appointments SET billing_status = 'partial', paid_total = 425 WHERE id = 'apt_adv_verified';

INSERT OR IGNORE INTO prescriptions (id, clinic_id, patient_id, doctor_id, doctor_name, date, diagnosis, notes, items_json) VALUES
('rx_1', 'clinic_demo_1', 'pat_1', 'doc_1', 'Dr. Tariq Khan', date('now'), 'Type 2 Diabetes Mellitus', 'Repeat HbA1c in 3 months.', '[{"medicine":"Tab. Glucophage 500mg","dosage":"1-0-1","duration":"30 days","instructions":"After meals"}]'),
('rx_2', 'clinic_demo_1', 'pat_3', 'doc_2', 'Dr. Hira Khan', date('now'), 'Mild Pediatric Asthma', 'Avoid cold drinks and dust.', '[{"medicine":"Ventolin Inhaler 100mcg","dosage":"2 puffs SOS","duration":"As needed","instructions":"Use with spacer"}]');

INSERT OR IGNORE INTO bills (id, clinic_id, receipt_no, patient_id, patient_name, doctor_id, doctor_name, date, discount, tax_percent, tax_amount, total_amount, paid_amount, appointment_id, advance_paid, status, payment_method, notes) VALUES
('bill_1', 'clinic_demo_1', 'MS-2026-1041', 'pat_1', 'Muhammad Bilal Ahmed', 'doc_1', 'Dr. Tariq Khan', date('now'), 200, 0, 0, 4600, 4600, NULL, 0, 'Paid', 'Cash', ''),
('bill_2', 'clinic_demo_1', 'MS-2026-1042', 'pat_5', 'Kamran Malik', 'doc_1', 'Dr. Tariq Khan', date('now'), 0, 0, 0, 3200, 1500, NULL, 0, 'Partial', 'JazzCash', ''),
('bill_3', 'clinic_demo_1', 'MS-2026-1043', 'pat_4', 'Fatima Noor', 'doc_3', 'Dr. Usman Farooq', date('now'), 0, 0, 0, 6700, 0, NULL, 0, 'Pending', 'Cash', ''),
('bill_adv_1', 'clinic_demo_1', 'MS-2026-1044', 'pat_1', 'Muhammad Bilal Ahmed', 'doc_1', 'Dr. Tariq Khan', date('now'), 0, 0, 0, 8500, 425, 'apt_adv_verified', 425, 'Partial', 'JazzCash', '5% online booking advance verified (Txn JC-55889911)');

INSERT OR IGNORE INTO bill_items (id, clinic_id, bill_id, category, description, qty, unit_price) VALUES
('bi_1', 'clinic_demo_1', 'bill_1', 'Consultation', 'Follow-up Consultation', 1, 2000),
('bi_2', 'clinic_demo_1', 'bill_1', 'Lab', 'HbA1c & Fasting Glucose', 1, 2800),
('bi_3', 'clinic_demo_1', 'bill_2', 'Consultation', 'General Consultation', 1, 2000),
('bi_4', 'clinic_demo_1', 'bill_2', 'Procedure', 'IV Drip & Antiemetic', 1, 1200),
('bi_5', 'clinic_demo_1', 'bill_3', 'Consultation', 'Cardiology Consultation', 1, 3500),
('bi_6', 'clinic_demo_1', 'bill_3', 'Lab', '12-Lead ECG & Lipid Profile', 1, 3200),
('bi_adv_1', 'clinic_demo_1', 'bill_adv_1', 'Consultation', 'Dr. Tariq Khan Consultation', 1, 2000),
('bi_adv_2', 'clinic_demo_1', 'bill_adv_1', 'Procedure', 'Executive Cardiac Echo & Full Checkup', 1, 6500);

INSERT OR IGNORE INTO files (id, clinic_id, patient_id, category, title, file_name, content_type, size, r2_key, uploaded_by, created_at) VALUES
('file_demo_1', 'clinic_demo_1', 'pat_1', 'Lab Report', 'HbA1c & Fasting Glucose Report (Demo)', 'hba1c-report-demo.pdf', 'application/pdf', 248320, 'kv:clinics/clinic_demo_1/patients/pat_1/demo-hba1c-report.pdf', 'Dr. Tariq Khan', date('now')),
('file_demo_2', 'clinic_demo_1', 'pat_1', 'Prescription', 'Signed OPD Prescription (Demo)', 'prescription-demo.png', 'image/png', 184320, 'kv:clinics/clinic_demo_1/patients/pat_1/demo-prescription.png', 'Dr. Tariq Khan', date('now', '-6 days')),
('file_demo_3', 'clinic_demo_1', 'pat_1', 'X-Ray-Scan', 'Chest X-Ray PA View (Demo)', 'chest-xray-demo.jpg', 'image/jpeg', 612400, 'kv:clinics/clinic_demo_1/patients/pat_1/demo-chest-xray.jpg', 'Rabia Bano', date('now', '-18 days'));

INSERT OR IGNORE INTO inbox_messages (
  id, clinic_id, sender_user_id, sender_name, sender_role, doctor_id, doctor_name, message_type,
  patient_id, patient_name, patient_mrn, subject, message, priority, status, diagnosis, treatment_plan,
  visits_json, booked_appointment_ids_json, read_by_admin, read_by_doctor, created_at, updated_at
) VALUES (
  'rpt_demo_1', 'clinic_demo_1', 'usr_doctor', 'Dr. Tariq Khan', 'doctor', 'doc_1', 'Dr. Tariq Khan',
  'Treatment Schedule Report', 'pat_1', 'Muhammad Bilal Ahmed', 'MR-2401',
  '12-Week Diabetes & BP Monitoring Schedule (Demo)',
  'Please schedule these 5 structured follow-up visits for Muhammad Bilal Ahmed and collect HbA1c prior to Visit 3.',
  'High', 'New',
  'Type 2 Diabetes Mellitus & Stage 1 Hypertension (Demo)',
  '12-week titration of Metformin 500mg BD with fortnightly BP/glucose review and 6-week HbA1c repeat.',
  json_array(
    json_object('id','v1','date',date('now','+7 days'),'time','09:30','reason','Week 1 Fasting Sugar & BP Check','feeEstimate',2000,'notes','Bring home glucometer log','skipped',json('false')),
    json_object('id','v2','date',date('now','+14 days'),'time','10:00','reason','Week 2 Medication Tolerance Review','feeEstimate',2000,'notes','Review renal & BP chart','skipped',json('false')),
    json_object('id','v3','date',date('now','+28 days'),'time','10:30','reason','Month 1 Lipid & HbA1c Lab Review','feeEstimate',3200,'notes','Fasting blood sample at 08:30','skipped',json('false')),
    json_object('id','v4','date',date('now','+42 days'),'time','09:45','reason','Week 6 Dose Adjustment Visit','feeEstimate',2000,'notes','Check foot sensation & eye screen','skipped',json('false')),
    json_object('id','v5','date',date('now','+60 days'),'time','11:00','reason','Week 8 Quarterly Progress Assessment','feeEstimate',2000,'notes','Full summary update','skipped',json('false'))
  ),
  '[]', 0, 1, datetime('now'), datetime('now')
);

INSERT OR IGNORE INTO notifications (
  id, clinic_id, title, message, type, priority, link, audience_type, target_user_id, target_role, created_by_user_id, created_by_name, created_at
) VALUES
(
  'notif_demo_1', 'clinic_demo_1',
  'New Treatment Schedule Report (Demo)',
  'Dr. Tariq Khan submitted a 5-visit follow-up plan for Muhammad Bilal Ahmed (MR-2401).',
  'doctor_report', 'High', '/inbox', 'admins', NULL, NULL, 'usr_doctor', 'Dr. Tariq Khan', datetime('now')
),
(
  'notif_demo_2', 'clinic_demo_1',
  'Advance Payment Pending Verification (Demo)',
  'Ayesha Siddiqui uploaded Rs 500 Bank Transfer proof (HBL-77441122) for Token #2.',
  'advance_pending', 'Normal', '/appointments', 'all_staff', NULL, NULL, 'system', 'MediSaaS Booking', datetime('now', '-15 minutes')
);
