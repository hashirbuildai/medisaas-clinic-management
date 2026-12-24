import {
  DEMO_PUBLIC_API_KEY_HASH,
  DEMO_PUBLIC_API_KEY_PREFIX,
  errorJson,
  json,
  todayISO,
} from './_lib';
import { D1Database, PagesFunction } from './_types';

const SCHEMA_TABLES: string[] = [
  `CREATE TABLE IF NOT EXISTS clinics (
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
  )`,
  `CREATE TABLE IF NOT EXISTS users (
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
  )`,
  `CREATE TABLE IF NOT EXISTS settings (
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
  )`,
  `CREATE TABLE IF NOT EXISTS services (
    id TEXT PRIMARY KEY,
    clinic_id TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price_pkr INTEGER NOT NULL DEFAULT 0,
    duration_min INTEGER NOT NULL DEFAULT 20,
    active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS subscription_requests (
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
  )`,
  `CREATE TABLE IF NOT EXISTS plans (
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
  )`,
  `CREATE TABLE IF NOT EXISTS doctors (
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
  )`,
  `CREATE TABLE IF NOT EXISTS patients (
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
  )`,
  `CREATE TABLE IF NOT EXISTS appointments (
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
  )`,
  `CREATE TABLE IF NOT EXISTS prescriptions (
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
  )`,
  `CREATE TABLE IF NOT EXISTS vitals (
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
  )`,
  `CREATE TABLE IF NOT EXISTS bills (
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
  )`,
  `CREATE TABLE IF NOT EXISTS bill_items (
    id TEXT PRIMARY KEY,
    clinic_id TEXT NOT NULL,
    bill_id TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('Consultation', 'Lab', 'Medicine', 'Procedure')),
    description TEXT NOT NULL,
    qty INTEGER NOT NULL DEFAULT 1,
    unit_price REAL NOT NULL,
    FOREIGN KEY (clinic_id) REFERENCES clinics(id) ON DELETE CASCADE,
    FOREIGN KEY (bill_id) REFERENCES bills(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS staff (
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
  )`,
  `CREATE TABLE IF NOT EXISTS files (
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
  )`,
  `CREATE TABLE IF NOT EXISTS inbox_messages (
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
  )`,
  `CREATE TABLE IF NOT EXISTS notifications (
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
  )`,
  `CREATE TABLE IF NOT EXISTS notification_reads (
    notification_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    clinic_id TEXT NOT NULL,
    read_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (notification_id, user_id),
    FOREIGN KEY (notification_id) REFERENCES notifications(id) ON DELETE CASCADE
  )`,
];

const SCHEMA_INDEXES: string[] = [
  'CREATE INDEX IF NOT EXISTS idx_clinics_status ON clinics(status)',
  'CREATE UNIQUE INDEX IF NOT EXISTS idx_clinics_slug ON clinics(slug)',
  'CREATE INDEX IF NOT EXISTS idx_services_clinic ON services(clinic_id)',
  'CREATE INDEX IF NOT EXISTS idx_users_clinic ON users(clinic_id)',
  'CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)',
  'CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)',
  'CREATE INDEX IF NOT EXISTS idx_sub_requests_status ON subscription_requests(status)',
  'CREATE INDEX IF NOT EXISTS idx_patients_clinic ON patients(clinic_id)',
  'CREATE INDEX IF NOT EXISTS idx_patients_phone ON patients(clinic_id, phone)',
  'CREATE INDEX IF NOT EXISTS idx_doctors_clinic ON doctors(clinic_id)',
  'CREATE INDEX IF NOT EXISTS idx_appointments_clinic_date ON appointments(clinic_id, date)',
  'CREATE INDEX IF NOT EXISTS idx_appointments_doctor_date ON appointments(clinic_id, doctor_id, date)',
  'CREATE INDEX IF NOT EXISTS idx_prescriptions_patient ON prescriptions(clinic_id, patient_id)',
  'CREATE INDEX IF NOT EXISTS idx_vitals_patient ON vitals(clinic_id, patient_id)',
  'CREATE INDEX IF NOT EXISTS idx_bills_clinic_date ON bills(clinic_id, date)',
  'CREATE INDEX IF NOT EXISTS idx_bills_appointment ON bills(clinic_id, appointment_id)',
  'CREATE INDEX IF NOT EXISTS idx_bill_items_bill ON bill_items(clinic_id, bill_id)',
  'CREATE INDEX IF NOT EXISTS idx_staff_clinic ON staff(clinic_id)',
  'CREATE INDEX IF NOT EXISTS idx_files_patient ON files(clinic_id, patient_id)',
  'CREATE INDEX IF NOT EXISTS idx_inbox_clinic_status ON inbox_messages(clinic_id, status, created_at)',
  'CREATE INDEX IF NOT EXISTS idx_inbox_clinic_doctor ON inbox_messages(clinic_id, doctor_id)',
  'CREATE INDEX IF NOT EXISTS idx_inbox_clinic_patient ON inbox_messages(clinic_id, patient_id)',
  'CREATE INDEX IF NOT EXISTS idx_notifications_clinic_created ON notifications(clinic_id, created_at)',
  'CREATE INDEX IF NOT EXISTS idx_notification_reads_user ON notification_reads(user_id, clinic_id)',
];

