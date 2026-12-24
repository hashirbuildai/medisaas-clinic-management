import React, { useState } from 'react';
import { UserPlus, Check, Minus } from 'lucide-react';
import { useStore } from '../store';
import { UserRole } from '../types';
import { formatRoleLabel, formatShortDate, todayISO } from '../utils';
import {
  Avatar,
  FormField,
  Modal,
  PageHeader,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../components/UI';

const ASSIGNABLE_ROLES: UserRole[] = ['admin', 'doctor', 'receptionist', 'nurse'];
const MATRIX_ROLES: UserRole[] = ['super_admin', 'admin', 'doctor', 'receptionist', 'nurse'];

const PERMISSIONS_MATRIX: {
  module: string;
  super_admin: boolean;
  admin: boolean;
  doctor: boolean;
  receptionist: boolean;
  nurse: boolean;
}[] = [
  { module: 'Dashboard & Queue', super_admin: true, admin: true, doctor: true, receptionist: true, nurse: true },
  { module: 'Patient Records', super_admin: true, admin: true, doctor: true, receptionist: true, nurse: true },
  { module: 'Write Prescriptions', super_admin: true, admin: true, doctor: true, receptionist: false, nurse: false },
  { module: 'Record Vitals', super_admin: true, admin: true, doctor: true, receptionist: false, nurse: true },
  { module: 'Book Appointments', super_admin: true, admin: true, doctor: true, receptionist: true, nurse: false },
  { module: 'Billing & Receipts', super_admin: true, admin: true, doctor: true, receptionist: true, nurse: false },
  { module: 'Monthly Reports', super_admin: true, admin: true, doctor: true, receptionist: false, nurse: false },
  { module: 'Add Clinic Admins & Staff', super_admin: true, admin: true, doctor: false, receptionist: false, nurse: false },
  { module: 'Branding & Guidance Video', super_admin: true, admin: true, doctor: false, receptionist: false, nurse: false },
];

export const StaffPage: React.FC = () => {
  const { state, addStaff, toggleStaffActive } = useStore();
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('admin');
  const [shift, setShift] = useState('09:00 AM – 05:00 PM');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim() || !email.trim() || !phone.trim()) {
      setFormError('Name, email, and phone number are required.');
      return;
    }
    if (password && password.length < 6) {
      setFormError('Login password must be at least 6 characters.');
      return;
    }
    setSaving(true);
    const res = await addStaff({
      name: name.trim(),
      username: username.trim().toLowerCase() || undefined,
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      role,
      shift: shift.trim() || '09:00 AM – 05:00 PM',
      joinedDate: todayISO(),
      active: true,
      password: password || undefined,
    });
    setSaving(false);
    if (!res.ok) {
      setFormError(res.error || 'Could not add staff member.');
      return;
    }
    setName('');
    setUsername('');
    setEmail('');
    setPhone('');
    setPassword('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff & Roles"
        description={`${state.staff.filter((s) => s.active).length} active team members · Super Admin can add new clinic Admins, Doctors, and Receptionists with login access.`}
        actions={
          <button type="button" onClick={() => setModalOpen(true)} className={btnPrimary}>
            <UserPlus className="w-4 h-4" />
            Add Staff / Admin
          </button>
        }
      />

      {/* Staff List: Stacked Cards on Mobile, Table on Desktop */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="md:hidden divide-y divide-slate-100">
          {state.staff.map((member) => (
            <div key={member.id} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={member.name} size="sm" />
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">{member.name}</div>
                    <div className="text-xs text-slate-500">
                      {formatRoleLabel(member.role)} · {member.shift}
                    </div>
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold shrink-0 ${
                    member.active ? 'text-emerald-700' : 'text-slate-500'
                  }`}
                >
                  {member.active ? 'Active' : 'Inactive'}
                </span>
              </div>
              <div className="text-xs font-mono text-slate-600 truncate">
                {member.username ? `@${member.username} · ` : ''}{member.email} · {member.phone}
              </div>
              <button
                type="button"
                onClick={() => toggleStaffActive(member.id)}
                className={`${btnSecondary} w-full ${member.active ? 'text-rose-700' : 'text-emerald-700'}`}
              >
                {member.active ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          ))}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 whitespace-nowrap">Staff Member</th>
                <th className="py-3 px-4 whitespace-nowrap">Role</th>
                <th className="py-3 px-4 whitespace-nowrap">Phone</th>
                <th className="py-3 px-4 whitespace-nowrap">Shift</th>
                <th className="py-3 px-4 whitespace-nowrap">Joined</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {state.staff.map((member) => (
                <tr key={member.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <Avatar name={member.name} size="sm" />
                      <div>
                        <div className="font-semibold text-slate-900">{member.name}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          {member.username ? `@${member.username} · ` : ''}{member.email}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-800 whitespace-nowrap">
                    {formatRoleLabel(member.role)}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                    {member.phone}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">{member.shift}</td>
                  <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                    {formatShortDate(member.joinedDate)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span
                      className={`text-xs font-semibold ${
                        member.active ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {member.active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleStaffActive(member.id)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md border cursor-pointer transition-colors ${
                        member.active
                          ? 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      {member.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Role Permissions Matrix */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">Role Permissions Matrix</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Access rules strictly scoped to this clinic tenant
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <th className="py-3 px-5">Module / Action</th>
                {MATRIX_ROLES.map((r) => (
                  <th key={r} className="py-3 px-3 text-center whitespace-nowrap">
                    {formatRoleLabel(r)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {PERMISSIONS_MATRIX.map((row) => (
                <tr key={row.module}>
                  <td className="py-3 px-5 font-medium text-slate-800 whitespace-nowrap">
                    {row.module}
                  </td>
                  {MATRIX_ROLES.map((r) => {
                    const allowed = row[r as 'super_admin' | 'admin' | 'doctor' | 'receptionist' | 'nurse'];
                    return (
                      <td key={r} className="py-3 px-3 text-center">
                        {allowed ? (
                          <Check className="w-4 h-4 text-emerald-700 mx-auto" aria-label="Allowed" />
                        ) : (
                          <Minus className="w-4 h-4 text-slate-300 mx-auto" aria-label="Restricted" />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add Staff / Admin Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Staff or Clinic Admin"
        subtitle="Set a username and password to grant login access for this clinic only."
      >
        <form onSubmit={handleAdd} className="space-y-4">
          {formError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {formError}
            </div>
          )}
          <FormField label="Full name" required>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Hassan Raza"
              className={inputClass}
            />
          </FormField>
          <div className="grid sm:grid-cols-2 gap-4">
            <FormField label="Email" required>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@clinic.pk"
                className={inputClass}
              />
            </FormField>
            <FormField label="Phone" required>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0300-1234567"
                className={inputClass}
              />
            </FormField>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <FormField label="Role" required>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className={inputClass}
              >
                {ASSIGNABLE_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {formatRoleLabel(r)}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Shift timing">
              <input
                type="text"
                value={shift}
                onChange={(e) => setShift(e.target.value)}
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-3">
            <div className="text-xs font-bold text-slate-700 uppercase tracking-wide">
              Optional Login Credentials
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <FormField label="Login username">
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. hassan.admin"
                  className={`${inputClass} font-mono`}
                />
              </FormField>
              <FormField label="Login password (6+ chars)">
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Leave blank if no login"
                  className={inputClass}
                />
              </FormField>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              {saving ? 'Adding...' : 'Add Staff Member'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
