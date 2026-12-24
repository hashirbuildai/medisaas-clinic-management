import React, { useState, useMemo } from 'react';
import { Receipt, Plus, Search, Printer, CheckCircle2, Trash2, X } from 'lucide-react';
import { useStore } from '../store';
import { Bill, BillItemCategory, BillStatus, PaymentMethod } from '../types';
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
  const { state, createBill, markBillPaid } = useStore();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | BillStatus>('All');
  const [createOpen, setCreateOpen] = useState(false);
  const [receiptBill, setReceiptBill] = useState<Bill | null>(null);

  // Create bill form
  const [patientId, setPatientId] = useState(state.patients[0]?.id || '');
  const [doctorId, setDoctorId] = useState(state.doctors[0]?.id || '');
  const [billDate, setBillDate] = useState(todayISO());
  const [items, setItems] = useState<DraftItem[]>([
    { category: 'Consultation', description: 'OPD Consultation', qty: 1, unitPrice: 2000 },
  ]);
  const [discount, setDiscount] = useState('0');
  const [paidAmount, setPaidAmount] = useState('2000');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const subtotal = useMemo(
    () => items.reduce((s, item) => s + Number(item.qty || 0) * Number(item.unitPrice || 0), 0),
    [items]
  );
  const discountNum = Math.max(0, Number(discount) || 0);
  const taxPct = Math.max(0, Number(state.settings.taxPercent) || 0);
  const afterDiscount = Math.max(0, subtotal - discountNum);
  const taxAmount = Math.round((afterDiscount * taxPct) / 100);
  const netTotal = afterDiscount + taxAmount;

  const summary = useMemo(() => {
    const collected = state.bills.reduce((s, b) => s + b.paidAmount, 0);
    const pending = state.bills.reduce((s, b) => s + (b.totalAmount - b.paidAmount), 0);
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
        b.doctorName.toLowerCase().includes(q);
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
      setPaidAmount(String(Math.max(0, nextSub - discountNum)));
    }
  };

  const handleAddItem = () => {
    setItems((prev) => [...prev, { category: 'Lab', description: '', qty: 1, unitPrice: 0 }]);
  };

  const handleRemoveItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCreateBill = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const validItems = items.filter((i) => i.description.trim() && i.unitPrice >= 0 && i.qty > 0);
    if (!patientId || !doctorId) {
      setFormError('Select a patient and doctor.');
      return;
    }
    if (validItems.length === 0) {
      setFormError('Add at least one valid line item.');
      return;
    }
    const created = createBill({
      patientId,
      doctorId,
      date: billDate,
      items: validItems,
      discount: discountNum,
      taxPercent: taxPct,
      paidAmount: Number(paidAmount) || 0,
      paymentMethod,
      notes: notes.trim(),
    });
    if (created) {
      setCreateOpen(false);
      setReceiptBill(created);
      setNotes('');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className={receiptBill ? 'no-print space-y-6' : 'space-y-6'}>
        <PageHeader
          title={state.currentUser?.role === 'doctor' ? 'My Income & Receipts' : 'Billing & Receipts'}
          description={
            state.currentUser?.role === 'doctor'
              ? 'Receipts and payments linked strictly to your consultations.'
              : 'Create itemized PKR bills, track pending balances, and print receipts.'
          }
          actions={
            <button type="button" onClick={() => setCreateOpen(true)} className={btnPrimary}>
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
              placeholder="Search by receipt no, patient, or doctor..."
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
              description="Adjust your filters or generate a new bill."
              action={
                <button type="button" onClick={() => setCreateOpen(true)} className={btnPrimary}>
                  Create Bill
                </button>
              }
            />
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {filtered.map((b) => {
                  const balance = b.totalAmount - b.paidAmount;
                  return (
                    <div key={b.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-base font-bold text-slate-900 truncate">{b.patientName}</div>
                          <div className="text-xs font-mono text-slate-500 mt-0.5">
                            {b.receiptNo} · {formatShortDate(b.date)}
                          </div>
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
                            onClick={() => markBillPaid(b.id)}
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
                      <th className="py-3 px-4 whitespace-nowrap">Patient</th>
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
                      const balance = b.totalAmount - b.paidAmount;
                      return (
                        <tr key={b.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                            {b.receiptNo}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-semibold text-slate-900">{b.patientName}</div>
                            <div className="text-xs text-slate-500">{b.doctorName}</div>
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
                                  onClick={() => markBillPaid(b.id)}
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
          onClick={() => setCreateOpen(true)}
          className={`${btnPrimary} md:hidden fixed bottom-[76px] right-4 z-20 shadow-lg rounded-full px-5`}
        >
          <Plus className="w-4 h-4" />
          New Bill
        </button>
      </div>

      {/* Create Bill Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Bill"
        subtitle="Add consultation, lab, medicine, or procedure charges."
        size="lg"
      >
        <form onSubmit={handleCreateBill} className="space-y-4">
          {formError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid sm:grid-cols-3 gap-4">
            <FormField label="Patient" required>
              <select
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                className={inputClass}
              >
                {state.patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.mrn})
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Doctor" required>
              <select
                value={doctorId}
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
            <FormField label="Date" required>
              <input
                type="date"
                value={billDate}
                onChange={(e) => setBillDate(e.target.value)}
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-slate-700">Line items</label>
              <button
                type="button"
                onClick={handleAddItem}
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
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Description"
                    value={row.description}
                    onChange={(e) =>
                      setItems((prev) =>
                        prev.map((it, i) => (i === idx ? { ...it, description: e.target.value } : it))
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
                        prev.map((it, i) => (i === idx ? { ...it, qty: Number(e.target.value) } : it))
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
                    onClick={() => handleRemoveItem(idx)}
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

          <div className="grid sm:grid-cols-3 gap-4 pt-2">
            <FormField label="Discount (PKR)">
              <input
                type="number"
                min={0}
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </FormField>
            <FormField label="Paid now (PKR)">
              <input
                type="number"
                min={0}
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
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
                  <option key={pm} value={pm}>{pm}</option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="flex items-center justify-between px-4 py-3 rounded-lg bg-slate-900 text-white text-sm">
            <span>
              Net Total{taxPct > 0 ? ` (incl. ${taxPct}% tax)` : ''}
            </span>
            <span className="text-lg font-bold font-mono tabular-nums">{formatPKR(netTotal)}</span>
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

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button type="button" onClick={() => setCreateOpen(false)} className={btnSecondary}>
              Cancel
            </button>
            <button type="submit" className={btnPrimary}>
              Generate Receipt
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

            <div className="p-7 overflow-y-auto space-y-6">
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
                    <span>Advance Paid (5% Online Verified)</span>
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
                      ? 'Balance Due at Clinic'
                      : 'Balance Due'}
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
