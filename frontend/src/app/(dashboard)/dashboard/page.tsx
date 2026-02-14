'use client';

export default function DashboardPage() {
  return (
    <div>
      <h1 className="mb-6 text-3xl font-bold text-slate-900 dark:text-slate-50">
        Dashboard
      </h1>
      <div className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <p className="text-slate-700 dark:text-slate-300">
          Welcome to your dashboard. Manage your courses and content here.
        </p>
      </div>
    </div>
  );
}