const COLUMN_MIGRATIONS: Array<{ table: string; column: string; ddl: string }> = [
  { table: 'clinics', column: 'slug', ddl: 'TEXT' },
  { table: 'clinics', column: 'custom_domain', ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: 'clinics', column: 'website_enabled', ddl: 'INTEGER NOT NULL DEFAULT 0' },
  { table: 'clinics', column: 'api_key_hash', ddl: 'TEXT' },
  { table: 'clinics', column: 'api_key_prefix', ddl: 'TEXT' },
  { table: 'clinics', column: 'api_key_created_at', ddl: 'TEXT' },
  { table: 'clinics', column: 'allowed_origins', ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: 'clinics', column: 'doctor_can_edit_fee', ddl: 'INTEGER NOT NULL DEFAULT 1' },
  { table: 'settings', column: 'slug', ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: 'settings', column: 'whatsapp_number', ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: 'settings', column: 'tagline', ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: 'settings', column: 'about', ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: 'settings', column: 'maps_url', ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: 'settings', column: 'cover_image_url', ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: 'settings', column: 'gallery_json', ddl: "TEXT NOT NULL DEFAULT '[]'" },
  { table: 'settings', column: 'faqs_json', ddl: "TEXT NOT NULL DEFAULT '[]'" },
  { table: 'settings', column: 'reviews_json', ddl: "TEXT NOT NULL DEFAULT '[]'" },
  { table: 'settings', column: 'website_enabled', ddl: 'INTEGER NOT NULL DEFAULT 0' },
  { table: 'settings', column: 'custom_domain', ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: 'settings', column: 'doctor_can_edit_fee', ddl: 'INTEGER NOT NULL DEFAULT 1' },
  { table: 'settings', column: 'advance_threshold', ddl: 'INTEGER NOT NULL DEFAULT 5000' },
  { table: 'settings', column: 'advance_percent', ddl: 'REAL NOT NULL DEFAULT 5' },
  { table: 'settings', column: 'advance_payment_details', ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: 'doctors', column: 'bio', ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: 'doctors', column: 'show_on_website', ddl: 'INTEGER NOT NULL DEFAULT 1' },
  { table: 'appointments', column: 'source', ddl: "TEXT NOT NULL DEFAULT 'desk'" },
  { table: 'appointments', column: 'services_json', ddl: "TEXT NOT NULL DEFAULT '[]'" },
  { table: 'appointments', column: 'bill_total', ddl: 'REAL NOT NULL DEFAULT 0' },
  { table: 'appointments', column: 'advance_required', ddl: 'INTEGER NOT NULL DEFAULT 0' },
  { table: 'appointments', column: 'advance_amount', ddl: 'REAL NOT NULL DEFAULT 0' },
  { table: 'appointments', column: 'payment_status', ddl: "TEXT NOT NULL DEFAULT 'none'" },
  { table: 'appointments', column: 'advance_payment_method', ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: 'appointments', column: 'transaction_id', ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: 'appointments', column: 'advance_screenshot_key', ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: 'appointments', column: 'advance_screenshot_name', ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: 'appointments', column: 'advance_screenshot_type', ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: 'appointments', column: 'advance_verified_by', ddl: 'TEXT' },
  { table: 'appointments', column: 'advance_verified_at', ddl: 'TEXT' },
  { table: 'appointments', column: 'advance_reject_reason', ddl: "TEXT NOT NULL DEFAULT ''" },
  { table: 'appointments', column: 'billing_status', ddl: "TEXT NOT NULL DEFAULT 'unpaid'" },
  { table: 'appointments', column: 'paid_total', ddl: 'REAL NOT NULL DEFAULT 0' },
  { table: 'appointments', column: 'report_id', ddl: 'TEXT' },
  { table: 'appointments', column: 'updated_at', ddl: 'TEXT' },
  { table: 'bills', column: 'appointment_id', ddl: 'TEXT' },
  { table: 'bills', column: 'advance_paid', ddl: 'REAL NOT NULL DEFAULT 0' },
  { table: 'subscription_requests', column: 'request_type', ddl: "TEXT NOT NULL DEFAULT 'new'" },
  { table: 'subscription_requests', column: 'clinic_id', ddl: 'TEXT' },
  { table: 'subscription_requests', column: 'from_plan', ddl: 'TEXT' },
  { table: 'subscription_requests', column: 'to_plan', ddl: 'TEXT' },
  { table: 'subscription_requests', column: 'reject_reason', ddl: "TEXT NOT NULL DEFAULT ''" },
];

const SHIFA_GALLERY_JSON = JSON.stringify([
  { id: 'gal_1', url: '/src/assets/images/clinic_auth_interior_1798117795408.jpg', caption: 'Main reception & waiting lounge — Gulberg III' },
  { id: 'gal_2', url: '/src/assets/images/doctor_tariq_portrait_1798117795678.jpg', caption: 'Internal Medicine consultation desk' },
  { id: 'gal_3', url: '/src/assets/images/doctor_ayesha_portrait_1798117796094.jpg', caption: 'Dedicated Pediatrics wing' },
  { id: 'gal_4', url: '/src/assets/images/doctor_usman_portrait_1798117796397.jpg', caption: 'Cardiology & ECG assessment unit' },
]);

const SHIFA_FAQS_JSON = JSON.stringify([
  { q: 'How do I book an appointment online?', a: 'Use the AI Booking Assistant button on this page to pick a doctor, date, and time slot. You will receive a live token number immediately.' },
  { q: 'How can I check my live token status?', a: 'Open Check Token Status, enter your phone number and token number, and view whether you are Waiting, In Consultation, or Completed—plus how many patients are ahead.' },
  { q: 'Do you accept walk-in patients?', a: 'Yes, walk-in patients are welcome during clinic hours (09:00–21:00, Mon–Sat). Online booking reserves your spot ahead of time.' },
  { q: 'What payment methods are accepted?', a: 'We accept Cash, JazzCash, EasyPaisa, and debit/credit cards at the reception counter.' },
]);

const SHIFA_REVIEWS_JSON = JSON.stringify([
  { author: 'Usman H.', rating: 5, text: 'Booked my father’s cardiology token online in under a minute. Zero waiting confusion at the desk.', isDemo: true },
  { author: 'Sana R.', rating: 5, text: 'Dr. Hira is wonderful with children. Checking how many patients were ahead from home saved us 40 minutes.', isDemo: true },
  { author: 'Bilal K.', rating: 5, text: 'Clean clinic, polite reception staff, and very clear printed prescriptions and PKR receipts.', isDemo: true },
]);

async function ensureColumns(db: D1Database): Promise<void> {
  const tableCols = new Map<string, Set<string>>();
  for (const m of COLUMN_MIGRATIONS) {
    if (!tableCols.has(m.table)) {
      const info = await db.prepare(`PRAGMA table_info(${m.table})`).all<{ name: string }>();
      tableCols.set(
        m.table,
        new Set((info.results || []).map((c) => c.name))
      );
    }
    const cols = tableCols.get(m.table)!;
    if (!cols.has(m.column)) {
      await db.prepare(`ALTER TABLE ${m.table} ADD COLUMN ${m.column} ${m.ddl}`).run();
      cols.add(m.column);
    }
  }
}

const PLAN_UPSERTS: string[] = [
  `INSERT INTO plans (
    id, name, monthly_pkr, yearly_pkr, tagline, doctor_limit, staff_limit, features_json, popular, active, sort_order, updated_at
  ) VALUES (
    'Starter', 'Starter', 2999, NULL,
    'Essential clinic desk software for solo practitioners.',
    '1 Doctor', 'Up to 3 Staff',
    '["1 Doctor profile & schedule","Patient records & visit history","Token queue & appointments","PKR billing & printable receipts","WhatsApp-ready clinic support"]',
    0, 1, 1, datetime('now')
  )
  ON CONFLICT(id) DO UPDATE SET
    monthly_pkr = 2999,
    yearly_pkr = NULL,
    tagline = excluded.tagline,
    doctor_limit = excluded.doctor_limit,
    staff_limit = excluded.staff_limit,
    features_json = excluded.features_json,
    popular = excluded.popular,
    active = 1,
    sort_order = 1,
    updated_at = datetime('now')`,

  `INSERT INTO plans (
    id, name, monthly_pkr, yearly_pkr, tagline, doctor_limit, staff_limit, features_json, popular, active, sort_order, updated_at
  ) VALUES (
    'Growth', 'Growth', 6999, NULL,
    'Full clinic software with lab files, reports, and staff roles.',
    'Up to 5 Doctors', 'Up to 15 Staff',
    '["Up to 5 Doctors with live queues","Everything in Starter","Digital prescriptions & vitals","Patient lab & scan file uploads","Monthly revenue & doctor reports","Staff roles & admin permissions"]',
    1, 1, 2, datetime('now')
  )
  ON CONFLICT(id) DO UPDATE SET
    monthly_pkr = 6999,
    yearly_pkr = NULL,
    tagline = excluded.tagline,
    doctor_limit = excluded.doctor_limit,
    staff_limit = excluded.staff_limit,
    features_json = excluded.features_json,
    popular = excluded.popular,
    active = 1,
    sort_order = 2,
    updated_at = datetime('now')`,

  `INSERT INTO plans (
    id, name, monthly_pkr, yearly_pkr, tagline, doctor_limit, staff_limit, features_json, popular, active, sort_order, updated_at
  ) VALUES (
    'Pro', 'Pro', 15000, NULL,
    'Complete software + External website connect (slug + API key).',
    'Unlimited Doctors', 'Unlimited Staff',
    '["Everything in Growth (unlimited doctors & staff)","External website connect (slug + API key)","Remote booking & live token status API","5% advance payment verification workflow","Allowed-domain CORS & priority support","Multi-branch ready architecture"]',
    0, 1, 3, datetime('now')
  )
  ON CONFLICT(id) DO UPDATE SET
    monthly_pkr = 15000,
    yearly_pkr = NULL,
    tagline = excluded.tagline,
    doctor_limit = excluded.doctor_limit,
    staff_limit = excluded.staff_limit,
    features_json = excluded.features_json,
    popular = excluded.popular,
    active = 1,
    sort_order = 3,
    updated_at = datetime('now')`,
];

