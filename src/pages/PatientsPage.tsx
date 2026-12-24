import React, { useState, useMemo } from 'react';
import { UserPlus, Search, Pencil, Eye, Users, Trash2 } from 'lucide-react';
import { useStore } from '../store';
import { navigate } from '../router';
import { BloodGroup, Gender, Patient } from '../types';
import { formatShortDate } from '../utils';
import {
  EmptyState,
  FormField,
  Modal,
  PageHeader,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../components/UI';

const BLOOD_GROUPS: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'];
const CITIES = ['Lahore', 'Karachi', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta'];

interface PatientFormState {
  name: string;
  age: string;
  gender: Gender;
  phone: string;
  cnic: string;
  bloodGroup: BloodGroup;
  city: string;
  allergies: string;
  chronicConditions: string;
}

const emptyForm: PatientFormState = {
  name: '',
  age: '',
  gender: 'Male',
  phone: '',
  cnic: '',
  bloodGroup: 'O+',
  city: 'Lahore',
  allergies: 'None',
  chronicConditions: 'None',
};

export const PatientsPage: React.FC = () => {
  const { state, addPatient, updatePatient, deletePatient } = useStore();
  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('All');
  const [bloodFilter, setBloodFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Patient | null>(null);
  const [form, setForm] = useState<PatientFormState>(emptyForm);
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.patients.filter((p) => {
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q) ||
        p.mrn.toLowerCase().includes(q) ||
        (p.cnic || '').toLowerCase().includes(q);
      const matchesCity = cityFilter === 'All' || p.city === cityFilter;
      const matchesBlood = bloodFilter === 'All' || p.bloodGroup === bloodFilter;
      return matchesQuery && matchesCity && matchesBlood;
    });
  }, [state.patients, search, cityFilter, bloodFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (p: Patient) => {
    setEditing(p);
    setForm({
      name: p.name,
      age: String(p.age),
      gender: p.gender,
      phone: p.phone,
      cnic: p.cnic || '',
      bloodGroup: p.bloodGroup,
      city: p.city,
      allergies: p.allergies,
      chronicConditions: p.chronicConditions,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const ageNum = Number(form.age);
    if (!form.name.trim()) {
      setFormError('Patient name is required.');
      return;
    }
    if (!Number.isFinite(ageNum) || ageNum < 0 || ageNum > 130) {
      setFormError('Please enter a valid age between 0 and 130.');
      return;
    }
    if (!form.phone.trim()) {
      setFormError('Phone number is required.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      age: Math.round(ageNum),
      gender: form.gender,
      phone: form.phone.trim(),
      cnic: form.cnic.trim(),
      bloodGroup: form.bloodGroup,
      city: form.city,
      allergies: form.allergies.trim() || 'None',
      chronicConditions: form.chronicConditions.trim() || 'None',
    };

    if (editing) {
      updatePatient(editing.id, payload);
    } else {
      addPatient(payload);
    }
    setModalOpen(false);
  };

  const uniqueCities = useMemo(
    () => Array.from(new Set([...CITIES, ...state.patients.map((p) => p.city)])).sort(),
    [state.patients]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={state.currentUser?.role === 'doctor' ? 'My Patients' : 'Patients'}
        description={
          state.currentUser?.role === 'doctor'
            ? `${state.patients.length} patients assigned to your consultations`
            : `${state.patients.length} registered patient records`
        }
        actions={
          <button type="button" onClick={openAdd} className={btnPrimary}>
            <UserPlus className="w-4 h-4" />
            Add Patient
          </button>
        }
      />

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, MRN, phone, or CNIC..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className={inputClass}
            aria-label="Filter by city"
          >
            <option value="All">All cities</option>
            {uniqueCities.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            value={bloodFilter}
            onChange={(e) => setBloodFilter(e.target.value)}
            className={inputClass}
            aria-label="Filter by blood group"
          >
            <option value="All">All blood groups</option>
            {BLOOD_GROUPS.map((bg) => (
              <option key={bg} value={bg}>{bg}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Patient List: Stacked Cards on Mobile, Table on Desktop */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Users className="w-6 h-6" />}
            title="No patients found"
            description="Try adjusting your search or filters, or register a new patient."
            action={
              <button type="button" onClick={openAdd} className={btnPrimary}>
                <UserPlus className="w-4 h-4" />
                Add Patient
              </button>
            }
          />
        ) : (
          <>
            {/* Mobile Stacked Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {filtered.map((p) => (
                <div key={p.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => navigate(`/patient/${p.id}`)}
                        className="text-base font-bold text-slate-900 hover:text-teal-700 text-left block truncate"
                      >
                        {p.name}
                      </button>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {p.mrn} · {p.age}y {p.gender} · {p.bloodGroup}
                      </div>
                    </div>
                    <span className="text-xs font-medium text-slate-500 shrink-0">{p.city}</span>
                  </div>
                  <div className="text-xs text-slate-600 space-y-1">
                    <div className="font-mono">{p.phone}</div>
                    {p.chronicConditions !== 'None' && (
                      <div className="text-slate-500 truncate">{p.chronicConditions}</div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => navigate(`/patient/${p.id}`)}
                      className={`${btnSecondary} w-full`}
                    >
                      <Eye className="w-4 h-4" />
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className={`${btnSecondary} w-full`}
                    >
                      <Pencil className="w-4 h-4" />
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 whitespace-nowrap">MRN</th>
                    <th className="py-3 px-4 whitespace-nowrap">Patient</th>
                    <th className="py-3 px-4 whitespace-nowrap">Phone</th>
                    <th className="py-3 px-4 whitespace-nowrap">Blood</th>
                    <th className="py-3 px-4 whitespace-nowrap">City</th>
                    <th className="py-3 px-4 whitespace-nowrap">Conditions</th>
                    <th className="py-3 px-4 whitespace-nowrap">Last Visit</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {p.mrn}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => navigate(`/patient/${p.id}`)}
                          className="font-semibold text-slate-900 hover:text-teal-700 text-left cursor-pointer"
                        >
                          {p.name}
                        </button>
                        <div className="text-xs text-slate-500">
                          {p.age} yrs · {p.gender}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {p.phone}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800 whitespace-nowrap">
                        {p.bloodGroup}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{p.city}</td>
                      <td className="py-3 px-4 text-xs text-slate-600 max-w-[200px] truncate">
                        {p.chronicConditions !== 'None' ? p.chronicConditions : '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {formatShortDate(p.lastVisit)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => navigate(`/patient/${p.id}`)}
                            aria-label={`View ${p.name}`}
                            className="p-2 text-teal-700 hover:bg-teal-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            aria-label={`Edit ${p.name}`}
                            className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {(state.currentUser?.role === 'super_admin' || state.currentUser?.role === 'admin') && (
                            <button
                              type="button"
                              onClick={() => deletePatient(p.id)}
                              aria-label={`Delete ${p.name}`}
                              className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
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
      </div>

      {/* Sticky Mobile Primary Action */}
      <button
        type="button"
        onClick={openAdd}
        className={`${btnPrimary} md:hidden fixed bottom-[76px] right-4 z-20 shadow-lg rounded-full px-5`}
      >
        <UserPlus className="w-4 h-4" />
        Add Patient
      </button>

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Patient · ${editing.mrn}` : 'Register New Patient'}
        subtitle="Enter patient contact and medical baseline details."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <FormField label="Full name" required>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Usman Tariq"
                className={inputClass}
              />
            </FormField>
            <FormField label="Phone number" required>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="0300-1234567"
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <FormField label="Age" required>
              <input
                type="number"
                min={0}
                max={130}
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
                placeholder="32"
                className={inputClass}
              />
            </FormField>
            <FormField label="Gender" required>
              <select
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}
                className={inputClass}
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </FormField>
            <FormField label="Blood group">
              <select
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value as BloodGroup })}
                className={inputClass}
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </FormField>
            <FormField label="City">
              <select
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className={inputClass}
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField label="CNIC (Optional)">
            <input
              type="text"
              value={form.cnic}
              onChange={(e) => setForm({ ...form, cnic: e.target.value })}
              placeholder="35202-1234567-1"
              className={`${inputClass} font-mono`}
            />
          </FormField>

          <div className="grid sm:grid-cols-2 gap-4">
            <FormField label="Known allergies">
              <input
                type="text"
                value={form.allergies}
                onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                placeholder="e.g. Penicillin, Dust, or None"
                className={inputClass}
              />
            </FormField>
            <FormField label="Chronic conditions">
              <input
                type="text"
                value={form.chronicConditions}
                onChange={(e) => setForm({ ...form, chronicConditions: e.target.value })}
                placeholder="e.g. Diabetes, Hypertension, or None"
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className={btnSecondary}>
              Cancel
            </button>
            <button type="submit" className={btnPrimary}>
              {editing ? 'Save Changes' : 'Register Patient'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
