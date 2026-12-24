import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  Receipt,
  Plus,
  Search,
  Printer,
  CheckCircle2,
  Trash2,
  X,
  CalendarClock,
  AlertTriangle,
  Wallet,
} from 'lucide-react';
import { useStore } from '../store';
import { navigate, softwarePath, useHashRoute } from '../router';
import { Bill, BillItemCategory, BillStatus, PaymentMethod, UnpaidBooking } from '../types';
import { formatPKR, formatShortDate, todayISO } from '../utils';
import {
  BillStatusBadge,
  EmptyState,
  FormField,
  Modal,
  PageHeader,
  btnPrimary,
  btnSecondary,
  inputClass,
} from '../components/UI';

const CATEGORIES: BillItemCategory[] = ['Consultation', 'Lab', 'Medicine', 'Procedure'];
const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'JazzCash', 'EasyPaisa', 'Card', 'Bank Transfer'];

interface DraftItem {
  category: BillItemCategory;
  description: string;
  qty: number;
  unitPrice: number;
}

export const BillingPage: React.FC = () => {
  const {
    state,
    fetchUnpaidBookings,
    createBill,
    payBillBalance,
    markBillPaid,
  } = useStore();
  const route = useHashRoute();
  const activeSlug = route.clinicSlug || state.currentUser?.clinicSlug || state.settings.slug || '';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | BillStatus>('All');
  const [createOpen, setCreateOpen] = useState(false);
  const [receiptBill, setReceiptBill] = useState<Bill | null>(null);

  // Create Bill from Unpaid Bookings flow
  const [patientSearch, setPatientSearch] = useState('');
  const [patientId, setPatientId] = useState(state.patients[0]?.id || '');
  const [unpaidBookings, setUnpaidBookings] = useState<UnpaidBooking[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<UnpaidBooking | null>(null);
  const [manualWalkIn, setManualWalkIn] = useState(false);

  const [doctorId, setDoctorId] = useState(state.doctors[0]?.id || '');
  const [billDate, setBillDate] = useState(todayISO());
  const [items, setItems] = useState<DraftItem[]>([
    { category: 'Consultation', description: 'OPD Consultation', qty: 1, unitPrice: 2000 },
  ]);
  const [extraItems, setExtraItems] = useState<DraftItem[]>([]);
  const [discount, setDiscount] = useState('0');
  const [receivedNow, setReceivedNow] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const applyBookingSelection = useCallback(
    (booking: UnpaidBooking | null) => {
      setSelectedBooking(booking);
      setFormError('');
      if (!booking) return;

      setManualWalkIn(false);
      setDoctorId(booking.doctorId);
      setBillDate(booking.date || todayISO());
      setNotes(booking.reason ? `Booking Token #${booking.tokenNumber} · ${booking.reason}` : '');

      if (booking.existingBill) {
        setDiscount(String(booking.existingBill.discount || 0));
        setExtraItems([]);
        setPaymentMethod(booking.existingBill.paymentMethod || 'Cash');
        setReceivedNow(String(Math.max(0, booking.remainingDue)));
      } else {
        const seededItems: DraftItem[] =
          booking.suggestedItems.length > 0
            ? booking.suggestedItems.map((it) => ({ ...it }))
            : [
                {
                  category: 'Consultation',
                  description: `${booking.doctorName} Consultation`,
                  qty: 1,
                  unitPrice: booking.totalFee,
                },
              ];
        setItems(seededItems);
        setExtraItems([]);
        setDiscount('0');
        setPaymentMethod('Cash');
        setReceivedNow(String(Math.max(0, booking.remainingDue)));
      }
    },
    []
  );

  const loadBookingsForPatient = useCallback(
    async (targetPatientId: string, preferredAptId?: string) => {
      if (!targetPatientId) {
        setUnpaidBookings([]);
        setSelectedBooking(null);
        return;
      }
      setBookingsLoading(true);
      try {
        const list = await fetchUnpaidBookings(targetPatientId);
        setUnpaidBookings(list);
        const match = preferredAptId
          ? list.find((b) => b.appointmentId === preferredAptId) || list[0] || null
          : list[0] || null;
        if (match) {
          applyBookingSelection(match);
        } else {
          setSelectedBooking(null);
        }
      } finally {
        setBookingsLoading(false);
      }
    },
    [fetchUnpaidBookings, applyBookingSelection]
  );

  const openCreateModal = useCallback(
    async (prePatientId?: string, preAppointmentId?: string) => {
      const targetPatId = prePatientId || state.patients[0]?.id || '';
      setFormError('');
      setPatientSearch('');
      setPatientId(targetPatId);
      setManualWalkIn(false);
      setSelectedBooking(null);
      setExtraItems([]);
      setDiscount('0');
      const fallbackFee = state.doctors[0]?.fee || 2000;
      setItems([{ category: 'Consultation', description: 'OPD Consultation', qty: 1, unitPrice: fallbackFee }]);
      setReceivedNow(String(fallbackFee));
      setDoctorId(state.doctors[0]?.id || '');
      setBillDate(todayISO());
      setPaymentMethod('Cash');
      setNotes('');
      setCreateOpen(true);

      if (targetPatId) {
        await loadBookingsForPatient(targetPatId, preAppointmentId);
      }
    },
    [state.patients, state.doctors, loadBookingsForPatient]
  );

  // Handle deep-link from Appointments ("Create Bill" button): /billing?patientId=...&appointmentId=...
  const handledDeepLinkRef = useRef<string | null>(null);
  useEffect(() => {
    const qPat = route.query.patientId;
    const qApt = route.query.appointmentId;
    const key = qPat || qApt ? `${qPat || ''}|${qApt || ''}` : null;
    if (!key) {
      handledDeepLinkRef.current = null;
      return;
    }
    if (handledDeepLinkRef.current === key) return;
    handledDeepLinkRef.current = key;
    const resolvedPat =
      qPat || state.appointments.find((a) => a.id === qApt)?.patientId || state.patients[0]?.id;
    void openCreateModal(resolvedPat, qApt);
  }, [route.query.patientId, route.query.appointmentId, state.appointments, state.patients, openCreateModal]);

  const handleCloseCreateModal = () => {
    setCreateOpen(false);
    if (route.query.patientId || route.query.appointmentId) {
      navigate(softwarePath(activeSlug, '/billing'));
    }
  };

  const handlePatientSelect = async (nextPatientId: string) => {
    setPatientId(nextPatientId);
    setSelectedBooking(null);
    setManualWalkIn(false);
    await loadBookingsForPatient(nextPatientId);
  };

  const filteredModalPatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase();
    if (!q) return state.patients;
    return state.patients.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.mrn.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q)
    );
  }, [state.patients, patientSearch]);

  const existingBillRecord = useMemo(() => {
    if (!selectedBooking?.existingBill) return null;
    return state.bills.find((b) => b.id === selectedBooking.existingBill!.id) || null;
  }, [selectedBooking, state.bills]);

  const discountNum = Math.max(0, Number(discount) || 0);
  const taxPct = existingBillRecord
    ? Number(existingBillRecord.taxPercent || 0)
    : Math.max(0, Number(state.settings.taxPercent) || 0);

  const billingCalc = useMemo(() => {
    if (selectedBooking?.existingBill) {
      const baseItems = existingBillRecord?.items || selectedBooking.suggestedItems;
      const baseSubtotal = baseItems.reduce(
        (s, it) => s + Number(it.qty || 0) * Number(it.unitPrice || 0),
        0
      );
      const extraSubtotal = extraItems.reduce(
        (s, it) => s + Number(it.qty || 0) * Number(it.unitPrice || 0),
        0
      );
      const subtotal = baseSubtotal + extraSubtotal;
      const afterDiscount = Math.max(0, subtotal - discountNum);
      const taxAmount = Math.round((afterDiscount * taxPct) / 100);
      const netTotal = afterDiscount + taxAmount;
      const paidPreviously = Number(selectedBooking.existingBill.paidAmount || 0);
      const advancePaid = Number(selectedBooking.existingBill.advancePaid || selectedBooking.advancePaid || 0);
      const received = Math.max(0, Number(receivedNow) || 0);
      const balanceAfter = Math.max(0, netTotal - Math.min(netTotal, paidPreviously + received));
      return {
        subtotal,
        taxAmount,
        netTotal,
        advancePaid,
        paidPreviously,
        balanceAfter,
      };
    }

    const subtotal = items.reduce(
      (s, item) => s + Number(item.qty || 0) * Number(item.unitPrice || 0),
      0
    );
    const afterDiscount = Math.max(0, subtotal - discountNum);
    const taxAmount = Math.round((afterDiscount * taxPct) / 100);
    const netTotal = afterDiscount + taxAmount;
    const advancePaid = selectedBooking ? Math.max(0, Number(selectedBooking.advancePaid || 0)) : 0;
    const received = Math.max(0, Number(receivedNow) || 0);
    const totalPaid = Math.min(netTotal, advancePaid + received);
    const balanceAfter = Math.max(0, netTotal - totalPaid);
    return {
      subtotal,
      taxAmount,
      netTotal,
      advancePaid,
      paidPreviously: advancePaid,
      balanceAfter,
    };
  }, [selectedBooking, existingBillRecord, extraItems, items, discountNum, taxPct, receivedNow]);

  const summary = useMemo(() => {
    const collected = state.bills.reduce((s, b) => s + b.paidAmount, 0);
    const pending = state.bills.reduce((s, b) => s + Math.max(0, b.totalAmount - b.paidAmount), 0);
    const pendingCount = state.bills.filter((b) => b.status !== 'Paid').length;
    return { collected, pending, pendingCount };
  }, [state.bills]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.bills.filter((b) => {
      const matchQuery =
        !q ||
        b.receiptNo.toLowerCase().includes(q) ||
        b.patientName.toLowerCase().includes(q) ||
        b.doctorName.toLowerCase().includes(q) ||
        (b.bookingToken ? `#${b.bookingToken}`.includes(q) : false);
      const matchStatus = statusFilter === 'All' || b.status === statusFilter;
      return matchQuery && matchStatus;
    });
  }, [state.bills, search, statusFilter]);

  const handleDoctorChange = (id: string) => {
    setDoctorId(id);
    const doc = state.doctors.find((d) => d.id === id);
    if (doc && items.length > 0 && items[0].category === 'Consultation') {
      const updated = items.map((row, i) => (i === 0 ? { ...row, unitPrice: doc.fee } : row));
      setItems(updated);
      const nextSub = updated.reduce((s, r) => s + r.qty * r.unitPrice, 0);
      setReceivedNow(String(Math.max(0, nextSub - discountNum)));
    }
  };

  const handleSubmitBill = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!patientId) {
      setFormError('Select a patient first.');
      return;
    }

    if (!selectedBooking && !manualWalkIn) {
      setFormError(
        unpaidBookings.length > 0
          ? 'Select an unpaid booking above or switch to manual walk-in billing.'
          : 'This patient has no unpaid bookings. Choose manual walk-in bill to continue without a booking.'
      );
      return;
    }

    // Existing open bill on booking -> record balance payment (prevent duplicate bill creation)
    if (selectedBooking?.existingBill) {
      const validExtra = extraItems.filter((i) => i.description.trim() && i.unitPrice >= 0 && i.qty > 0);
      setSaving(true);
      try {
        const res = await payBillBalance(selectedBooking.existingBill.id, {
          amountReceived: Math.max(0, Number(receivedNow) || 0),
          additionalItems: validExtra,
          discount: discountNum,
          paymentMethod,
          notes: notes.trim() || undefined,
        });
        if (!res.ok || !res.bill) {
          setFormError(res.error || 'Could not record balance payment.');
          return;
        }
        handleCloseCreateModal();
        setReceiptBill(res.bill);
      } finally {
        setSaving(false);
      }
      return;
    }

    const validItems = items.filter((i) => i.description.trim() && i.unitPrice >= 0 && i.qty > 0);
    if (!doctorId) {
      setFormError('Select a consulting doctor.');
      return;
    }
    if (validItems.length === 0) {
      setFormError('Add at least one valid line item.');
      return;
    }

    const advancePaid = selectedBooking ? Math.max(0, Number(selectedBooking.advancePaid || 0)) : 0;
    const receivedVal = Math.max(0, Number(receivedNow) || 0);

    setSaving(true);
    try {
      const res = await createBill({
        patientId,
        doctorId,
        date: billDate,
        items: validItems,
        discount: discountNum,
        taxPercent: taxPct,
        paidAmount: advancePaid + receivedVal,
        amountReceivedNow: receivedVal,
        appointmentId: selectedBooking?.appointmentId,
        advancePaid,
        paymentMethod,
        notes: notes.trim(),
      });
      if (!res.ok || !res.bill) {
        setFormError(res.error || 'Could not create bill.');
        if (res.existingBillId && selectedBooking) {
          await loadBookingsForPatient(patientId, selectedBooking.appointmentId);
        }
        return;
      }
      handleCloseCreateModal();
      setReceiptBill(res.bill);
    } finally {
      setSaving(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const linkedAppointmentForReceipt = useMemo(() => {
    if (!receiptBill?.appointmentId) return null;
    return state.appointments.find((a) => a.id === receiptBill.appointmentId) || null;
  }, [receiptBill, state.appointments]);

  return (
    <div className="space-y-6">
      <div className={receiptBill ? 'no-print space-y-6' : 'space-y-6'}>
        <PageHeader
          title={state.currentUser?.role === 'doctor' ? 'My Income & Receipts' : 'Billing & Receipts'}
          description={
            state.currentUser?.role === 'doctor'
              ? 'Receipts and payments linked strictly to your consultations.'
              : 'Create bills directly from unpaid patient bookings, record advance credits, and print receipts.'
          }
          actions={
            <button type="button" onClick={() => void openCreateModal()} className={btnPrimary}>
              <Plus className="w-4 h-4" />
              Create Bill
            </button>
          }
        />

        {/* Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-sm font-medium text-slate-500">
              {state.currentUser?.role === 'doctor' ? 'My Total Collected' : 'Total Collected'}
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1.5">
              {formatPKR(summary.collected)}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-sm font-medium text-slate-500">
              {state.currentUser?.role === 'doctor' ? 'My Pending Payments' : 'Pending Payments'}
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-rose-700 mt-1.5">
              {formatPKR(summary.pending)}
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-sm font-medium text-slate-500">Unpaid / Partial Bills</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
              {summary.pendingCount}
            </div>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by receipt no, patient, doctor, or token (#5)..."
              className={`${inputClass} pl-9`}
            />
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
            {(['All', 'Paid', 'Partial', 'Pending'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Receipts: Stacked Cards on Mobile, Table on Desktop */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          {filtered.length === 0 ? (
            <EmptyState
              icon={<Receipt className="w-6 h-6" />}
              title="No receipts found"
              description="Adjust your filters or generate a bill from an unpaid booking."
              action={
                <button type="button" onClick={() => void openCreateModal()} className={btnPrimary}>
                  Create Bill
                </button>
              }
            />
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {filtered.map((b) => {
                  const balance = Math.max(0, b.totalAmount - b.paidAmount);
                  return (
                    <div key={b.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-base font-bold text-slate-900 truncate">{b.patientName}</div>
                          <div className="text-xs font-mono text-slate-500 mt-0.5">
                            {b.receiptNo} · {formatShortDate(b.date)}
                          </div>
                          {(b.bookingToken || b.appointmentId) && (
                            <div className="text-[11px] font-semibold text-teal-700 mt-1">
                              {b.bookingToken ? `Token #${b.bookingToken}` : 'Linked Booking'}
                              {b.bookingDate ? ` · ${formatShortDate(b.bookingDate)}` : ''}
                            </div>
                          )}
                        </div>
                        <BillStatusBadge status={b.status} />
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <div>
                          <span className="font-mono font-bold text-slate-900 tabular-nums">
                            {formatPKR(b.totalAmount)}
                          </span>
                          {Number(b.advancePaid || 0) > 0 && (
                            <div className="text-[11px] font-medium text-emerald-700 mt-0.5">
                              Advance Paid: {formatPKR(Number(b.advancePaid || 0))}
                            </div>
                          )}
                        </div>
                        <span className="text-xs text-slate-500">
                          {balance > 0
                            ? `${Number(b.advancePaid || 0) > 0 ? 'Clinic Due' : 'Due'} ${formatPKR(balance)}`
                            : b.paymentMethod}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {b.status !== 'Paid' && (
                          <button
                            type="button"
                            onClick={() => void markBillPaid(b.id)}
                            className={`${btnPrimary} w-full`}
                          >
                            Mark Paid
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setReceiptBill(b)}
                          className={`${btnSecondary} w-full ${b.status === 'Paid' ? 'col-span-2' : ''}`}
                        >
                          <Printer className="w-4 h-4" />
                          Receipt
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4 whitespace-nowrap">Receipt No</th>
                      <th className="py-3 px-4 whitespace-nowrap">Patient / Booking</th>
                      <th className="py-3 px-4 whitespace-nowrap">Date</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Total</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Balance</th>
                      <th className="py-3 px-4 whitespace-nowrap">Method</th>
                      <th className="py-3 px-4 whitespace-nowrap">Status</th>
                      <th className="py-3 px-4 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filtered.map((b) => {
                      const balance = Math.max(0, b.totalAmount - b.paidAmount);
                      return (
                        <tr key={b.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                            {b.receiptNo}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-semibold text-slate-900">{b.patientName}</div>
                            <div className="text-xs text-slate-500">
                              {b.doctorName}
                              {b.bookingToken ? (
                                <span className="ml-1.5 text-teal-700 font-medium">
                                  · Token #{b.bookingToken}
                                  {b.bookingDate ? ` (${formatShortDate(b.bookingDate)})` : ''}
                                </span>
                              ) : null}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                            {formatShortDate(b.date)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                            <div>{formatPKR(b.totalAmount)}</div>
                            {Number(b.advancePaid || 0) > 0 && (
                              <div className="text-[11px] font-normal text-emerald-700">
                                Adv {formatPKR(Number(b.advancePaid || 0))}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                            {balance > 0 ? formatPKR(balance) : '—'}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {b.paymentMethod}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <BillStatusBadge status={b.status} />
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {b.status !== 'Paid' && (
                                <button
                                  type="button"
                                  onClick={() => void markBillPaid(b.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Mark Paid
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setReceiptBill(b)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md bg-white text-slate-700 hover:bg-slate-50 border border-slate-200 cursor-pointer"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                Receipt
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Sticky Mobile Primary Action */}
        <button
          type="button"
          onClick={() => void openCreateModal()}
          className={`${btnPrimary} md:hidden fixed bottom-[76px] right-4 z-20 shadow-lg rounded-full px-5`}
        >
          <Plus className="w-4 h-4" />
          New Bill
        </button>
      </div>

      {/* Create Bill from Unpaid Bookings Modal */}
      <Modal
        open={createOpen}
        onClose={handleCloseCreateModal}
        title="Create Bill from Patient Bookings"
        subtitle="Select a patient to view all unpaid or partial bookings and generate or settle a receipt."
        size="xl"
      >
        <form onSubmit={(e) => void handleSubmitBill(e)} className="space-y-5">
          {formError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {formError}
            </div>
          )}

          {/* Step 1: Patient Search & Select */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wide text-slate-600">
              1. Select Patient
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  placeholder="Search patient name, MRN, or phone..."
                  className={`${inputClass} pl-9`}
                />
              </div>
              <select
                value={patientId}
                onChange={(e) => void handlePatientSelect(e.target.value)}
                className={inputClass}
              >
                {filteredModalPatients.length === 0 ? (
                  <option value="">No matching patients</option>
                ) : (
                  filteredModalPatients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.mrn}) · {p.phone}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* Step 2: Unpaid / Partial Bookings List */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wide text-slate-600">
                2. Patient Unpaid & Partial Bookings (Fully Paid Hidden)
              </div>
              {manualWalkIn && (
                <button
                  type="button"
                  onClick={() => setManualWalkIn(false)}
                  className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                >
                  Back to bookings list
                </button>
              )}
            </div>

            {bookingsLoading ? (
              <div className="rounded-xl border border-slate-200 p-6 text-center text-sm text-slate-500">
                Checking unpaid bookings for patient...
              </div>
            ) : unpaidBookings.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center space-y-2.5">
                <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white border border-slate-200 text-slate-500">
                  <CalendarClock className="w-5 h-5" />
                </div>
                <div className="text-sm font-semibold text-slate-900">
                  No unpaid bookings found for this patient
                </div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  All active bookings for this patient are already fully paid, or no appointment has been scheduled yet.
                </p>
                {!manualWalkIn && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBooking(null);
                      setManualWalkIn(true);
                      const fallbackFee = state.doctors[0]?.fee || 2000;
                      setItems([
                        {
                          category: 'Consultation',
                          description: 'OPD Walk-in Consultation',
                          qty: 1,
                          unitPrice: fallbackFee,
                        },
                      ]);
                      setReceivedNow(String(fallbackFee));
                    }}
                    className={btnSecondary}
                  >
                    Create manual walk-in bill (no booking)
                  </button>
                )}
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3 max-h-60 overflow-y-auto pr-1">
                {unpaidBookings.map((b) => {
                  const isSelected = selectedBooking?.appointmentId === b.appointmentId;
                  return (
                    <button
                      key={b.appointmentId}
                      type="button"
                      onClick={() => applyBookingSelection(b)}
                      className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer space-y-1.5 ${
                        isSelected
                          ? 'border-teal-700 bg-teal-50/60 ring-2 ring-teal-600/20'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                          Token #{b.tokenNumber} · {formatShortDate(b.date)} · {b.time}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                            b.existingBill
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {b.existingBill ? `${b.existingBill.receiptNo} (${b.existingBill.status})` : 'Unbilled'}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-slate-800 truncate">
                        {b.doctorName} · {b.reason}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 text-xs tabular-nums">
                        <span className="text-slate-600">
                          Total <strong className="font-mono text-slate-900">{formatPKR(b.totalFee)}</strong>
                          {b.advancePaid > 0 ? ` · Adv ${formatPKR(b.advancePaid)}` : ''}
                        </span>
                        <span className="font-mono font-bold text-rose-700">
                          Due {formatPKR(b.remainingDue)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step 3: Line Items & Payment */}
          {(selectedBooking || manualWalkIn) && (
            <div className="space-y-4 pt-2 border-t border-slate-200">
              {selectedBooking?.existingBill && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-3 text-xs text-amber-900">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <div>
                    <div className="font-bold">
                      Open Bill Already Exists ({selectedBooking.existingBill.receiptNo})
                    </div>
                    <p className="mt-0.5">
                      Duplicate full billing is blocked. Paid so far:{' '}
                      <span className="font-mono font-semibold">
                        {formatPKR(selectedBooking.existingBill.paidAmount)}
                      </span>{' '}
                      of{' '}
                      <span className="font-mono font-semibold">
                        {formatPKR(selectedBooking.existingBill.totalAmount)}
                      </span>
                      . Submitting below records additional charges and collects the remaining clinic balance on this receipt.
                    </p>
                  </div>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <FormField label="Doctor" required>
                  <select
                    value={doctorId}
                    disabled={Boolean(selectedBooking)}
                    onChange={(e) => handleDoctorChange(e.target.value)}
                    className={inputClass}
                  >
                    {state.doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Billing Date" required>
                  <input
                    type="date"
                    value={billDate}
                    disabled={Boolean(selectedBooking?.existingBill)}
                    onChange={(e) => setBillDate(e.target.value)}
                    className={inputClass}
                  />
                </FormField>
              </div>

              {selectedBooking?.existingBill ? (
                <div className="space-y-3">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                    <div className="text-xs font-semibold text-slate-600">
                      Existing Receipt Items ({selectedBooking.existingBill.receiptNo})
                    </div>
                    {(existingBillRecord?.items || selectedBooking.suggestedItems).map((it, idx) => (
                      <div key={idx} className="flex justify-between text-xs text-slate-700">
                        <span>
                          {it.description} ({it.category} × {it.qty})
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatPKR(it.qty * it.unitPrice)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium text-slate-700">
                        Add extra charges (Lab / Medicine / Procedure)
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setExtraItems((prev) => [
                            ...prev,
                            { category: 'Lab', description: '', qty: 1, unitPrice: 0 },
                          ])
                        }
                        className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                      >
                        + Add extra item
                      </button>
                    </div>
                    {extraItems.map((row, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200"
                      >
                        <select
                          value={row.category}
                          onChange={(e) =>
                            setExtraItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, category: e.target.value as BillItemCategory } : it
                              )
                            )
                          }
                          className={`${inputClass} sm:col-span-3`}
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="Extra lab / medicine description"
                          value={row.description}
                          onChange={(e) =>
                            setExtraItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, description: e.target.value } : it
                              )
                            )
                          }
                          className={`${inputClass} sm:col-span-4`}
                        />
                        <input
                          type="number"
                          min={1}
                          value={row.qty}
                          onChange={(e) =>
                            setExtraItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, qty: Number(e.target.value) } : it
                              )
                            )
                          }
                          className={`${inputClass} sm:col-span-2 font-mono`}
                        />
                        <input
                          type="number"
                          min={0}
                          value={row.unitPrice}
                          onChange={(e) =>
                            setExtraItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, unitPrice: Number(e.target.value) } : it
                              )
                            )
                          }
                          className={`${inputClass} sm:col-span-2 font-mono`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setExtraItems((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove extra item"
                          className="sm:col-span-1 flex items-center justify-center p-2 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium text-slate-700">Line items</label>
                    <button
                      type="button"
                      onClick={() =>
                        setItems((prev) => [
                          ...prev,
                          { category: 'Lab', description: '', qty: 1, unitPrice: 0 },
                        ])
                      }
                      className="text-xs font-semibold text-teal-700 hover:underline cursor-pointer"
                    >
                      + Add item
                    </button>
                  </div>
                  <div className="space-y-2">
                    {items.map((row, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-1 sm:grid-cols-12 gap-2 p-3 rounded-lg bg-slate-50 border border-slate-200"
                      >
                        <select
                          value={row.category}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, category: e.target.value as BillItemCategory } : it
                              )
                            )
                          }
                          className={`${inputClass} sm:col-span-3`}
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="Description"
                          value={row.description}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, description: e.target.value } : it
                              )
                            )
                          }
                          className={`${inputClass} sm:col-span-4`}
                        />
                        <input
                          type="number"
                          min={1}
                          placeholder="Qty"
                          value={row.qty}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, qty: Number(e.target.value) } : it
                              )
                            )
                          }
                          className={`${inputClass} sm:col-span-2 font-mono`}
                        />
                        <input
                          type="number"
                          min={0}
                          placeholder="Price"
                          value={row.unitPrice}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, unitPrice: Number(e.target.value) } : it
                              )
                            )
                          }
                          className={`${inputClass} sm:col-span-2 font-mono`}
                        />
                        <button
                          type="button"
                          onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                          disabled={items.length === 1}
                          aria-label="Remove line item"
                          className="sm:col-span-1 flex items-center justify-center p-2 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid sm:grid-cols-3 gap-4 pt-1">
                <FormField label="Discount (PKR)">
                  <input
                    type="number"
                    min={0}
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </FormField>
                <FormField label="Amount Received Now (PKR)">
                  <input
                    type="number"
                    min={0}
                    value={receivedNow}
                    onChange={(e) => setReceivedNow(e.target.value)}
                    className={`${inputClass} font-mono`}
                  />
                </FormField>
                <FormField label="Payment method">
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className={inputClass}
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm} value={pm}>
                        {pm}
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>

              <div className="rounded-xl bg-slate-900 text-white p-4 space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-300">
                  <span>Net Total{taxPct > 0 ? ` (incl. ${taxPct}% tax)` : ''}</span>
                  <span className="font-mono tabular-nums">{formatPKR(billingCalc.netTotal)}</span>
                </div>
                {billingCalc.paidPreviously > 0 && (
                  <div className="flex justify-between text-emerald-300">
                    <span>
                      {selectedBooking?.existingBill
                        ? 'Already Paid (incl. verified advance)'
                        : 'Advance Verified Paid'}
                    </span>
                    <span className="font-mono tabular-nums">
                      - {formatPKR(billingCalc.paidPreviously)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-base pt-1.5 border-t border-slate-800">
                  <span>Remaining Balance After This Payment</span>
                  <span className="font-mono tabular-nums text-teal-300">
                    {formatPKR(billingCalc.balanceAfter)}
                  </span>
                </div>
              </div>

              <FormField label="Notes (Optional)">
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Lab report ready tomorrow after 2 PM"
                  className={inputClass}
                />
              </FormField>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button type="button" onClick={handleCloseCreateModal} className={btnSecondary}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || (!selectedBooking && !manualWalkIn)}
              className={btnPrimary}
            >
              <Wallet className="w-4 h-4" />
              {saving
                ? 'Saving...'
                : selectedBooking?.existingBill
                  ? 'Record Balance Payment'
                  : 'Generate Receipt'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Receipt Modal */}
      {receiptBill && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 print:static print:bg-transparent print:p-0"
          role="dialog"
          aria-modal="true"
          aria-label="Printable receipt"
        >
          <div className="w-full max-w-xl bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden print-surface max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-slate-50 no-print">
              <span className="text-sm font-semibold text-slate-700">
                Receipt Preview · {receiptBill.receiptNo}
              </span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={handlePrint} className={btnPrimary}>
                  <Printer className="w-4 h-4" />
                  Print Receipt
                </button>
                <button
                  type="button"
                  onClick={() => setReceiptBill(null)}
                  aria-label="Close receipt preview"
                  className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-lg cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-7 overflow-y-auto space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-5">
                <div className="flex items-start gap-3">
                  {state.settings.logoDataUrl ? (
                    <img
                      src={state.settings.logoDataUrl}
                      alt={state.settings.clinicName}
                      className="w-12 h-12 rounded-lg object-contain border border-slate-200 bg-white p-1 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-lg bg-teal-700 text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                      {(state.settings.logoInitials || 'MS').slice(0, 3).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">{state.settings.clinicName}</h2>
                    <p className="text-xs text-slate-600 mt-1">
                      {state.settings.address}, {state.settings.city}
                    </p>
                    <p className="text-xs text-slate-600 font-mono mt-0.5">
                      Tel: {state.settings.phone} · Reg: {state.settings.registrationNo}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500">Payment Receipt</div>
                  <div className="text-base font-bold font-mono text-teal-800">
                    {receiptBill.receiptNo}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {formatShortDate(receiptBill.date)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-xs text-slate-500">Patient</div>
                  <div className="font-semibold text-slate-900">{receiptBill.patientName}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500">Consulting Doctor</div>
                  <div className="font-semibold text-slate-900">{receiptBill.doctorName}</div>
                </div>
              </div>

              {(receiptBill.bookingToken || receiptBill.appointmentId || linkedAppointmentForReceipt) && (
                <div className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong className="text-slate-900">Booking:</strong>{' '}
                    Token #{receiptBill.bookingToken || linkedAppointmentForReceipt?.tokenNumber} ·{' '}
                    {formatShortDate(
                      receiptBill.bookingDate || linkedAppointmentForReceipt?.date || receiptBill.date
                    )}{' '}
                    · {receiptBill.bookingTime || linkedAppointmentForReceipt?.time || ''}
                  </span>
                  {(receiptBill.bookingReason || linkedAppointmentForReceipt?.reason) && (
                    <span className="text-slate-500">
                      {receiptBill.bookingReason || linkedAppointmentForReceipt?.reason}
                    </span>
                  )}
                </div>
              )}

              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-y border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 text-left">Item</th>
                    <th className="py-2.5 text-left">Type</th>
                    <th className="py-2.5 text-right">Qty</th>
                    <th className="py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {receiptBill.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 font-medium text-slate-900">{item.description}</td>
                      <td className="py-2.5 text-xs text-slate-500">{item.category}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{item.qty}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">
                        {formatPKR(item.qty * item.unitPrice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="border-t border-slate-200 pt-4 space-y-1.5 text-sm">
                {receiptBill.discount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Discount</span>
                    <span className="font-mono tabular-nums">- {formatPKR(receiptBill.discount)}</span>
                  </div>
                )}
                {Number(receiptBill.taxAmount || 0) > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Tax ({receiptBill.taxPercent || 0}%)</span>
                    <span className="font-mono tabular-nums">+ {formatPKR(receiptBill.taxAmount || 0)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-slate-900 text-base">
                  <span>Net Total</span>
                  <span className="font-mono tabular-nums">{formatPKR(receiptBill.totalAmount)}</span>
                </div>
                {Number(receiptBill.advancePaid || 0) > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Advance Paid (Online Verified)</span>
                    <span className="font-mono tabular-nums">
                      - {formatPKR(Number(receiptBill.advancePaid || 0))}
                    </span>
                  </div>
                )}
                {Number(receiptBill.advancePaid || 0) > 0 &&
                  receiptBill.paidAmount - Number(receiptBill.advancePaid || 0) > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Paid at Clinic ({receiptBill.paymentMethod})</span>
                      <span className="font-mono tabular-nums">
                        {formatPKR(receiptBill.paidAmount - Number(receiptBill.advancePaid || 0))}
                      </span>
                    </div>
                  )}
                <div className="flex justify-between text-slate-600">
                  <span>Total Paid ({receiptBill.paymentMethod})</span>
                  <span className="font-mono tabular-nums">{formatPKR(receiptBill.paidAmount)}</span>
                </div>
                <div className="flex justify-between font-semibold text-slate-800">
                  <span>
                    {Number(receiptBill.advancePaid || 0) > 0
                      ? 'Remaining Due at Clinic'
                      : 'Remaining Balance Due'}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatPKR(Math.max(0, receiptBill.totalAmount - receiptBill.paidAmount))}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-500">
                <BillStatusBadge status={receiptBill.status} />
                <span>Authorized Clinic Receipt</span>
              </div>

              <p className="text-xs text-slate-500 text-center pt-2">
                {state.settings.receiptFooter}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
