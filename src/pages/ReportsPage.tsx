import React, { useEffect, useMemo, useState } from 'react';
import { Printer, Download } from 'lucide-react';
import { useStore } from '../store';
import { formatPKR, offsetDateISO, todayISO } from '../utils';
import { PageHeader, btnPrimary, btnSecondary } from '../components/UI';

interface ApiReportsSummary {
  advanceSummary?: {
    advanceCollected: number;
    advanceVerifiedCount: number;
    advancePendingCount: number;
    advancePendingAmount: number;
    advanceRejectedCount?: number;
  };
  doctorPerformance?: Array<{
    id: string;
    advanceRevenue?: number;
    advanceVerifiedCount?: number;
  }>;
}

export const ReportsPage: React.FC = () => {
  const { state, dataMode, showToast } = useStore();
  const monthLabel = new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const today = todayISO();
  const isDoctor = state.currentUser?.role === 'doctor' && Boolean(state.currentUser?.doctorId);
  const [apiSummary, setApiSummary] = useState<ApiReportsSummary | null>(null);

  useEffect(() => {
    if (dataMode !== 'api') {
      setApiSummary(null);
      return;
    }
    let cancelled = false;
    fetch('/api/reports/summary', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ApiReportsSummary | null) => {
        if (!cancelled && data) setApiSummary(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [dataMode, state.appointments.length, state.bills.length]);

  const metrics = useMemo(() => {
    const activeApts = (isDoctor
      ? state.appointments.filter((a) => a.doctorId === state.currentUser?.doctorId)
      : state.appointments
    ).filter((a) => a.status !== 'Cancelled');
    const scopedBills = isDoctor
      ? state.bills.filter((b) => b.doctorId === state.currentUser?.doctorId)
      : state.bills;
    const totalPatients = state.patients.length;
    const totalAppointments = activeApts.length;
    const income = scopedBills.reduce((s, b) => s + b.paidAmount, 0);
    const pending = scopedBills.reduce((s, b) => s + (b.totalAmount - b.paidAmount), 0);

    const visitCountByPatient = new Map<string, number>();
    activeApts.forEach((a) => {
      visitCountByPatient.set(a.patientId, (visitCountByPatient.get(a.patientId) || 0) + 1);
    });
    let newPatients = 0;
    let returningPatients = 0;
    state.patients.forEach((p) => {
      const count = visitCountByPatient.get(p.id) || 0;
      if (count > 1) returningPatients += 1;
      else newPatients += 1;
    });

    return { totalPatients, totalAppointments, income, pending, newPatients, returningPatients };
  }, [state.patients, state.appointments, state.bills, isDoctor, state.currentUser?.doctorId]);

  const advanceStats = useMemo(() => {
    if (apiSummary?.advanceSummary) {
      return {
        advanceCollected: Number(apiSummary.advanceSummary.advanceCollected || 0),
        advanceVerifiedCount: Number(apiSummary.advanceSummary.advanceVerifiedCount || 0),
        advancePendingCount: isDoctor ? 0 : Number(apiSummary.advanceSummary.advancePendingCount || 0),
        advancePendingAmount: isDoctor ? 0 : Number(apiSummary.advanceSummary.advancePendingAmount || 0),
      };
    }

    let advanceCollected = 0;
    let advanceVerifiedCount = 0;
    let advancePendingCount = 0;
    let advancePendingAmount = 0;

    for (const a of state.appointments) {
      if (isDoctor && a.doctorId !== state.currentUser?.doctorId) continue;
      if (a.paymentStatus === 'advance_verified') {
        advanceCollected += Number(a.advanceAmount || 0);
        advanceVerifiedCount += 1;
      } else if (!isDoctor && a.advanceRequired && a.paymentStatus === 'advance_pending_verification') {
        advancePendingCount += 1;
        advancePendingAmount += Number(a.advanceAmount || 0);
      }
    }

    return { advanceCollected, advanceVerifiedCount, advancePendingCount, advancePendingAmount };
  }, [apiSummary, state.appointments, isDoctor, state.currentUser?.doctorId]);

  const doctorPerformance = useMemo(() => {
    const apiDocMap = new Map(
      (apiSummary?.doctorPerformance || []).map((row) => [row.id, row])
    );
    return state.doctors.map((doc) => {
      const apts = state.appointments.filter((a) => a.doctorId === doc.id && a.status !== 'Cancelled');
      const completed = apts.filter((a) => a.status === 'Completed').length;
      const revenue = state.bills
        .filter((b) => b.doctorId === doc.id)
        .reduce((s, b) => s + b.paidAmount, 0);
      const apiDoc = apiDocMap.get(doc.id);
      const advanceRevenue = apiDoc
        ? Number(apiDoc.advanceRevenue || 0)
        : apts
            .filter((a) => a.paymentStatus === 'advance_verified')
            .reduce((s, a) => s + Number(a.advanceAmount || 0), 0);
      const advanceVerifiedCount = apiDoc
        ? Number(apiDoc.advanceVerifiedCount || 0)
        : apts.filter((a) => a.paymentStatus === 'advance_verified').length;
      return {
        id: doc.id,
        name: doc.name,
        specialty: doc.specialty,
        totalVisits: apts.length,
        completed,
        revenue,
        advanceRevenue,
        advanceVerifiedCount,
      };
    });
  }, [state.doctors, state.appointments, state.bills, apiSummary]);

  const dailyChart = useMemo(() => {
    const days = Array.from({ length: 14 }, (_, i) => offsetDateISO(i - 13));
    const rows = days.map((date) => {
      const amount = state.bills
        .filter((b) => b.date === date)
        .reduce((s, b) => s + b.paidAmount, 0);
      const dayNum = date.slice(-2);
      return { date, dayNum, amount, isToday: date === today };
    });
    const max = Math.max(...rows.map((r) => r.amount), 1);
    return { rows, max };
  }, [state.bills, today]);

  const topDiagnoses = useMemo(() => {
    const counts = new Map<string, number>();
    state.prescriptions.forEach((rx) => {
      const key = rx.diagnosis.trim();
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    const list = Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
    const max = Math.max(...list.map((d) => d.count), 1);
    return { list, max };
  }, [state.prescriptions]);

  const handleExportCSV = () => {
    const lines = [
      [
        'Doctor',
        'Specialty',
        'Total Appointments',
        'Completed',
        'Verified Advance Bookings',
        'Advance Collected (PKR)',
        'Collected Revenue (PKR)',
      ].join(','),
      ...doctorPerformance.map((d) =>
        [
          `"${d.name}"`,
          `"${d.specialty}"`,
          d.totalVisits,
          d.completed,
          d.advanceVerifiedCount,
          d.advanceRevenue,
          d.revenue,
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medisaas-report-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Monthly summary CSV downloaded');
  };

  return (
    <div className="space-y-6 print-surface">
      <PageHeader
        title={state.currentUser?.role === 'doctor' ? 'My Monthly Report' : 'Monthly Report'}
        description={`${state.settings.clinicName} · ${monthLabel}`}
        actions={
          <div className="flex items-center gap-2 no-print">
            <button type="button" onClick={handleExportCSV} className={btnSecondary}>
              <Download className="w-4 h-4" />
              Export CSV
            </button>
            <button type="button" onClick={() => window.print()} className={btnPrimary}>
              <Printer className="w-4 h-4" />
              Print Summary
            </button>
          </div>
        }
      />

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print-page-break">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="text-sm font-medium text-slate-500">
            {state.currentUser?.role === 'doctor' ? 'My Patients' : 'Total Patients'}
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-2">
            {metrics.totalPatients}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {metrics.newPatients} new · {metrics.returningPatients} returning
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="text-sm font-medium text-slate-500">
            {state.currentUser?.role === 'doctor' ? 'My Appointments' : 'Appointments'}
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-2">
            {metrics.totalAppointments}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {state.appointments.filter((a) => a.status === 'Completed').length} completed visits
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="text-sm font-medium text-slate-500">
            {state.currentUser?.role === 'doctor' ? 'My Collected Income' : 'Collected Income'}
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-2">
            {formatPKR(metrics.income)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {state.bills.filter((b) => b.status === 'Paid').length} fully paid bills
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="text-sm font-medium text-slate-500">Pending Receivables</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-rose-700 mt-2">
            {formatPKR(metrics.pending)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {state.bills.filter((b) => b.status !== 'Paid').length} open invoices
          </div>
        </div>
      </div>

      {/* Advance Payment Reporting */}
      <div className={`grid grid-cols-1 ${isDoctor ? 'sm:grid-cols-2' : 'sm:grid-cols-3'} gap-4`}>
        <div className="bg-emerald-50/60 rounded-xl border border-emerald-200 p-5">
          <div className="text-sm font-medium text-emerald-900">
            {isDoctor ? 'My Advance Collected (Verified)' : 'Advance Collected (Verified)'}
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-800 mt-1.5">
            {formatPKR(advanceStats.advanceCollected)}
          </div>
          <div className="text-xs text-emerald-700 mt-1">
            Included in collected income upon verification
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="text-sm font-medium text-slate-600">
            {isDoctor ? 'My Verified Advance Bookings' : 'Verified Advance Bookings'}
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
            {advanceStats.advanceVerifiedCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            5% online advance confirmed
          </div>
        </div>
        {!isDoctor && (
          <div className="bg-amber-50/70 rounded-xl border border-amber-200 p-5">
            <div className="text-sm font-medium text-amber-900">Pending Advance Verification</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-amber-800 mt-1.5">
              {formatPKR(advanceStats.advancePendingAmount)}
            </div>
            <div className="text-xs text-amber-800 mt-1">
              {advanceStats.advancePendingCount}{' '}
              {advanceStats.advancePendingCount === 1 ? 'booking' : 'bookings'} awaiting review
            </div>
          </div>
        )}
      </div>

      {/* Daily Income Chart */}
      <section className="bg-white rounded-xl border border-slate-200 p-6 print-page-break">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
          <div>
            <h2 className="text-base font-bold text-slate-900">Daily Income (Last 14 Days)</h2>
            <p className="text-xs text-slate-500 mt-0.5">Collected payments by day in PKR</p>
          </div>
          <span className="text-xs font-mono text-slate-500">{monthLabel}</span>
        </div>

        <div className="flex items-end justify-between gap-1.5 sm:gap-2.5 h-[190px] border-b border-slate-200 pb-2">
          {dailyChart.rows.map((r) => {
            const pct = r.amount > 0 ? Math.max(8, Math.round((r.amount / dailyChart.max) * 100)) : 3;
            return (
              <div
                key={r.date}
                className="flex-1 flex flex-col items-center justify-end h-full gap-1.5 group"
                title={`${r.date}: ${formatPKR(r.amount)}`}
              >
                <div className="w-full max-w-[34px] h-[155px] flex items-end">
                  <div
                    className={`w-full rounded-t transition-colors ${
                      r.isToday
                        ? 'bg-teal-700'
                        : r.amount > 0
                          ? 'bg-slate-800/80 group-hover:bg-teal-600'
                          : 'bg-slate-200'
                    }`}
                    style={{ height: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-between gap-1.5 sm:gap-2.5 pt-2">
          {dailyChart.rows.map((r) => (
            <div
              key={r.date}
              className={`flex-1 text-center text-[11px] font-mono tabular-nums ${
                r.isToday ? 'text-teal-700 font-bold' : 'text-slate-500'
              }`}
            >
              {r.dayNum}
            </div>
          ))}
        </div>
      </section>

      {/* Doctor Performance & Top Diagnoses */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 print-page-break">
        <section className="lg:col-span-7 bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Doctor-wise Performance</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-5">Doctor</th>
                  <th className="py-3 px-4 text-right">Visits</th>
                  <th className="py-3 px-4 text-right">Completed</th>
                  <th className="py-3 px-4 text-right">Advance</th>
                  <th className="py-3 px-5 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {doctorPerformance.map((d) => (
                  <tr key={d.id}>
                    <td className="py-3 px-5">
                      <div className="font-semibold text-slate-900">{d.name}</div>
                      <div className="text-xs text-slate-500">{d.specialty}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{d.totalVisits}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{d.completed}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-emerald-700 tabular-nums whitespace-nowrap">
                      {formatPKR(d.advanceRevenue)}
                    </td>
                    <td className="py-3 px-5 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatPKR(d.revenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Top Diagnoses</h2>
          <div className="space-y-3">
            {topDiagnoses.list.map((diag) => {
              const pct = Math.max(12, Math.round((diag.count / topDiagnoses.max) * 100));
              return (
                <div key={diag.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 truncate pr-2">{diag.name}</span>
                    <span className="font-mono font-semibold text-slate-600 tabular-nums shrink-0">
                      {diag.count} cases
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-700 rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
