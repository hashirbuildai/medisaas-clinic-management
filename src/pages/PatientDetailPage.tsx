import React, { useState, useMemo } from 'react';
import {
  ArrowLeft,
  Plus,
  HeartPulse,
  Pill,
  CalendarClock,
  Trash2,
  CalendarCheck2,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { useStore } from '../store';
import { navigate, softwarePath } from '../router';
import { formatPKR, formatShortDate, todayISO } from '../utils';
import {
  AppointmentStatusBadge,
  EmptyState,
  FormField,
  Modal,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../components/UI';
import { PrescriptionItem } from '../types';
import { PatientDocuments } from '../components/PatientDocuments';

export const PatientDetailPage: React.FC<{ patientId: string }> = ({ patientId }) => {
  const { state, addPrescription, addVital } = useStore();
  const patient = state.patients.find((p) => p.id === patientId);
  const activeSlug = state.currentUser?.clinicSlug || state.settings.slug || '';

  const [rxModalOpen, setRxModalOpen] = useState(false);
  const [vitalModalOpen, setVitalModalOpen] = useState(false);

  // Prescription form
  const defaultDoctorId = state.currentUser?.doctorId || state.doctors[0]?.id || '';
  const [rxDoctorId, setRxDoctorId] = useState(defaultDoctorId);
  const [diagnosis, setDiagnosis] = useState('');
  const [rxNotes, setRxNotes] = useState('');
  const [rxItems, setRxItems] = useState<PrescriptionItem[]>([
    { medicine: '', dosage: '1-0-1', duration: '7 days', instructions: 'After meals' },
  ]);
  const [rxError, setRxError] = useState('');

  // Vitals form
  const [bp, setBp] = useState('120/80');
  const [pulse, setPulse] = useState('76');
  const [temperature, setTemperature] = useState('98.4°F');
  const [weight, setWeight] = useState('');
  const [spo2, setSpo2] = useState('98');
  const [vitalError, setVitalError] = useState('');

  const visits = useMemo(
    () =>
      state.appointments
        .filter((a) => a.patientId === patientId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.appointments, patientId]
  );

  const prescriptions = useMemo(
    () =>
      state.prescriptions
        .filter((rx) => rx.patientId === patientId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.prescriptions, patientId]
  );

  const vitals = useMemo(
    () =>
      state.vitals
        .filter((v) => v.patientId === patientId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.vitals, patientId]
  );

  const treatmentReports = useMemo(
    () =>
      state.inboxMessages
        .filter((m) => m.patientId === patientId && m.messageType === 'Treatment Schedule Report')
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
    [state.inboxMessages, patientId]
  );

  if (!patient) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8">
        <EmptyState
          icon={<ArrowLeft className="w-6 h-6" />}
          title="Patient record not found"
          description="This patient may have been removed or the link is invalid."
          action={
            <button
              type="button"
              onClick={() => navigate(softwarePath(activeSlug, '/patients'))}
              className={btnPrimary}
            >
              Back to Patients
            </button>
          }
        />
      </div>
    );
  }

  const handleAddRxRow = () => {
    setRxItems((prev) => [
      ...prev,
      { medicine: '', dosage: '1-0-0', duration: '7 days', instructions: '' },
    ]);
  };

  const handleRemoveRxRow = (idx: number) => {
    setRxItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSavePrescription = (e: React.FormEvent) => {
    e.preventDefault();
    setRxError('');
    const validItems = rxItems.filter((item) => item.medicine.trim());
    if (!diagnosis.trim()) {
      setRxError('Please enter a diagnosis.');
      return;
    }
    if (validItems.length === 0) {
      setRxError('Add at least one medicine.');
      return;
    }
    const doctor = state.doctors.find((d) => d.id === rxDoctorId) || state.doctors[0];
    if (!doctor) {
      setRxError('Please select a doctor.');
      return;
    }
    addPrescription({
      patientId: patient.id,
      doctorId: doctor.id,
      doctorName: doctor.name,
      date: todayISO(),
      diagnosis: diagnosis.trim(),
      notes: rxNotes.trim(),
      items: validItems,
    });
    setDiagnosis('');
    setRxNotes('');
    setRxItems([{ medicine: '', dosage: '1-0-1', duration: '7 days', instructions: 'After meals' }]);
    setRxModalOpen(false);
  };

  const handleSaveVital = (e: React.FormEvent) => {
    e.preventDefault();
    setVitalError('');
    if (!bp.trim() || !weight.trim()) {
      setVitalError('Blood pressure and weight are required.');
      return;
    }
    addVital({
      patientId: patient.id,
      date: todayISO(),
      bp: bp.trim(),
      pulse: Number(pulse) || 76,
      temperature: temperature.trim() || '98.4°F',
      weight: weight.trim(),
      spo2: Number(spo2) || 98,
      recordedBy: state.currentUser?.name || 'Clinic Staff',
    });
    setWeight('');
    setVitalModalOpen(false);
  };

  const latestVital = vitals[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(softwarePath(activeSlug, '/patients'))}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Patients
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setVitalModalOpen(true)} className={btnSecondary}>
            <HeartPulse className="w-4 h-4" />
            Record Vitals
          </button>
          <button type="button" onClick={() => setRxModalOpen(true)} className={btnPrimary}>
            <Plus className="w-4 h-4" />
            Add Prescription
          </button>
        </div>
      </div>

      {/* Patient Summary Card */}
      <section className="bg-white rounded-xl border border-slate-200 p-6">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-mono text-slate-500">
              <span>{patient.mrn}</span>
              <span aria-hidden="true">·</span>
              <span>Registered {formatShortDate(patient.createdAt)}</span>
              {patient.cnic && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>CNIC {patient.cnic}</span>
                </>
              )}
            </div>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">{patient.name}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
              <span>{patient.age} years, {patient.gender}</span>
              <span aria-hidden="true">·</span>
              <span>Blood {patient.bloodGroup}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-xs">{patient.phone}</span>
              <span aria-hidden="true">·</span>
              <span>{patient.city}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:min-w-[280px] text-sm">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500">Allergies</div>
              <div className="font-semibold text-rose-700 mt-0.5">{patient.allergies || 'None'}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
              <div className="text-xs text-slate-500">Chronic conditions</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {patient.chronicConditions || 'None'}
              </div>
            </div>
          </div>
        </div>

        {/* Latest Vitals Strip */}
        <div className="mt-6 pt-5 border-t border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">Latest Vitals</h2>
            {latestVital && (
              <span className="text-xs text-slate-500">
                {formatShortDate(latestVital.date)} · {latestVital.recordedBy}
              </span>
            )}
          </div>
          {latestVital ? (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-sm">
              <div className="p-3 rounded-lg bg-slate-50">
                <div className="text-xs text-slate-500">Blood Pressure</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {latestVital.bp}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50">
                <div className="text-xs text-slate-500">Pulse</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {latestVital.pulse} bpm
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50">
                <div className="text-xs text-slate-500">Temperature</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {latestVital.temperature}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50">
                <div className="text-xs text-slate-500">Weight</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {latestVital.weight}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50">
                <div className="text-xs text-slate-500">SpO2</div>
                <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {latestVital.spo2}%
                </div>
              </div>
            </div>
          ) : (
            <div className="text-sm text-slate-500">No vitals recorded yet for this patient.</div>
          )}
        </div>
      </section>

      {/* Two Column History: Prescriptions + Visits */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-white rounded-xl border border-slate-200">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Prescription History</h2>
            <span className="text-xs text-slate-500">{prescriptions.length} records</span>
          </div>
          {prescriptions.length === 0 ? (
            <EmptyState
              icon={<Pill className="w-6 h-6" />}
              title="No prescriptions yet"
              description="Create the first prescription with medicines, dosages, and duration."
              action={
                <button type="button" onClick={() => setRxModalOpen(true)} className={btnSecondary}>
                  Add Prescription
                </button>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {prescriptions.map((rx) => (
                <div key={rx.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900">{rx.diagnosis}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {rx.doctorName} · {formatShortDate(rx.date)}
                      </div>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-1.5 pr-3 font-semibold">Medicine</th>
                          <th className="py-1.5 px-2 font-semibold">Dosage</th>
                          <th className="py-1.5 px-2 font-semibold">Duration</th>
                          <th className="py-1.5 pl-2 font-semibold">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-800">
                        {rx.items.map((item, idx) => (
                          <tr key={idx}>
                            <td className="py-2 pr-3 font-semibold">{item.medicine}</td>
                            <td className="py-2 px-2 font-mono">{item.dosage}</td>
                            <td className="py-2 px-2">{item.duration}</td>
                            <td className="py-2 pl-2 text-slate-500">{item.instructions || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {rx.notes && (
                    <p className="text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2">
                      {rx.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-xl border border-slate-200">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h2 className="text-base font-bold text-slate-900">Visit History</h2>
              <span className="text-xs text-slate-500">{visits.length} visits</span>
            </div>
            {visits.length === 0 ? (
              <EmptyState
                icon={<CalendarClock className="w-6 h-6" />}
                title="No visits recorded"
                description="Booked appointments will appear in this timeline."
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {visits.map((v) => (
                  <div key={v.id} className="px-5 py-3.5 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">{v.reason}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {formatShortDate(v.date)} · {v.time} · Token #{v.tokenNumber} · {v.doctorName}
                      </div>
                      {v.advanceRequired && (
                        <div className="mt-1">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ${
                              v.paymentStatus === 'advance_verified'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : v.paymentStatus === 'advance_rejected'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {v.paymentStatus === 'advance_verified'
                              ? `Advance Verified (${formatPKR(Number(v.advanceAmount || 0))})`
                              : v.paymentStatus === 'advance_rejected'
                                ? `Advance Rejected (${formatPKR(Number(v.advanceAmount || 0))})`
                                : `Advance Pending (${formatPKR(Number(v.advanceAmount || 0))})`}
                          </span>
                        </div>
                      )}
                    </div>
                    <AppointmentStatusBadge status={v.status} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {vitals.length > 1 && (
            <div className="bg-white rounded-xl border border-slate-200">
              <div className="px-5 py-4 border-b border-slate-100">
                <h2 className="text-base font-bold text-slate-900">Vitals Log</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 bg-slate-50/70">
                      <th className="py-2 px-4">Date</th>
                      <th className="py-2 px-2">BP</th>
                      <th className="py-2 px-2">Pulse</th>
                      <th className="py-2 px-2">Wt</th>
                      <th className="py-2 px-3">SpO2</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {vitals.map((v) => (
                      <tr key={v.id}>
                        <td className="py-2.5 px-4 font-sans text-slate-700">{formatShortDate(v.date)}</td>
                        <td className="py-2.5 px-2">{v.bp}</td>
                        <td className="py-2.5 px-2">{v.pulse}</td>
                        <td className="py-2.5 px-2">{v.weight}</td>
                        <td className="py-2.5 px-3">{v.spo2}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Treatment Schedule Reports */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <CalendarCheck2 className="w-5 h-5 text-teal-700" />
            <div>
              <h2 className="text-base font-bold text-slate-900">Treatment Schedule Reports</h2>
              <p className="text-xs text-slate-500">
                Multi-visit clinical plans sent by doctors to front desk administration.
              </p>
            </div>
          </div>
          {state.currentUser?.role !== 'nurse' && (
            <button
              type="button"
              onClick={() => navigate(softwarePath(activeSlug, '/inbox'))}
              className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              Open Inbox
            </button>
          )}
        </div>

        {treatmentReports.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            No treatment schedule reports logged for this patient yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {treatmentReports.map((rpt) => (
              <div key={rpt.id} className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900">{rpt.subject}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {rpt.doctorName || rpt.senderName} · {formatShortDate(rpt.createdAt)}
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded border border-teal-200 bg-teal-50 text-teal-800 text-xs font-semibold">
                    {rpt.status}
                  </span>
                </div>
                {(rpt.diagnosis || rpt.treatmentPlan) && (
                  <div className="grid sm:grid-cols-2 gap-3 rounded-lg bg-slate-50 border border-slate-200/80 p-3 text-xs">
                    <div>
                      <span className="font-semibold text-slate-500">Diagnosis: </span>
                      <span className="font-semibold text-slate-900">{rpt.diagnosis || '—'}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-500">Plan: </span>
                      <span className="text-slate-700">{rpt.treatmentPlan || '—'}</span>
                    </div>
                  </div>
                )}
                {rpt.visits.length > 0 && (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {rpt.visits.map((v, idx) => (
                      <div
                        key={v.id || idx}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">
                            Visit {idx + 1}: {v.reason}
                          </div>
                          <div className="text-slate-500 mt-0.5 tabular-nums">
                            {formatShortDate(v.bookedDate || v.date)} · {v.bookedTime || v.time}
                          </div>
                        </div>
                        {v.bookedAppointmentId ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-mono font-semibold shrink-0">
                            <CheckCircle2 className="w-3 h-3" />#{v.bookedToken}
                          </span>
                        ) : v.skipped ? (
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold shrink-0">
                            Skipped
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold shrink-0">
                            <Clock className="w-3 h-3" />
                            Pending
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Patient Documents & Files */}
      <PatientDocuments patientId={patient.id} patientName={patient.name} />

      {/* Add Prescription Modal */}
      <Modal
        open={rxModalOpen}
        onClose={() => setRxModalOpen(false)}
        title={`New Prescription · ${patient.name}`}
        subtitle="Add diagnosis and prescribed medicines."
        size="lg"
      >
        <form onSubmit={handleSavePrescription} className="space-y-4">
          {rxError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {rxError}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <FormField label="Doctor" required>
              <select
                value={rxDoctorId}
                onChange={(e) => setRxDoctorId(e.target.value)}
                className={inputClass}
              >
                {state.doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.specialty})
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Diagnosis" required>
              <input
                type="text"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="e.g. Acute Viral Fever"
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-slate-700">Medicines</label>
              <button
                type="button"
                onClick={handleAddRxRow}
                className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                + Add medicine row
              </button>
            </div>
            <div className="space-y-2.5">
              {rxItems.map((item, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200"
                >
                  <input
                    type="text"
                    placeholder="Medicine name"
                    value={item.medicine}
                    onChange={(e) =>
                      setRxItems((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, medicine: e.target.value } : row))
                      )
                    }
                    className={`${inputClass} sm:col-span-4`}
                  />
                  <input
                    type="text"
                    placeholder="Dosage (1-0-1)"
                    value={item.dosage}
                    onChange={(e) =>
                      setRxItems((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, dosage: e.target.value } : row))
                      )
                    }
                    className={`${inputClass} sm:col-span-2 font-mono`}
                  />
                  <input
                    type="text"
                    placeholder="Duration"
                    value={item.duration}
                    onChange={(e) =>
                      setRxItems((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, duration: e.target.value } : row))
                      )
                    }
                    className={`${inputClass} sm:col-span-2`}
                  />
                  <input
                    type="text"
                    placeholder="Instructions"
                    value={item.instructions || ''}
                    onChange={(e) =>
                      setRxItems((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, instructions: e.target.value } : row
                        )
                      )
                    }
                    className={`${inputClass} sm:col-span-3`}
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveRxRow(idx)}
                    disabled={rxItems.length === 1}
                    aria-label="Remove medicine"
                    className="sm:col-span-1 flex items-center justify-center p-2 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <FormField label="Doctor advice / follow-up notes">
            <textarea
              rows={2}
              value={rxNotes}
              onChange={(e) => setRxNotes(e.target.value)}
              placeholder="Diet advice, rest, or follow-up date..."
              className={inputClass}
            />
          </FormField>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setRxModalOpen(false)} className={btnSecondary}>
              Cancel
            </button>
            <button type="submit" className={btnPrimary}>
              Save Prescription
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Vitals Modal */}
      <Modal
        open={vitalModalOpen}
        onClose={() => setVitalModalOpen(false)}
        title={`Record Vitals · ${patient.name}`}
        size="md"
      >
        <form onSubmit={handleSaveVital} className="space-y-4">
          {vitalError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {vitalError}
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Blood Pressure (mmHg)" required>
              <input
                type="text"
                value={bp}
                onChange={(e) => setBp(e.target.value)}
                placeholder="120/80"
                className={`${inputClass} font-mono`}
              />
            </FormField>
            <FormField label="Pulse (bpm)">
              <input
                type="number"
                value={pulse}
                onChange={(e) => setPulse(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </FormField>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <FormField label="Temp">
              <input
                type="text"
                value={temperature}
                onChange={(e) => setTemperature(e.target.value)}
                placeholder="98.6°F"
                className={`${inputClass} font-mono`}
              />
            </FormField>
            <FormField label="Weight" required>
              <input
                type="text"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder="72 kg"
                className={`${inputClass} font-mono`}
              />
            </FormField>
            <FormField label="SpO2 (%)">
              <input
                type="number"
                value={spo2}
                onChange={(e) => setSpo2(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </FormField>
          </div>
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setVitalModalOpen(false)} className={btnSecondary}>
              Cancel
            </button>
            <button type="submit" className={btnPrimary}>
              Save Vitals
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
