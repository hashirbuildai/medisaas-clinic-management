import React, { useMemo } from 'react';
import { Printer, Download } from 'lucide-react';
import { useStore } from '../store';
import { formatPKR, offsetDateISO, todayISO } from '../utils';
import { PageHeader, btnPrimary, btnSecondary } from '../components/UI';

export const ReportsPage: React.FC = () => {
  const { state, showToast } = useStore();
  const monthLabel = new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const today = todayISO();

  const metrics = useMemo(() => {
    const totalPatients = state.patients.length;
    const totalAppointments = state.appointments.length;
    const income = state.bills.reduce((s, b) => s + b.paidAmount, 0);
    const pending = state.bills.reduce((s, b) => s + (b.totalAmount - b.paidAmount), 0);

    const visitCountByPatient = new Map<string, number>();
    state.appointments.forEach((a) => {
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
  }, [state.patients, state.appointments, state.bills]);

  const doctorPerformance = useMemo(() => {
    return state.doctors.map((doc) => {
      const apts = state.appointments.filter((a) => a.doctorId === doc.id);
      const completed = apts.filter((a) => a.status === 'Completed').length;
      const revenue = state.bills
        .filter((b) => b.doctorId === doc.id)
        .reduce((s, b) => s + b.paidAmount, 0);
      return {
        id: doc.id,
        name: doc.name,
        specialty: doc.specialty,
        totalVisits: apts.length,
        completed,
        revenue,
      };
    });
  }, [state.doctors, state.appointments, state.bills]);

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
      ['Doctor', 'Specialty', 'Total Appointments', 'Completed', 'Collected Revenue (PKR)'].join(','),
      ...doctorPerformance.map((d) =>
        [`"${d.name}"`, `"${d.specialty}"`, d.totalVisits, d.completed, d.revenue].join(',')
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
