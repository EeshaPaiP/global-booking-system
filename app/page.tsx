'use client';

import { useCallback, useEffect, useState } from 'react';

type SessionView = {
  id: string;
  localDisplayStart: string;
  localDisplayEnd: string;
};

type OfferingView = {
  id: string;
  name: string;
  course: string;
  sessions: SessionView[];
};

type ErrorResponse = {
  error?: string;
};

export default function GlobalBookingDashboard() {
  const [offerings, setOfferings] = useState<OfferingView[]>([]);
  const [selectedZone, setSelectedZone] = useState('Asia/Kolkata');
  const [parentId] = useState('parent-eesha');
  const [logs, setLogs] = useState<string[]>([]);

  const zones = ['UTC', 'Asia/Kolkata', 'America/New_York', 'Europe/London', 'Australia/Sydney'];

  const addLog = useCallback((msg: string) => {
    setLogs((prev) => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev]);
  }, []);

  const fetchCatalog = useCallback(async () => {
    try {
      const res = await fetch(`/api/parent/offerings?timezone=${encodeURIComponent(selectedZone)}`);
      const data = (await res.json()) as unknown;
      setOfferings(Array.isArray(data) ? (data as OfferingView[]) : []);
    } catch {
      addLog('Failed to fetch offering catalog.');
    }
  }, [addLog, selectedZone]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void fetchCatalog();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [fetchCatalog]);

  const handleSeedData = async () => {
    const batchA = {
      name: 'Python Saturday Core Batch',
      courseTitle: 'Introduction to Python Programming',
      description: 'Foundational Python logic for global student cohorts.',
      teacherId: 'teacher-anika',
      teacherTimezone: 'UTC',
      sessions: [
        { startTime: '2026-06-06T12:30:00Z', endTime: '2026-06-06T13:30:00Z' },
        { startTime: '2026-06-13T12:30:00Z', endTime: '2026-06-13T13:30:00Z' },
      ],
    };

    const batchB = {
      name: 'Roblox Game Design Collision Camp',
      courseTitle: 'Advanced Roblox Engine',
      description: 'High-tier asset building structures.',
      teacherId: 'teacher-anika',
      teacherTimezone: 'UTC',
      sessions: [
        { startTime: '2026-06-06T13:00:00Z', endTime: '2026-06-06T14:00:00Z' },
      ],
    };

    try {
      addLog('Seeding sample class blocks to database...');

      await fetch('/api/teacher/offerings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(batchA),
      });

      await fetch('/api/teacher/offerings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(batchB),
      });

      addLog('Success: Seeded two tracks (Batch A and overlapping Batch B) via raw SQL.');
      void fetchCatalog();
    } catch {
      addLog('Error seeding test tracks.');
    }
  };

  const handleBook = async (id: string, name: string) => {
    try {
      const res = await fetch('/api/parent/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parentId, offeringId: id }),
      });

      const resData = (await res.json()) as ErrorResponse;
      if (!res.ok) throw new Error(resData.error ?? 'Booking failed');

      addLog(`Success! Registered completely for: ${name}`);
    } catch (err: unknown) {
      addLog(`Blocked: ${err instanceof Error ? err.message : 'Booking failed'}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-8 font-sans">
      <header className="max-w-6xl mx-auto mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Global Class Scheduler Engine</h1>
          <p className="text-sm text-slate-400">Raw SQL PostgreSQL Isolation Sandbox</p>
        </div>
        <button
          onClick={handleSeedData}
          className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded text-sm font-semibold transition-colors shadow-lg"
        >
          Seed Test Offerings
        </button>
      </header>

      <main className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 shadow-xl">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
              <h2 className="text-lg font-bold text-white">Available System Offerings</h2>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-medium">Viewing Timezone:</span>
                <select
                  value={selectedZone}
                  onChange={(e) => setSelectedZone(e.target.value)}
                  className="bg-slate-900 border border-slate-700 rounded px-3 py-1 text-xs text-white focus:outline-none focus:border-indigo-500"
                >
                  {zones.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {offerings.length === 0 ? (
              <p className="text-sm text-slate-400 py-12 text-center bg-slate-900/50 rounded-lg border border-dashed border-slate-700">
                No offering nodes indexed. Click &apos;Seed Test Offerings&apos; to initialize target data via raw SQL transactions.
              </p>
            ) : (
              <div className="space-y-4">
                {offerings.map((o) => (
                  <div
                    key={o.id}
                    className="bg-slate-900 p-5 rounded-lg border border-slate-700/60 hover:border-slate-600 flex flex-col sm:flex-row justify-between gap-4 transition-all"
                  >
                    <div className="space-y-1">
                      <span className="text-[10px] bg-indigo-500/20 text-indigo-400 font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded">
                        {o.course}
                      </span>
                      <h3 className="text-base font-bold text-white mt-1">{o.name}</h3>

                      <div className="mt-3 space-y-1.5 border-l-2 border-slate-700 pl-3">
                        {o.sessions.map((s, idx) => (
                          <p key={s.id || idx} className="text-xs text-slate-400">
                            <span className="text-slate-500 font-medium">Session {idx + 1}:</span>{' '}
                            {s.localDisplayStart} - {s.localDisplayEnd}
                          </p>
                        ))}
                      </div>
                    </div>

                    <div className="flex sm:flex-col justify-end items-end">
                      <button
                        onClick={() => handleBook(o.id, o.name)}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded text-xs font-bold transition-colors w-full sm:w-auto text-center shadow-md"
                      >
                        Book Section
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700 shadow-xl flex flex-col h-[500px]">
            <h2 className="text-lg font-bold text-white mb-4">Real-Time Transaction Logs</h2>
            <div className="flex-1 bg-slate-950 rounded-lg p-4 font-mono text-xs overflow-y-auto space-y-2 border border-slate-900">
              {logs.length === 0 && <p className="text-slate-600 italic">Awaiting driver operations...</p>}
              {logs.map((log, i) => (
                <p
                  key={i}
                  className={`pb-1 border-b border-slate-900/40 leading-relaxed ${
                    log.includes('Success')
                      ? 'text-emerald-400'
                      : log.includes('Blocked')
                        ? 'text-rose-400 font-semibold'
                        : 'text-indigo-300'
                  }`}
                >
                  {log}
                </p>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
