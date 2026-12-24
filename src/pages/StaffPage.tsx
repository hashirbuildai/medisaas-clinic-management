import React, { useEffect, useMemo, useState } from 'react';
import {
  UserPlus,
  Check,
  Minus,
  KeyRound,
  Trash2,
  ShieldCheck,
  Stethoscope,
  ClipboardList,
} from 'lucide-react';
import { useStore } from '../store';
import { ClinicUser, UserRole } from '../types';
import { formatRoleLabel, formatShortDate } from '../utils';
import {
  Avatar,
  FormField,
  Modal,
  PageHeader,
  btnDanger,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../components/UI';

type UserTab = 'admins' | 'doctors' | 'receptionists';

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
  { module: 'Admins & Users', super_admin: true, admin: true, doctor: false, receptionist: false, nurse: false },
  { module: 'Branding & API Keys', super_admin: true, admin: true, doctor: false, receptionist: false, nurse: false },
];

export const StaffPage: React.FC = () => {
  const {
    state,
    clinicUsers,
    loadClinicUsers,
    createClinicUser,
    updateClinicUser,
    resetClinicUserPassword,
    deleteClinicUser,
    showToast,
  } = useStore();

  const [tab, setTab] = useState<UserTab>('admins');
  const [modalOpen, setModalOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<ClinicUser | null>(null);
  const [newTempPassword, setNewTempPassword] = useState('');
  const [resetSaving, setResetSaving] = useState(false);

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [tempPassword, setTempPassword] = useState('');
  const [role, setRole] = useState<UserRole>('admin');
  const [linkedDoctorId, setLinkedDoctorId] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void loadClinicUsers();
  }, [loadClinicUsers]);

  const counts = useMemo(
    () => ({
      admins: clinicUsers.filter((u) => u.role === 'super_admin' || u.role === 'admin').length,
      doctors: clinicUsers.filter((u) => u.role === 'doctor').length,
      receptionists: clinicUsers.filter((u) => u.role === 'receptionist' || u.role === 'nurse').length,
    }),
    [clinicUsers]
  );

  const filteredUsers = useMemo(() => {
    if (tab === 'admins') {
      return clinicUsers.filter((u) => u.role === 'super_admin' || u.role === 'admin');
    }
    if (tab === 'doctors') {
      return clinicUsers.filter((u) => u.role === 'doctor');
    }
    return clinicUsers.filter((u) => u.role === 'receptionist' || u.role === 'nurse');
  }, [clinicUsers, tab]);

  const openCreateForTab = () => {
    setFormError('');
    setName('');
    setUsername('');
    setEmail('');
    setTempPassword('');
    setLinkedDoctorId(state.doctors[0]?.id || '');
    if (tab === 'admins') setRole('admin');
    else if (tab === 'doctors') setRole('doctor');
    else setRole('receptionist');
    setModalOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim() || !email.trim() || !tempPassword.trim()) {
      setFormError('Name, email, and temporary password are required.');
      return;
    }
    if (tempPassword.length < 6) {
      setFormError('Temporary password must be at least 6 characters.');
      return;
    }
    if (role === 'doctor' && !linkedDoctorId) {
      setFormError('Please select which doctor profile this ERP login links to.');
      return;
    }
    setSaving(true);
    const res = await createClinicUser({
      name: name.trim(),
      username: username.trim().toLowerCase() || undefined,
      email: email.trim().toLowerCase(),
      tempPassword,
      role,
      doctorId: role === 'doctor' ? linkedDoctorId : undefined,
    });
    setSaving(false);
    if (!res.ok) {
      setFormError(res.error || 'Could not create user.');
      return;
    }
    setModalOpen(false);
    showToast('User created — they will set a new password on first login');
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || newTempPassword.length < 6) {
      showToast('Temp password must be at least 6 characters.', 'error');
      return;
    }
    setResetSaving(true);
    const res = await resetClinicUserPassword(resetTarget.id, newTempPassword);
    setResetSaving(false);
    if (!res.ok) {
      showToast(res.error || 'Could not reset password.', 'error');
      return;
    }
    setResetTarget(null);
    setNewTempPassword('');
    showToast('Temporary password updated — user must change it on next login');
  };

  const handleToggleActive = async (u: ClinicUser) => {
    const res = await updateClinicUser(u.id, { active: !u.active });
    if (!res.ok) showToast(res.error || 'Could not update status.', 'error');
  };

  const handleDelete = async (u: ClinicUser) => {
    const res = await deleteClinicUser(u.id);
    if (!res.ok) showToast(res.error || 'Could not delete user.', 'error');
    else showToast(`Removed ${u.name}`);
  };

  const isSelf = (id: string) => id === state.currentUser?.id;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admins & Users"
        description={`${clinicUsers.filter((u) => u.active).length} active accounts · Every new user changes their temp password on first login.`}
        actions={
          <button type="button" onClick={openCreateForTab} className={btnPrimary}>
            <UserPlus className="w-4 h-4" />
            Add {tab === 'admins' ? 'Admin' : tab === 'doctors' ? 'Doctor Login' : 'Receptionist'}
          </button>
        }
      />

      {/* 3 Role Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl w-fit">
        {[
          { key: 'admins' as UserTab, label: 'Admins', count: counts.admins, icon: ShieldCheck },
          { key: 'doctors' as UserTab, label: 'Doctors', count: counts.doctors, icon: Stethoscope },
          { key: 'receptionists' as UserTab, label: 'Receptionists', count: counts.receptionists, icon: ClipboardList },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
              <span className="font-mono text-xs text-slate-500 tabular-nums">({item.count})</span>
            </button>
          );
        })}
      </div>

      {/* Users Table */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {filteredUsers.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No users in this tab yet. Click the button above to create one.
          </div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-slate-100">
              {filteredUsers.map((u) => (
                <div key={u.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={u.name} size="sm" />
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">{u.name}</div>
                        <div className="text-xs text-slate-500">
                          {formatRoleLabel(u.role)}
                          {u.doctorName ? ` · ${u.doctorName}` : ''}
                        </div>
                      </div>
                    </div>
                    <span className={`text-xs font-semibold ${u.active ? 'text-emerald-700' : 'text-slate-500'}`}>
                      {u.active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-slate-600 truncate">
                    @{u.username} · {u.email}
                  </div>
                  {u.mustChangePassword && (
                    <div className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1 w-fit">
                      Must change password on next login
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setResetTarget(u);
                        setNewTempPassword('');
                      }}
                      className={`${btnSecondary} flex-1 text-xs`}
                    >
                      <KeyRound className="w-3.5 h-3.5" /> Reset PW
                    </button>
                    {!isSelf(u.id) && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(u)}
                          className={`${btnSecondary} flex-1 text-xs`}
                        >
                          {u.active ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(u)}
                          className={`${btnDanger} px-3 text-xs`}
                          aria-label={`Remove ${u.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 whitespace-nowrap">User</th>
                    <th className="py-3 px-4 whitespace-nowrap">Role</th>
                    <th className="py-3 px-4 whitespace-nowrap">Linked Profile</th>
                    <th className="py-3 px-4 whitespace-nowrap">Login State</th>
                    <th className="py-3 px-4 whitespace-nowrap">Created</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <Avatar name={u.name} size="sm" />
                          <div>
                            <div className="font-semibold text-slate-900">{u.name}</div>
                            <div className="text-xs text-slate-500 font-mono">
                              @{u.username} · {u.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800 whitespace-nowrap">
                        {formatRoleLabel(u.role)}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {u.doctorName ? `${u.doctorName}${u.doctorSpecialty ? ` (${u.doctorSpecialty})` : ''}` : '—'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-semibold ${u.active ? 'text-emerald-700' : 'text-slate-500'}`}>
                            {u.active ? 'Active' : 'Disabled'}
                          </span>
                          {u.mustChangePassword && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                              First login pending
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {u.createdAt ? formatShortDate(u.createdAt.slice(0, 10)) : '—'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setResetTarget(u);
                              setNewTempPassword('');
                            }}
                            className="px-2.5 py-1.5 text-xs font-semibold rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            Reset PW
                          </button>
                          {!isSelf(u.id) && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleToggleActive(u)}
                                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md border cursor-pointer ${
                                  u.active
                                    ? 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                                    : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                }`}
                              >
                                {u.active ? 'Disable' : 'Enable'}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDelete(u)}
                                className="p-1.5 rounded-md text-rose-600 hover:bg-rose-50 cursor-pointer"
                                aria-label={`Remove ${u.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Role Permissions Matrix */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">Role Permissions Matrix</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Doctors are strictly scoped to their own patients, tokens, prescriptions, bills, and reports.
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

      {/* Create User Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add New User"
        subtitle="New accounts must change their username/password on first login."
      >
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
          {formError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {formError}
            </div>
          )}
          <FormField label="Full Name" required>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Hassan Raza"
              className={inputClass}
            />
          </FormField>
          <div className="grid sm:grid-cols-2 gap-4">
            <FormField label="Role" required>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className={inputClass}
              >
                <option value="admin">Clinic Admin</option>
                <option value="doctor">Doctor (ERP Login)</option>
                <option value="receptionist">Receptionist</option>
                <option value="nurse">Nurse</option>
              </select>
            </FormField>
            <FormField label="Username (optional)">
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. hassan.admin"
                className={`${inputClass} font-mono`}
              />
            </FormField>
          </div>
          {role === 'doctor' && (
            <FormField label="Link to Doctor Profile" required>
              <select
                value={linkedDoctorId}
                onChange={(e) => setLinkedDoctorId(e.target.value)}
                className={inputClass}
              >
                <option value="">Select doctor...</option>
                {state.doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.specialty})
                  </option>
                ))}
              </select>
            </FormField>
          )}
          <div className="grid sm:grid-cols-2 gap-4">
            <FormField label="Email" required>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@clinic.pk"
                className={inputClass}
              />
            </FormField>
            <FormField label="Temporary Password (6+ chars)" required>
              <input
                type="password"
                value={tempPassword}
                onChange={(e) => setTempPassword(e.target.value)}
                placeholder="Min 6 characters"
                className={inputClass}
              />
            </FormField>
          </div>
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              {saving ? 'Creating...' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reset Password Modal */}
      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title={`Reset password for ${resetTarget?.name || ''}`}
        subtitle="They will be forced to choose a new password on their next login."
        size="sm"
      >
        <form onSubmit={(e) => void handleResetPassword(e)} className="space-y-4">
          <FormField label="New temporary password" required>
            <input
              type="password"
              value={newTempPassword}
              onChange={(e) => setNewTempPassword(e.target.value)}
              placeholder="At least 6 characters"
              className={inputClass}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setResetTarget(null)} className={btnSecondary}>
              Cancel
            </button>
            <button type="submit" disabled={resetSaving} className={btnPrimary}>
              {resetSaving ? 'Saving...' : 'Set Temp Password'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
