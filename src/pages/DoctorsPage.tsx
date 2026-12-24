import React, { useRef, useState } from 'react';
import { UserPlus, Clock, DoorOpen, Phone, Pencil, Upload, Globe } from 'lucide-react';
import { useStore } from '../store';
import { Doctor } from '../types';
import { formatPKR, todayISO } from '../utils';
import {
  Avatar,
  FormField,
  Modal,
  PageHeader,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../components/UI';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const DoctorsPage: React.FC = () => {
  const { state, addDoctor, updateDoctor, toggleDoctorAvailability, uploadPublicMedia, showToast } =
    useStore();
  const today = todayISO();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<Doctor | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [qualification, setQualification] = useState('MBBS, FCPS');
  const [fee, setFee] = useState('2500');
  const [room, setRoom] = useState('Room 103');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('16:00');
  const [selectedDays, setSelectedDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [showOnWebsite, setShowOnWebsite] = useState(true);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setEditingDoc(null);
    setName('');
    setSpecialty('');
    setQualification('MBBS, FCPS');
    setFee('2500');
    setRoom('Room 103');
    setPhone('');
    setEmail('');
    setStartTime('10:00');
    setEndTime('16:00');
    setSelectedDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
    setBio('');
    setAvatarUrl('');
    setShowOnWebsite(true);
    setFormError('');
  };

  const openAddModal = () => {
    resetForm();
    setModalOpen(true);
  };

  const openEditModal = (doc: Doctor) => {
    setEditingDoc(doc);
    setName(doc.name);
    setSpecialty(doc.specialty);
    setQualification(doc.qualification);
    setFee(String(doc.fee));
    setRoom(doc.room);
    setPhone(doc.phone);
    setEmail(doc.email);
    setStartTime(doc.startTime);
    setEndTime(doc.endTime);
    setSelectedDays([...doc.days]);
    setBio(doc.bio || '');
    setAvatarUrl(doc.avatarUrl || '');
    setShowOnWebsite(doc.showOnWebsite !== false);
    setFormError('');
    setModalOpen(true);
  };

  const toggleDay = (day: string) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingPhoto(true);
    const res = await uploadPublicMedia(file);
    setUploadingPhoto(false);
    if (!res.ok || !res.url) {
      showToast(res.error || 'Could not upload photo.', 'error');
      return;
    }
    setAvatarUrl(res.url);
    showToast('Doctor photo ready — save to apply');
    if (photoInputRef.current) photoInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim() || !specialty.trim() || !phone.trim()) {
      setFormError('Doctor name, specialty, and phone are required.');
      return;
    }
    if (selectedDays.length === 0) {
      setFormError('Select at least one working day.');
      return;
    }
    const payload = {
      name: name.trim().startsWith('Dr.') ? name.trim() : `Dr. ${name.trim()}`,
      specialty: specialty.trim(),
      qualification: qualification.trim() || 'MBBS',
      fee: Number(fee) || 2000,
      room: room.trim() || 'Room 101',
      phone: phone.trim(),
      email: email.trim() || `${name.toLowerCase().replace(/\s+/g, '.')}@medisaas.demo`,
      days: selectedDays,
      startTime,
      endTime,
      bio: bio.trim(),
      avatarUrl,
      showOnWebsite,
    };

    if (editingDoc) {
      setSaving(true);
      const res = await updateDoctor(editingDoc.id, payload);
      setSaving(false);
      if (!res.ok) {
        setFormError(res.error || 'Could not update doctor.');
        return;
      }
    } else {
      addDoctor({
        ...payload,
        available: true,
        maxTokensPerDay: 25,
      });
    }
    resetForm();
    setModalOpen(false);
  };

  const canManage = state.currentUser?.role === 'super_admin' || state.currentUser?.role === 'admin';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Doctors & Schedule"
        description={`${state.doctors.length} specialists · Weekly rotation, public bios, and today's queues`}
        actions={
          canManage ? (
            <button type="button" onClick={openAddModal} className={btnPrimary}>
              <UserPlus className="w-4 h-4" />
              Add Doctor
            </button>
          ) : undefined
        }
      />

      {/* Doctor Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {state.doctors.map((doc) => {
          const docQueue = state.appointments
            .filter((a) => a.doctorId === doc.id && a.date === today && a.status !== 'Cancelled')
            .sort((a, b) => a.tokenNumber - b.tokenNumber);
          const waitingCount = docQueue.filter((a) => a.status === 'Waiting').length;
          const activeToken = docQueue.find((a) => a.status === 'In Consultation');

          return (
            <div key={doc.id} className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <Avatar name={doc.name} src={doc.avatarUrl} size="xl" />
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold text-slate-900 truncate">{doc.name}</h2>
                    <div className="text-sm font-medium text-teal-700">{doc.specialty}</div>
                    <div className="text-xs text-slate-500 mt-0.5 truncate">{doc.qualification}</div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleDoctorAvailability(doc.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap cursor-pointer transition-colors ${
                      doc.available
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                    }`}
                  >
                    {doc.available ? 'Available' : 'Off duty'}
                  </button>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => openEditModal(doc)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      Edit profile
                    </button>
                  )}
                </div>
              </div>

              {doc.bio && (
                <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">{doc.bio}</p>
              )}

              <div className="grid grid-cols-3 gap-3 py-3 border-y border-slate-100 text-xs">
                <div>
                  <div className="text-slate-500">Consultation Fee</div>
                  <div className="font-mono font-bold text-slate-900 text-sm mt-0.5 tabular-nums">
                    {formatPKR(doc.fee)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Timing
                  </div>
                  <div className="font-mono font-semibold text-slate-800 mt-0.5">
                    {doc.startTime}–{doc.endTime}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 flex items-center gap-1">
                    <DoorOpen className="w-3 h-3" /> Room
                  </div>
                  <div className="font-semibold text-slate-800 mt-0.5">{doc.room}</div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>Days: <strong className="text-slate-800">{doc.days.join(', ')}</strong></span>
                <div className="flex items-center gap-3">
                  {doc.showOnWebsite !== false && (
                    <span className="inline-flex items-center gap-1 text-teal-700 font-semibold">
                      <Globe className="w-3 h-3" /> Public site
                    </span>
                  )}
                  <span className="font-mono flex items-center gap-1 text-slate-500">
                    <Phone className="w-3 h-3" /> {doc.phone}
                  </span>
                </div>
              </div>

              {/* Today's Queue Snapshot */}
              <div className="bg-slate-50 rounded-lg p-3.5 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800">Today's Token Queue</span>
                  <span className="font-mono tabular-nums text-slate-600">
                    {docQueue.length} total · {waitingCount} waiting
                  </span>
                </div>
                {docQueue.length === 0 ? (
                  <p className="text-slate-500">No tokens booked for today.</p>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    {activeToken && (
                      <span className="font-mono font-semibold text-teal-800 bg-teal-100/80 px-2 py-1 rounded">
                        In room: #{activeToken.tokenNumber} {activeToken.patientName}
                      </span>
                    )}
                    {docQueue
                      .filter((a) => a.status === 'Waiting')
                      .slice(0, 3)
                      .map((apt) => (
                        <span
                          key={apt.id}
                          className="font-mono text-slate-700 bg-white border border-slate-200 px-2 py-1 rounded"
                        >
                          #{apt.tokenNumber} {apt.patientName.split(' ')[0]}
                        </span>
                      ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Weekly Schedule Grid */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">Weekly Schedule Grid</h2>
          <p className="text-xs text-slate-500 mt-0.5">Standard OPD shifts by day of the week</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                <th className="py-3 px-4 whitespace-nowrap">Doctor</th>
                {DAYS.map((day) => (
                  <th key={day} className="py-3 px-3 text-center whitespace-nowrap">
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.doctors.map((doc) => (
                <tr key={doc.id}>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-semibold text-slate-900 text-sm">{doc.name}</div>
                    <div className="text-slate-500">{doc.room}</div>
                  </td>
                  {DAYS.map((day) => {
                    const works = doc.days.includes(day);
                    return (
                      <td key={day} className="py-3 px-2 text-center whitespace-nowrap">
                        {works ? (
                          <span className="inline-block px-2 py-1 rounded bg-teal-50 text-teal-800 font-mono font-medium">
                            {doc.startTime}–{doc.endTime}
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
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

      {/* Add / Edit Doctor Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          resetForm();
        }}
        title={editingDoc ? `Edit ${editingDoc.name}` : 'Add New Doctor'}
        subtitle="Changes sync automatically to your public Pro clinic website."
        size="lg"
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {formError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {formError}
            </div>
          )}

          {/* Photo upload */}
          <div className="flex items-center gap-4 pb-3 border-b border-slate-100">
            <Avatar name={name || 'Dr'} src={avatarUrl} size="xl" />
            <div className="space-y-1.5">
              <div className="text-sm font-semibold text-slate-900">Doctor Photo (public website)</div>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handlePhotoUpload(e.target.files?.[0])}
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => photoInputRef.current?.click()}
                  className={btnSecondary}
                >
                  <Upload className="w-4 h-4" />
                  {uploadingPhoto ? 'Uploading...' : avatarUrl ? 'Change Photo' : 'Upload Photo'}
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl('')}
                    className="text-xs font-semibold text-rose-600 cursor-pointer px-2"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <FormField label="Doctor name" required>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Dr. Kamran Siddiqui"
                className={inputClass}
              />
            </FormField>
            <FormField label="Specialty" required>
              <input
                type="text"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                placeholder="e.g. Orthopedic Surgeon"
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <FormField label="Qualification">
              <input
                type="text"
                value={qualification}
                onChange={(e) => setQualification(e.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField label="Fee (PKR)">
              <input
                type="number"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </FormField>
            <FormField label="Room">
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <FormField label="Phone" required>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0300-1234567"
                className={inputClass}
              />
            </FormField>
            <FormField label="Email">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@clinic.pk"
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Start time">
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField label="End time">
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-700">Working days</label>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((d) => {
                const active = selectedDays.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                      active
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </div>

          <FormField label="Public Bio (shown on clinic website)">
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Short summary of experience, conditions treated, and languages..."
              className={inputClass}
            />
          </FormField>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={showOnWebsite}
              onChange={(e) => setShowOnWebsite(e.target.checked)}
              className="w-4 h-4 accent-teal-700"
            />
            Show this doctor on the public clinic website & AI Booking Assistant
          </label>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => {
                setModalOpen(false);
                resetForm();
              }}
              className={btnSecondary}
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              {saving ? 'Saving...' : editingDoc ? 'Save Changes' : 'Add Doctor'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