function buildSeedStatements(today: string): string[] {
  const esc = (s: string) => s.replace(/'/g, "''");
  return [
    // Guard unique slugs only if a non-demo row claimed reserved 'platform' or 'shifa-care'
    `UPDATE clinics SET slug = slug || '-' || substr(id, 1, 6) WHERE lower(COALESCE(slug, '')) = 'platform' AND id != 'platform'`,
    `UPDATE clinics SET slug = slug || '-' || substr(id, 1, 6) WHERE lower(COALESCE(slug, '')) = 'shifa-care' AND id != 'clinic_demo_1'`,

    // UPSERT platform tenant + primary demo clinic (shifa-care, Pro, active)
    `INSERT INTO clinics (
      id, name, slug, owner_name, email, phone, address, city, plan, billing_cycle, status,
      primary_color, custom_domain, website_enabled, api_key_hash, api_key_prefix, api_key_created_at, allowed_origins, expires_at
    ) VALUES
    (
      'platform', 'MediSaaS Platform HQ', 'platform', 'Platform Owner', 'platform@medisaas.demo', '0300-0000000',
      'Gulberg III', 'Lahore', 'Pro', 'monthly', 'active', '#0F766E', '', 0, NULL, NULL, NULL, '', date('now', '+10 years')
    ),
    (
      'clinic_demo_1', 'Shifa Care Medical Center', 'shifa-care', 'Imran Qadir', 'super@medisaas.demo', '042-35781920',
      '24-B Gulberg III, Main Boulevard', 'Lahore', 'Pro', 'monthly', 'active', '#0F766E', 'shifacare.pk', 1,
      '${DEMO_PUBLIC_API_KEY_HASH}', '${DEMO_PUBLIC_API_KEY_PREFIX}', '2026-01-01T00:00:00.000Z',
      'shifa-care-clinic.pages.dev,shifacare.pk', date('now', '+300 days')
    )
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      slug = excluded.slug,
      owner_name = excluded.owner_name,
      email = excluded.email,
      phone = excluded.phone,
      address = excluded.address,
      city = excluded.city,
      plan = excluded.plan,
      billing_cycle = 'monthly',
      status = 'active',
      removed_at = NULL,
      primary_color = excluded.primary_color,
      custom_domain = CASE WHEN clinics.custom_domain = '' THEN excluded.custom_domain ELSE clinics.custom_domain END,
      website_enabled = excluded.website_enabled,
      api_key_hash = COALESCE(clinics.api_key_hash, excluded.api_key_hash),
      api_key_prefix = COALESCE(clinics.api_key_prefix, excluded.api_key_prefix),
      api_key_created_at = COALESCE(clinics.api_key_created_at, excluded.api_key_created_at),
      allowed_origins = CASE WHEN clinics.allowed_origins = '' THEN excluded.allowed_origins ELSE clinics.allowed_origins END,
      expires_at = date('now', '+300 days'),
      updated_at = datetime('now')`,

    // Additional demo sample clinics (insert if missing without disturbing real/custom changes)
    `INSERT OR IGNORE INTO clinics (id, name, slug, owner_name, email, phone, address, city, plan, billing_cycle, status, primary_color, custom_domain, website_enabled, api_key_hash, api_key_prefix, api_key_created_at, allowed_origins, expires_at) VALUES
    ('clinic_demo_2', 'Al-Noor Family Clinic', 'al-noor-family', 'Dr. Adeel Siddiqui', 'adeel@alnoor.demo', '021-34561122', 'Block 10, Gulshan-e-Iqbal', 'Karachi', 'Starter', 'monthly', 'active', '#0369A1', '', 0, NULL, NULL, NULL, '', date('now', '+18 days')),
    ('clinic_demo_3', 'Margalla Ortho Care', 'margalla-ortho', 'Dr. Kamran Aziz', 'kamran@margallaortho.demo', '051-2288334', 'F-10 Markaz', 'Islamabad', 'Growth', 'monthly', 'hold', '#1D4ED8', '', 0, NULL, NULL, NULL, '', date('now', '-3 days'))`,
    `UPDATE clinics SET slug = 'al-noor-family' WHERE id = 'clinic_demo_2' AND (slug IS NULL OR slug = '')`,
    `UPDATE clinics SET slug = 'margalla-ortho' WHERE id = 'clinic_demo_3' AND (slug IS NULL OR slug = '')`,

    // UPSERT settings for platform + shifa-care
    `INSERT INTO settings (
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
      'Shifa Care Medical Center serves families across Gulberg III and central Lahore with FCPS-qualified specialists in General Medicine, Pediatrics, Cardiology, and Dermatology. Book your consultation online with live token tracking and transparent PKR fees.',
      'https://maps.google.com/?q=Gulberg+III+Main+Boulevard+Lahore',
      '/src/assets/images/clinic_auth_interior_1798117795408.jpg',
      '${esc(SHIFA_GALLERY_JSON)}',
      '${esc(SHIFA_FAQS_JSON)}',
      '${esc(SHIFA_REVIEWS_JSON)}',
      1, 'shifacare.pk', 'Shifa Care Quick Staff Orientation',
      5000, 5,
      'Bank Transfer: Meezan Bank · Acct 0214-0105992211 (Title: Shifa Care Medical Center)\nJazzCash: 0300-4411220 (Imran Qadir)\nEasyPaisa: 0345-4411220 (Imran Qadir)'
    )
    ON CONFLICT(clinic_id) DO UPDATE SET
      clinic_name = excluded.clinic_name,
      slug = excluded.slug,
      plan = excluded.plan,
      whatsapp_number = CASE WHEN settings.whatsapp_number = '' THEN excluded.whatsapp_number ELSE settings.whatsapp_number END,
      tagline = CASE WHEN settings.tagline = '' THEN excluded.tagline ELSE settings.tagline END,
      about = CASE WHEN settings.about = '' THEN excluded.about ELSE settings.about END,
      maps_url = CASE WHEN settings.maps_url = '' THEN excluded.maps_url ELSE settings.maps_url END,
      cover_image_url = CASE WHEN settings.cover_image_url = '' THEN excluded.cover_image_url ELSE settings.cover_image_url END,
      gallery_json = CASE WHEN settings.gallery_json = '[]' OR settings.gallery_json = '' THEN excluded.gallery_json ELSE settings.gallery_json END,
      faqs_json = CASE WHEN settings.faqs_json = '[]' OR settings.faqs_json = '' THEN excluded.faqs_json ELSE settings.faqs_json END,
      reviews_json = CASE WHEN settings.reviews_json = '[]' OR settings.reviews_json = '' THEN excluded.reviews_json ELSE settings.reviews_json END,
      advance_threshold = CASE WHEN settings.advance_threshold IS NULL OR settings.advance_threshold <= 0 THEN 5000 ELSE settings.advance_threshold END,
      advance_percent = CASE WHEN settings.advance_percent IS NULL OR settings.advance_percent <= 0 THEN 5 ELSE settings.advance_percent END,
      advance_payment_details = CASE WHEN settings.advance_payment_details = '' THEN excluded.advance_payment_details ELSE settings.advance_payment_details END,
      website_enabled = excluded.website_enabled,
      updated_at = datetime('now')`,

    `INSERT OR IGNORE INTO settings (
      clinic_id, clinic_name, slug, logo_initials, owner_name, email, phone, whatsapp_number, address, city, plan, primary_color,
      open_time, close_time, working_days, default_consultation_fee, follow_up_fee,
      emergency_fee, tax_percent, receipt_footer, registration_no, tagline, about, maps_url, cover_image_url,
      gallery_json, faqs_json, reviews_json, website_enabled, custom_domain, guidance_video_title
    ) VALUES
    (
      'clinic_demo_2', 'Al-Noor Family Clinic', 'al-noor-family', 'AN', 'Dr. Adeel Siddiqui', 'adeel@alnoor.demo', '021-34561122', '923001122334',
      'Block 10, Gulshan-e-Iqbal', 'Karachi', 'Starter', '#0369A1', '10:00', '22:00',
      '["Mon","Tue","Wed","Thu","Fri","Sat"]', 1500, 800, 2500, 0,
      'Thank you for visiting Al-Noor Family Clinic.', 'SHCC-KHI-44109',
      'Trusted family healthcare in Gulshan-e-Iqbal.', '', '', '', '[]', '[]', '[]', 0, '', 'Getting Started with MediSaaS'
    ),
    (
      'clinic_demo_3', 'Margalla Ortho Care', 'margalla-ortho', 'MO', 'Dr. Kamran Aziz', 'kamran@margallaortho.demo', '051-2288334', '923335566778',
      'F-10 Markaz', 'Islamabad', 'Growth', '#1D4ED8', '09:00', '20:00',
      '["Mon","Tue","Wed","Thu","Fri","Sat"]', 3000, 1500, 4500, 0,
      'Thank you for visiting Margalla Ortho Care.', 'IHRA-ISB-55210',
      'Orthopedic & joint care clinic in F-10 Markaz.', '', '', '', '[]', '[]', '[]', 0, '', 'Getting Started with MediSaaS'
    )`,

    // UPSERT 4 Shifa Care doctors BEFORE users so usr_doctor links doc_1 cleanly
    `INSERT INTO doctors (id, clinic_id, name, specialty, qualification, bio, fee, room, phone, email, days, start_time, end_time, avatar_url, available, show_on_website, max_tokens_per_day) VALUES
    ('doc_1', 'clinic_demo_1', 'Dr. Tariq Khan', 'General Physician', 'MBBS, FCPS (Medicine)', '14+ years managing diabetes, hypertension, thyroid disorders, and preventive adult medicine.', 2000, 'Room 101', '0300-4411220', 'doctor@medisaas.demo', '["Mon","Tue","Wed","Thu","Fri","Sat"]', '09:00', '14:00', '/src/assets/images/doctor_tariq_portrait_1798117795678.jpg', 1, 1, 30),
    ('doc_2', 'clinic_demo_1', 'Dr. Hira Khan', 'Pediatrician', 'MBBS, FCPS (Pediatrics)', 'Dedicated child specialist focused on pediatric asthma, immunization, and family nutrition.', 2500, 'Room 102', '0321-8899114', 'hira.khan@medisaas.demo', '["Mon","Tue","Wed","Thu","Fri"]', '10:00', '16:00', '/src/assets/images/doctor_ayesha_portrait_1798117796094.jpg', 1, 1, 25),
    ('doc_3', 'clinic_demo_1', 'Dr. Usman Farooq', 'Cardiologist', 'MBBS, MD (Cardiology)', 'Senior consultant cardiologist experienced in ECG interpretation, chest pain triage, and heart risk control.', 3500, 'Room 201', '0333-5544229', 'usman.farooq@medisaas.demo', '["Mon","Wed","Fri","Sat"]', '15:00', '20:00', '/src/assets/images/doctor_usman_portrait_1798117796397.jpg', 1, 1, 20),
    ('doc_4', 'clinic_demo_1', 'Dr. Sana Qureshi', 'Dermatologist', 'MBBS, FCPS (Dermatology)', 'Board-certified dermatologist treating acne, eczema, pigmentation, and clinical hair restoration.', 3000, 'Room 202', '0345-6677881', 'sana.qureshi@medisaas.demo', '["Tue","Thu","Sat"]', '11:00', '17:00', '/src/assets/images/doctor_hina_portrait_1798117795066.jpg', 1, 1, 22)
    ON CONFLICT(id) DO UPDATE SET
      clinic_id = excluded.clinic_id,
      name = excluded.name,
      specialty = excluded.specialty,
      qualification = excluded.qualification,
      bio = excluded.bio,
      fee = excluded.fee,
      room = excluded.room,
      phone = excluded.phone,
      email = excluded.email,
      days = excluded.days,
      start_time = excluded.start_time,
      end_time = excluded.end_time,
      avatar_url = excluded.avatar_url,
      available = 1,
      show_on_website = 1,
      max_tokens_per_day = excluded.max_tokens_per_day`,

    // UPSERT 7 Shifa Care services
    `INSERT INTO services (id, clinic_id, name, description, price_pkr, duration_min, active, sort_order) VALUES
    ('srv_1', 'clinic_demo_1', 'General Physician OPD', 'Fever, diabetes, hypertension, thyroid, and routine adult checkups.', 2000, 15, 1, 1),
    ('srv_2', 'clinic_demo_1', 'Pediatrics & Child Care', 'Newborn checkups, vaccinations, growth monitoring, and seasonal illness.', 2500, 20, 1, 2),
    ('srv_3', 'clinic_demo_1', 'Cardiology & 12-Lead ECG', 'Heart evaluation, blood pressure management, and in-clinic ECG.', 3500, 25, 1, 3),
    ('srv_4', 'clinic_demo_1', 'Dermatology & Skin Care', 'Acne, eczema, hair loss, allergy testing, and minor skin procedures.', 3000, 20, 1, 4),
    ('srv_5', 'clinic_demo_1', 'Lab Sample Collection', 'HbA1c, CBC, lipid profile, thyroid panel, and fasting glucose.', 1200, 10, 1, 5),
    ('srv_6', 'clinic_demo_1', 'Emergency & IV Stabilization', 'Priority walk-in triage, nebulization, dressing, and IV drip.', 3500, 30, 1, 6),
    ('srv_7', 'clinic_demo_1', 'Executive Cardiac Echo & Full Checkup', 'Complete echocardiography, lipid panel, HbA1c, and specialist cardiac consultation.', 6500, 45, 1, 7)
    ON CONFLICT(id) DO UPDATE SET
      clinic_id = excluded.clinic_id,
      name = excluded.name,
      description = excluded.description,
      price_pkr = excluded.price_pkr,
      duration_min = excluded.duration_min,
      active = 1,
      sort_order = excluded.sort_order`,

    // Remove any stale duplicate rows claiming reserved @medisaas.demo emails, then UPSERT all 6 demo users with verified PBKDF2 hashes
    `DELETE FROM users
     WHERE lower(email) IN (
       'platform@medisaas.demo', 'super@medisaas.demo', 'first@medisaas.demo',
       'admin@medisaas.demo', 'doctor@medisaas.demo', 'reception@medisaas.demo'
     )
     AND id NOT IN ('usr_platform', 'usr_super', 'usr_first', 'usr_admin', 'usr_doctor', 'usr_reception')`,

    `INSERT INTO users (id, clinic_id, name, username, email, password_hash, role, doctor_id, must_change_password, guidance_seen, active) VALUES
    ('usr_platform', 'platform', 'Platform Admin', 'platform.admin', 'platform@medisaas.demo', 'pbkdf2$100000$423d26691c9a3345bf48649022823daa$2047fe8a9aeaf56bc1eeb7c646e52f0558eca78671f5c39bbeba68ddbe623b35', 'platform_admin', NULL, 0, 1, 1),
    ('usr_super', 'clinic_demo_1', 'Imran Qadir (Owner)', 'imran.owner', 'super@medisaas.demo', 'pbkdf2$100000$e5bed047be763bb5735bda2b166d9f16$98ff926bdb6611792a0c4ab20b8b66838d26c3f2b90b431c9df81e75e52dbe75', 'super_admin', NULL, 0, 1, 1),
    ('usr_first', 'clinic_demo_1', 'New Clinic Owner (Demo)', 'shifa.temp', 'first@medisaas.demo', 'pbkdf2$100000$202626224da76176af371275980b39f7$58bd3b3f740707b9b54bebb43f05414e10e1e21075287820c602fdcf37c621e9', 'super_admin', NULL, 1, 0, 1),
    ('usr_admin', 'clinic_demo_1', 'Imran Qadir', 'admin.shifa', 'admin@medisaas.demo', 'pbkdf2$100000$42218f0edcf52d50233a23f9dbe18b76$63fb07fe7229e492b52d92a8bf775c9ea11af8224a9008d7d88622aa6cfb9093', 'admin', NULL, 0, 1, 1),
    ('usr_doctor', 'clinic_demo_1', 'Dr. Tariq Khan', 'dr.tariq', 'doctor@medisaas.demo', 'pbkdf2$100000$551b79546a8ed04ac8e63317b5a80982$38e1b32e1e20e09f6650fe2cf73739ef3235213c49d7dff39b9945fbef23a189', 'doctor', 'doc_1', 0, 1, 1),
    ('usr_reception', 'clinic_demo_1', 'Amna Rasheed', 'amna.desk', 'reception@medisaas.demo', 'pbkdf2$100000$2fd43dc32d235d9bfddac9ef677ae266$0a129d03860fa3885a8fd5be8d261449da7dbfcb2648898887a1ba755dea5c39', 'receptionist', NULL, 0, 0, 1)
    ON CONFLICT(id) DO UPDATE SET
      clinic_id = excluded.clinic_id,
      name = excluded.name,
      username = excluded.username,
      email = excluded.email,
      password_hash = excluded.password_hash,
      role = excluded.role,
      doctor_id = excluded.doctor_id,
      must_change_password = excluded.must_change_password,
      guidance_seen = excluded.guidance_seen,
      active = 1`,

    // Protect demo subscription_requests unique reference numbers then upsert 4 demo orders
    `UPDATE subscription_requests
     SET reference_no = reference_no || '-DUP-' || substr(id, 1, 4)
     WHERE reference_no IN ('REQ-2026-1001', 'REQ-2026-1002', 'REQ-2026-1000', 'REQ-2026-0999')
       AND id NOT IN ('req_demo_1', 'req_demo_2', 'req_demo_3', 'req_demo_4')`,

    `INSERT INTO subscription_requests (
      id, reference_no, clinic_name, owner_name, email, phone, city, plan, billing_cycle,
      amount_pkr, payment_method, transaction_id, notes, status, reviewed_by, reviewed_at, created_clinic_id, created_at
    ) VALUES
    (
      'req_demo_1', 'REQ-2026-1001', 'Rehman Heart & Medical Clinic', 'Dr. Salman Rehman',
      'salman@rehmanclinic.pk', '0300-7744112', 'Rawalpindi', 'Pro', 'monthly',
      15000, 'Bank Transfer', 'HBL-88492014', 'Demo order: Monthly Pro plan with External website connect.', 'Pending', NULL, NULL, NULL, datetime('now')
    ),
    (
      'req_demo_2', 'REQ-2026-1002', 'City Care Poly Clinic', 'Faisal Mahmood',
      'faisal@citycare.pk', '0321-5519820', 'Faisalabad', 'Growth', 'monthly',
      6999, 'JazzCash', 'JC-29104488', 'Demo order: JazzCash transfer completed from 0301-5519820.', 'Pending', NULL, NULL, NULL, datetime('now', '-1 days')
    ),
    (
      'req_demo_3', 'REQ-2026-1000', 'Al-Noor Family Clinic', 'Dr. Adeel Siddiqui',
      'adeel@alnoor.demo', '021-34561122', 'Karachi', 'Starter', 'monthly',
      2999, 'EasyPaisa', 'EP-66120983', 'Demo order: Approved & provisioned Starter portal.', 'Approved', 'Platform Admin', datetime('now', '-24 days'), 'clinic_demo_2', datetime('now', '-25 days')
    ),
    (
      'req_demo_4', 'REQ-2026-0999', 'Indus Valley Health', 'Tariq Mahmood',
      'tariq@indusvalley.pk', '0333-4499110', 'Multan', 'Growth', 'monthly',
      6999, 'Bank Transfer', 'MEZ-00019283', 'Demo order: Payment slip amount did not match Growth plan.', 'Rejected', 'Platform Admin', datetime('now', '-12 days'), NULL, datetime('now', '-13 days')
    )
    ON CONFLICT(id) DO UPDATE SET
      reference_no = excluded.reference_no,
      clinic_name = excluded.clinic_name,
      owner_name = excluded.owner_name,
      email = excluded.email,
      phone = excluded.phone,
      city = excluded.city,
      plan = excluded.plan,
      billing_cycle = 'monthly',
      amount_pkr = excluded.amount_pkr,
      payment_method = excluded.payment_method,
      transaction_id = excluded.transaction_id,
      notes = excluded.notes,
      status = excluded.status`,

    // UPSERT staff
    `INSERT INTO staff (id, clinic_id, name, email, phone, role, shift, joined_date, active, doctor_id) VALUES
    ('stf_0', 'clinic_demo_1', 'Imran Qadir (Owner)', 'super@medisaas.demo', '0300-1122334', 'super_admin', '09:00 AM – 06:00 PM', '2024-01-01', 1, NULL),
    ('stf_1', 'clinic_demo_1', 'Imran Qadir', 'admin@medisaas.demo', '0300-1122334', 'admin', '09:00 AM – 06:00 PM', '2024-01-15', 1, NULL),
    ('stf_2', 'clinic_demo_1', 'Dr. Tariq Khan', 'doctor@medisaas.demo', '0300-4411220', 'doctor', '09:00 AM – 02:00 PM', '2024-02-01', 1, 'doc_1'),
    ('stf_3', 'clinic_demo_1', 'Dr. Hira Khan', 'hira.khan@medisaas.demo', '0321-8899114', 'doctor', '10:00 AM – 04:00 PM', '2024-03-10', 1, 'doc_2'),
    ('stf_4', 'clinic_demo_1', 'Dr. Usman Farooq', 'usman.farooq@medisaas.demo', '0333-5544229', 'doctor', '03:00 PM – 08:00 PM', '2024-05-05', 1, 'doc_3'),
    ('stf_5', 'clinic_demo_1', 'Dr. Sana Qureshi', 'sana.qureshi@medisaas.demo', '0345-6677881', 'doctor', '11:00 AM – 05:00 PM', '2024-08-20', 1, 'doc_4'),
    ('stf_6', 'clinic_demo_1', 'Amna Rasheed', 'reception@medisaas.demo', '0322-9900441', 'receptionist', '08:30 AM – 04:30 PM', '2024-02-12', 1, NULL),
    ('stf_7', 'clinic_demo_1', 'Rabia Bano', 'rabia.nurse@medisaas.demo', '0301-7766554', 'nurse', '09:00 AM – 05:00 PM', '2024-04-01', 1, NULL)
    ON CONFLICT(id) DO UPDATE SET
      clinic_id = excluded.clinic_id,
      name = excluded.name,
      email = excluded.email,
      phone = excluded.phone,
      role = excluded.role,
      shift = excluded.shift,
      joined_date = excluded.joined_date,
      active = 1,
      doctor_id = excluded.doctor_id`,

    // Protect demo patient MRNs in clinic_demo_1, then UPSERT 6 labelled demo patients
    `UPDATE patients
     SET mrn = mrn || '-DUP-' || substr(id, 1, 4)
     WHERE clinic_id = 'clinic_demo_1'
       AND mrn IN ('MR-2401', 'MR-2402', 'MR-2403', 'MR-2404', 'MR-2405', 'MR-2406')
       AND id NOT IN ('pat_1', 'pat_2', 'pat_3', 'pat_4', 'pat_5', 'pat_6')`,

    `INSERT INTO patients (id, clinic_id, mrn, name, age, gender, phone, cnic, blood_group, city, allergies, chronic_conditions, created_at, last_visit) VALUES
    ('pat_1', 'clinic_demo_1', 'MR-2401', 'Muhammad Bilal Ahmed', 42, 'Male', '0301-4529811', '35202-4812930-1', 'B+', 'Lahore', 'Penicillin', 'Type 2 Diabetes, Hypertension (Demo)', date('${today}', '-30 days'), '${today}'),
    ('pat_2', 'clinic_demo_1', 'MR-2402', 'Ayesha Siddiqui', 29, 'Female', '0322-7741023', '35201-9921044-8', 'O+', 'Lahore', 'None', 'Migraine (Demo)', date('${today}', '-22 days'), '${today}'),
    ('pat_3', 'clinic_demo_1', 'MR-2403', 'Hamza Raza', 6, 'Male', '0334-1190822', '', 'A+', 'Islamabad', 'Dust', 'Mild Asthma (Demo)', date('${today}', '-18 days'), '${today}'),
    ('pat_4', 'clinic_demo_1', 'MR-2404', 'Fatima Noor', 54, 'Female', '0300-8832190', '42101-6653219-4', 'AB+', 'Karachi', 'Sulfa drugs', 'Ischemic Heart Disease (Demo)', date('${today}', '-40 days'), '${today}'),
    ('pat_5', 'clinic_demo_1', 'MR-2405', 'Kamran Malik', 37, 'Male', '0345-9081234', '33100-7483920-5', 'A-', 'Faisalabad', 'Aspirin', 'Gastritis (Demo)', date('${today}', '-14 days'), '${today}'),
    ('pat_6', 'clinic_demo_1', 'MR-2406', 'Sadia Mehmood', 34, 'Female', '0302-6612398', '35202-3318290-6', 'B+', 'Lahore', 'None', 'Hypothyroidism (Demo)', date('${today}', '-12 days'), '${today}')
    ON CONFLICT(id) DO UPDATE SET
      clinic_id = excluded.clinic_id,
      mrn = excluded.mrn,
      name = excluded.name,
      age = excluded.age,
      gender = excluded.gender,
      phone = excluded.phone,
      cnic = excluded.cnic,
      blood_group = excluded.blood_group,
      city = excluded.city,
      allergies = excluded.allergies,
      chronic_conditions = excluded.chronic_conditions,
      last_visit = excluded.last_visit`,

    // UPSERT 7 demo appointments (Asia/Karachi today, labelled Demo)
    `INSERT INTO appointments (
      id, clinic_id, patient_id, patient_name, doctor_id, doctor_name, date, time, reason, token_number, status, source,
      services_json, bill_total, advance_required, advance_amount, payment_status, advance_payment_method, transaction_id,
      advance_screenshot_key, advance_screenshot_name, advance_screenshot_type, advance_verified_by, advance_verified_at, advance_reject_reason, created_at
    ) VALUES
    ('apt_1', 'clinic_demo_1', 'pat_1', 'Muhammad Bilal Ahmed', 'doc_1', 'Dr. Tariq Khan', '${today}', '09:15', 'Diabetes & BP follow-up (Demo)', 1, 'Completed', 'desk', '[]', 2000, 0, 0, 'none', '', '', '', '', '', NULL, NULL, '', '${today}'),
    ('apt_2', 'clinic_demo_1', 'pat_5', 'Kamran Malik', 'doc_1', 'Dr. Tariq Khan', '${today}', '09:45', 'Persistent acidity & nausea (Demo)', 2, 'In Consultation', 'desk', '[]', 2000, 0, 0, 'none', '', '', '', '', '', NULL, NULL, '', '${today}'),
    ('apt_3', 'clinic_demo_1', 'pat_6', 'Sadia Mehmood', 'doc_1', 'Dr. Tariq Khan', '${today}', '10:15', 'Thyroid lab review (Demo)', 3, 'Waiting', 'website_ai', '[]', 2000, 0, 0, 'none', '', '', '', '', '', NULL, NULL, '', '${today}'),
    ('apt_4', 'clinic_demo_1', 'pat_3', 'Hamza Raza', 'doc_2', 'Dr. Hira Khan', '${today}', '10:30', 'Wheezing & cough (Demo)', 1, 'Waiting', 'website_ai', '[]', 2500, 0, 0, 'none', '', '', '', '', '', NULL, NULL, '', '${today}'),
    ('apt_5', 'clinic_demo_1', 'pat_4', 'Fatima Noor', 'doc_3', 'Dr. Usman Farooq', '${today}', '15:15', 'ECG review (Demo)', 1, 'Waiting', 'desk', '[]', 3500, 0, 0, 'none', '', '', '', '', '', NULL, NULL, '', '${today}'),
    ('apt_adv_pending', 'clinic_demo_1', 'pat_2', 'Ayesha Siddiqui', 'doc_3', 'Dr. Usman Farooq', '${today}', '16:00', 'Executive Cardiac Echo & Full Checkup (Demo)', 2, 'Waiting', 'website_ai', '[{"id":"srv_7","name":"Executive Cardiac Echo & Full Checkup","pricePkr":6500}]', 10000, 1, 500, 'advance_pending_verification', 'Bank Transfer', 'HBL-77441122', 'demo:apt_adv_pending', 'hbl-advance-500.svg', 'image/svg+xml', NULL, NULL, '', '${today}'),
    ('apt_adv_verified', 'clinic_demo_1', 'pat_1', 'Muhammad Bilal Ahmed', 'doc_1', 'Dr. Tariq Khan', '${today}', '11:00', 'Executive Cardiac Echo & Full Checkup (Demo)', 4, 'Waiting', 'website', '[{"id":"srv_7","name":"Executive Cardiac Echo & Full Checkup","pricePkr":6500}]', 8500, 1, 425, 'advance_verified', 'JazzCash', 'JC-55889911', 'demo:apt_adv_verified', 'jazzcash-advance-425.svg', 'image/svg+xml', 'Amna Rasheed', '${today}', '', '${today}')
    ON CONFLICT(id) DO UPDATE SET
      clinic_id = excluded.clinic_id,
      patient_id = excluded.patient_id,
      patient_name = excluded.patient_name,
      doctor_id = excluded.doctor_id,
      doctor_name = excluded.doctor_name,
      date = excluded.date,
      time = excluded.time,
      reason = excluded.reason,
      token_number = excluded.token_number,
      status = excluded.status,
      source = excluded.source,
      services_json = excluded.services_json,
      bill_total = excluded.bill_total,
      advance_required = excluded.advance_required,
      advance_amount = excluded.advance_amount,
      payment_status = excluded.payment_status`,

    // UPSERT demo prescriptions
    `INSERT INTO prescriptions (id, clinic_id, patient_id, doctor_id, doctor_name, date, diagnosis, notes, items_json) VALUES
    ('rx_1', 'clinic_demo_1', 'pat_1', 'doc_1', 'Dr. Tariq Khan', '${today}', 'Type 2 Diabetes Mellitus (Demo)', 'Repeat HbA1c in 3 months.', '[{"medicine":"Tab. Glucophage 500mg","dosage":"1-0-1","duration":"30 days","instructions":"After meals"}]'),
    ('rx_2', 'clinic_demo_1', 'pat_3', 'doc_2', 'Dr. Hira Khan', '${today}', 'Mild Pediatric Asthma (Demo)', 'Avoid cold drinks and dust.', '[{"medicine":"Ventolin Inhaler 100mcg","dosage":"2 puffs SOS","duration":"As needed","instructions":"Use with spacer"}]')
    ON CONFLICT(id) DO UPDATE SET
      clinic_id = excluded.clinic_id,
      patient_id = excluded.patient_id,
      doctor_id = excluded.doctor_id,
      doctor_name = excluded.doctor_name,
      date = excluded.date,
      diagnosis = excluded.diagnosis,
      notes = excluded.notes,
      items_json = excluded.items_json`,

    // Protect demo receipt numbers in clinic_demo_1, then UPSERT 4 labelled demo bills + 8 items
    `UPDATE bills
     SET receipt_no = receipt_no || '-DUP-' || substr(id, 1, 4)
     WHERE clinic_id = 'clinic_demo_1'
       AND receipt_no IN ('MS-2026-1041', 'MS-2026-1042', 'MS-2026-1043', 'MS-2026-1044')
       AND id NOT IN ('bill_1', 'bill_2', 'bill_3', 'bill_adv_1')`,

    `INSERT INTO bills (id, clinic_id, receipt_no, patient_id, patient_name, doctor_id, doctor_name, date, discount, tax_percent, tax_amount, total_amount, paid_amount, appointment_id, advance_paid, status, payment_method, notes) VALUES
    ('bill_1', 'clinic_demo_1', 'MS-2026-1041', 'pat_1', 'Muhammad Bilal Ahmed', 'doc_1', 'Dr. Tariq Khan', '${today}', 200, 0, 0, 4600, 4600, NULL, 0, 'Paid', 'Cash', 'Demo seed receipt'),
    ('bill_2', 'clinic_demo_1', 'MS-2026-1042', 'pat_5', 'Kamran Malik', 'doc_1', 'Dr. Tariq Khan', '${today}', 0, 0, 0, 3200, 1500, NULL, 0, 'Partial', 'JazzCash', 'Demo seed receipt'),
    ('bill_3', 'clinic_demo_1', 'MS-2026-1043', 'pat_4', 'Fatima Noor', 'doc_3', 'Dr. Usman Farooq', '${today}', 0, 0, 0, 6700, 0, NULL, 0, 'Pending', 'Cash', 'Demo seed receipt'),
    ('bill_adv_1', 'clinic_demo_1', 'MS-2026-1044', 'pat_1', 'Muhammad Bilal Ahmed', 'doc_1', 'Dr. Tariq Khan', '${today}', 0, 0, 0, 8500, 425, 'apt_adv_verified', 425, 'Partial', 'JazzCash', 'Demo seed: 5% online booking advance verified (Txn JC-55889911)')
    ON CONFLICT(id) DO UPDATE SET
      clinic_id = excluded.clinic_id,
      receipt_no = excluded.receipt_no,
      patient_id = excluded.patient_id,
      patient_name = excluded.patient_name,
      doctor_id = excluded.doctor_id,
      doctor_name = excluded.doctor_name,
      date = excluded.date,
      discount = excluded.discount,
      tax_percent = excluded.tax_percent,
      tax_amount = excluded.tax_amount,
      total_amount = excluded.total_amount,
      paid_amount = excluded.paid_amount,
      appointment_id = excluded.appointment_id,
      advance_paid = excluded.advance_paid,
      status = excluded.status,
      payment_method = excluded.payment_method,
      notes = excluded.notes`,

    `INSERT INTO bill_items (id, clinic_id, bill_id, category, description, qty, unit_price) VALUES
    ('bi_1', 'clinic_demo_1', 'bill_1', 'Consultation', 'Follow-up Consultation', 1, 2000),
    ('bi_2', 'clinic_demo_1', 'bill_1', 'Lab', 'HbA1c & Fasting Glucose', 1, 2800),
    ('bi_3', 'clinic_demo_1', 'bill_2', 'Consultation', 'General Consultation', 1, 2000),
    ('bi_4', 'clinic_demo_1', 'bill_2', 'Procedure', 'IV Drip & Antiemetic', 1, 1200),
    ('bi_5', 'clinic_demo_1', 'bill_3', 'Consultation', 'Cardiology Consultation', 1, 3500),
    ('bi_6', 'clinic_demo_1', 'bill_3', 'Lab', '12-Lead ECG & Lipid Profile', 1, 3200),
    ('bi_adv_1', 'clinic_demo_1', 'bill_adv_1', 'Consultation', 'Dr. Tariq Khan Consultation', 1, 2000),
    ('bi_adv_2', 'clinic_demo_1', 'bill_adv_1', 'Procedure', 'Executive Cardiac Echo & Full Checkup', 1, 6500)
    ON CONFLICT(id) DO UPDATE SET
      clinic_id = excluded.clinic_id,
      bill_id = excluded.bill_id,
      category = excluded.category,
      description = excluded.description,
      qty = excluded.qty,
      unit_price = excluded.unit_price`,

    `INSERT INTO files (id, clinic_id, patient_id, category, title, file_name, content_type, size, r2_key, uploaded_by, created_at) VALUES
    ('file_demo_1', 'clinic_demo_1', 'pat_1', 'Lab Report', 'HbA1c & Fasting Glucose Report (Demo)', 'hba1c-report-demo.pdf', 'application/pdf', 248320, 'kv:clinics/clinic_demo_1/patients/pat_1/demo-hba1c-report.pdf', 'Dr. Tariq Khan', '${today}'),
    ('file_demo_2', 'clinic_demo_1', 'pat_1', 'Prescription', 'Signed OPD Prescription (Demo)', 'prescription-demo.png', 'image/png', 184320, 'kv:clinics/clinic_demo_1/patients/pat_1/demo-prescription.png', 'Dr. Tariq Khan', date('${today}', '-6 days')),
    ('file_demo_3', 'clinic_demo_1', 'pat_1', 'X-Ray-Scan', 'Chest X-Ray PA View (Demo)', 'chest-xray-demo.jpg', 'image/jpeg', 612400, 'kv:clinics/clinic_demo_1/patients/pat_1/demo-chest-xray.jpg', 'Rabia Bano', date('${today}', '-18 days'))
    ON CONFLICT(id) DO UPDATE SET
      clinic_id = excluded.clinic_id,
      patient_id = excluded.patient_id,
      category = excluded.category,
      title = excluded.title,
      file_name = excluded.file_name,
      content_type = excluded.content_type,
      size = excluded.size,
      r2_key = excluded.r2_key,
      uploaded_by = excluded.uploaded_by`,

    // Sync appointment billing_status & paid_total from any linked bills
    `UPDATE appointments
     SET billing_status = CASE
           WHEN EXISTS (SELECT 1 FROM bills b WHERE b.appointment_id = appointments.id AND b.status = 'Paid') THEN 'paid'
           WHEN EXISTS (SELECT 1 FROM bills b WHERE b.appointment_id = appointments.id AND b.paid_amount > 0) THEN 'partial'
           WHEN payment_status = 'advance_verified' AND advance_amount > 0 THEN 'partial'
           ELSE billing_status
         END,
         paid_total = COALESCE(
           (SELECT MAX(b.paid_amount) FROM bills b WHERE b.appointment_id = appointments.id),
           CASE WHEN payment_status = 'advance_verified' THEN advance_amount ELSE paid_total END
         )
     WHERE id IN (SELECT DISTINCT appointment_id FROM bills WHERE appointment_id IS NOT NULL)
        OR id = 'apt_adv_verified'`,

    // UPSERT demo Treatment Schedule Report (5 visits) + demo notifications
    `INSERT INTO inbox_messages (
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
        json_object('id','v1','date',date('${today}','+7 days'),'time','09:30','reason','Week 1 Fasting Sugar & BP Check','feeEstimate',2000,'notes','Bring home glucometer log','skipped',json('false')),
        json_object('id','v2','date',date('${today}','+14 days'),'time','10:00','reason','Week 2 Medication Tolerance Review','feeEstimate',2000,'notes','Review renal & BP chart','skipped',json('false')),
        json_object('id','v3','date',date('${today}','+28 days'),'time','10:30','reason','Month 1 Lipid & HbA1c Lab Review','feeEstimate',3200,'notes','Fasting blood sample at 08:30','skipped',json('false')),
        json_object('id','v4','date',date('${today}','+42 days'),'time','09:45','reason','Week 6 Dose Adjustment Visit','feeEstimate',2000,'notes','Check foot sensation & eye screen','skipped',json('false')),
        json_object('id','v5','date',date('${today}','+60 days'),'time','11:00','reason','Week 8 Quarterly Progress Assessment','feeEstimate',2000,'notes','Full summary update','skipped',json('false'))
      ),
      '[]', 0, 1, datetime('now'), datetime('now')
    )
    ON CONFLICT(id) DO UPDATE SET
      clinic_id = excluded.clinic_id,
      subject = excluded.subject,
      diagnosis = excluded.diagnosis,
      treatment_plan = excluded.treatment_plan,
      updated_at = datetime('now')`,

    `INSERT INTO notifications (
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
    )
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      message = excluded.message,
      link = excluded.link`,
  ];
}

export interface DatabaseCountsDto {
  clinics: number;
  users: number;
  patients: number;
  appointments: number;
  bills: number;
  orders: number;
  doctors: number;
  services: number;
}

export async function getAccurateCounts(db: D1Database): Promise<DatabaseCountsDto> {
  const activeClinicSubquery = "SELECT id FROM clinics WHERE id != 'platform' AND COALESCE(status, 'active') != 'removed'";
  const [clinics, users, patients, appointments, bills, orders, doctors, services] = await Promise.all([
    db.prepare("SELECT COUNT(*) AS c FROM clinics WHERE id != 'platform' AND COALESCE(status, 'active') != 'removed'").first<{ c: number }>(),
    db.prepare(`SELECT COUNT(*) AS c FROM users WHERE clinic_id != 'platform' AND COALESCE(active, 1) = 1 AND clinic_id IN (${activeClinicSubquery})`).first<{ c: number }>(),
    db.prepare(`SELECT COUNT(*) AS c FROM patients WHERE clinic_id IN (${activeClinicSubquery})`).first<{ c: number }>(),
    db.prepare(`SELECT COUNT(*) AS c FROM appointments WHERE clinic_id IN (${activeClinicSubquery})`).first<{ c: number }>(),
    db.prepare(`SELECT COUNT(*) AS c FROM bills WHERE clinic_id IN (${activeClinicSubquery})`).first<{ c: number }>(),
    db.prepare('SELECT COUNT(*) AS c FROM subscription_requests').first<{ c: number }>(),
    db.prepare(`SELECT COUNT(*) AS c FROM doctors WHERE clinic_id IN (${activeClinicSubquery})`).first<{ c: number }>(),
    db.prepare(`SELECT COUNT(*) AS c FROM services WHERE clinic_id IN (${activeClinicSubquery})`).first<{ c: number }>(),
  ]);

  return {
    clinics: Number(clinics?.c || 0),
    users: Number(users?.c || 0),
    patients: Number(patients?.c || 0),
    appointments: Number(appointments?.c || 0),
    bills: Number(bills?.c || 0),
    orders: Number(orders?.c || 0),
    doctors: Number(doctors?.c || 0),
    services: Number(services?.c || 0),
  };
}

export const onRequestGet: PagesFunction = async ({ request, env }) => {
  if (!env.DB) {
    return errorJson('D1 database binding (DB) is not configured.', 503);
  }

  const url = new URL(request.url);
  if (url.searchParams.get('counts') === '1' || url.searchParams.get('mode') === 'counts') {
    try {
      const counts = await getAccurateCounts(env.DB);
      return json({ ok: true, counts });
    } catch (err) {
      console.error('Setup counts query failed:', err);
      return errorJson('Failed to read database counts. Run GET /api/setup first.', 500);
    }
  }

  try {
    await env.DB.batch(SCHEMA_TABLES.map((sql) => env.DB.prepare(sql)));
    await ensureColumns(env.DB);
    await env.DB.batch(SCHEMA_INDEXES.map((sql) => env.DB.prepare(sql)));
    await env.DB.batch(PLAN_UPSERTS.map((sql) => env.DB.prepare(sql)));
    const seedStatements = buildSeedStatements(todayISO());
    await env.DB.batch(seedStatements.map((sql) => env.DB.prepare(sql)));

    const [{ results }, counts] = await Promise.all([
      env.DB.prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name"
      ).all<{ name: string }>(),
      getAccurateCounts(env.DB),
    ]);

    const tables = (results || []).map((row) => row.name);
    return json({ ok: true, tables, counts, seeded: true, plansUpdated: { Starter: 2999, Growth: 6999, Pro: 15000 } });
  } catch (err) {
    console.error('Database setup failed:', err);
    return json(
      { ok: false, error: 'Database setup failed. Check Cloudflare D1 binding configuration.' },
      500
    );
  }
};
