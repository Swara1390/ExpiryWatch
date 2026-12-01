import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { Trash2, Loader2, ArrowRight } from 'lucide-react';
import api from '../api';

export default function Dashboard() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');

  const fetchDocuments = async () => {
    try {
      const res = await api.get('/documents');
      setDocuments(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this document?")) return;
    try {
      await api.delete(`/documents/${id}`);
      fetchDocuments();
    } catch (err) {
      console.error(err);
    }
  };

  const getStatusConfig = (status) => {
    switch (status) {
      case 'Safe':
        return { bg: 'bg-mint dark:bg-emerald-950/60', dot: 'bg-emerald-600 dark:bg-emerald-400', text: 'text-ink dark:text-emerald-200', label: 'Safe' };
      case 'Upcoming':
        return { bg: 'bg-meringue dark:bg-amber-950/60', dot: 'bg-[#ffb760]', text: 'text-ink dark:text-amber-200', label: 'Upcoming' };
      case 'Urgent':
        return { bg: 'bg-rose-mist dark:bg-orange-950/60', dot: 'bg-[#c094e4]', text: 'text-ink dark:text-orange-200', label: 'Urgent' };
      case 'Expired':
        return { bg: 'bg-blush dark:bg-red-950/60', dot: 'bg-rose-600 dark:bg-rose-400', text: 'text-ink dark:text-rose-200', label: 'Expired' };
      default:
        return { bg: 'bg-bone dark:bg-zinc-800', dot: 'bg-smoke', text: 'text-smoke dark:text-zinc-400', label: 'Unknown' };
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[55vh] gap-4">
        <Loader2 className="w-7 h-7 animate-spin text-ink dark:text-zinc-300" />
        <p className="lab-label text-xs text-smoke dark:text-zinc-500">Loading ExpiryTrack</p>
      </div>
    );
  }

  const safeCount = documents.filter(d => d.status === 'Safe').length;
  const upcomingCount = documents.filter(d => d.status === 'Upcoming' || d.status === 'Urgent').length;
  const expiredCount = documents.filter(d => d.status === 'Expired').length;

  const toggleFilter = (target) => {
    setStatusFilter((prev) => (prev === target ? 'ALL' : target));
  };

  const filteredDocuments = documents.filter((d) => {
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'Upcoming') {
      return d.status === 'Upcoming' || d.status === 'Urgent';
    }
    return d.status === statusFilter;
  });

  return (
    <div>
      {/* Hero Section on Paper */}
      <section className="bg-paper dark:bg-zinc-950 py-12 sm:py-16 px-6 sm:px-12 transition-colors duration-300">
        <div className="max-w-[1200px] mx-auto text-center">
          <p className="lab-label text-[11px] text-smoke dark:text-zinc-500 mb-4">
            Document Telemetry · ExpiryTrack
          </p>
          <h1 className="text-4xl sm:text-[48px] font-medium tracking-tightest text-ink dark:text-zinc-100 leading-[1.11] mb-4">
            Your documents, <span className="text-gradient-iris">tracked safely.</span>
          </h1>
          <p className="text-smoke dark:text-zinc-400 text-base sm:text-lg max-w-[640px] mx-auto font-normal leading-relaxed">
            Every certificate, license, and policy measured in one quiet instrument panel.
          </p>
        </div>
      </section>

      {/* Main Content on Warm Bone Surface */}
      <section className="bg-bone dark:bg-zinc-900/40 min-h-[60vh] py-12 sm:py-16 px-6 sm:px-12 transition-colors duration-300">
        <div className="max-w-[1200px] mx-auto">
          {documents.length === 0 ? (
            <div className="bg-paper dark:bg-zinc-900 p-10 sm:p-16 rounded-3xl border border-ink/5 dark:border-zinc-800 text-center max-w-2xl mx-auto">
              <p className="lab-label text-[11px] text-smoke dark:text-zinc-500 mb-3">Vault Status · Empty</p>
              <h2 className="text-3xl sm:text-[36px] font-medium tracking-tightest text-ink dark:text-zinc-100 mb-4">
                No documents tracked yet
              </h2>
              <p className="text-smoke dark:text-zinc-400 text-base mb-8 max-w-md mx-auto">
                Upload your first PDF or enter an expiry date manually to receive timely 12:00 PM reminders.
              </p>
              <Link
                to="/upload"
                className="inline-flex items-center gap-2 bg-ink dark:bg-zinc-100 text-paper dark:text-ink font-medium px-6 py-3.5 rounded-full hover:opacity-90 transition-opacity text-sm tracking-tightest"
              >
                Track New Document <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <>
              {/* Pastel Stat Tiles (clickable filters) */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
                <button
                  type="button"
                  onClick={() => setStatusFilter('ALL')}
                  className={`text-left bg-paper dark:bg-zinc-900 rounded-2xl p-6 flex flex-col justify-between h-32 border transition-all cursor-pointer ${statusFilter === 'ALL' ? 'border-ink dark:border-zinc-200 ring-1 ring-ink dark:ring-zinc-200' : 'border-ink/15 dark:border-zinc-800 hover:border-ink/40 dark:hover:border-zinc-600'}`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-[#9b5de5] flex-shrink-0"></span>
                    <span className="lab-label text-[11px] text-smoke dark:text-zinc-400">Total Tracking</span>
                  </div>
                  <span className="text-4xl font-medium tracking-tightest text-ink dark:text-zinc-100">{documents.length}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleFilter('Safe')}
                  className={`text-left bg-mint dark:bg-emerald-950/40 rounded-2xl p-6 flex flex-col justify-between h-32 border transition-all cursor-pointer ${statusFilter === 'Safe' ? 'border-ink dark:border-emerald-300 ring-1 ring-ink dark:ring-emerald-300' : 'border-emerald-700/15 hover:border-emerald-700/40 dark:border-transparent dark:hover:border-emerald-700'}`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-emerald-600 dark:bg-emerald-400 flex-shrink-0"></span>
                    <span className="lab-label text-[11px] text-ink/85 dark:text-emerald-300">Safe</span>
                  </div>
                  <span className="text-4xl font-medium tracking-tightest text-ink dark:text-emerald-200">{safeCount}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleFilter('Upcoming')}
                  className={`text-left bg-meringue dark:bg-amber-950/40 rounded-2xl p-6 flex flex-col justify-between h-32 border transition-all cursor-pointer ${statusFilter === 'Upcoming' ? 'border-ink dark:border-amber-300 ring-1 ring-ink dark:ring-amber-300' : 'border-amber-700/15 hover:border-amber-700/40 dark:border-transparent dark:hover:border-amber-700'}`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-amber-600 dark:bg-[#ffb760] flex-shrink-0"></span>
                    <span className="lab-label text-[11px] text-ink/85 dark:text-amber-300">Upcoming</span>
                  </div>
                  <span className="text-4xl font-medium tracking-tightest text-ink dark:text-amber-200">{upcomingCount}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleFilter('Expired')}
                  className={`text-left bg-blush dark:bg-rose-950/40 rounded-2xl p-6 flex flex-col justify-between h-32 border transition-all cursor-pointer ${statusFilter === 'Expired' ? 'border-ink dark:border-rose-300 ring-1 ring-ink dark:ring-rose-300' : 'border-rose-700/15 hover:border-rose-700/40 dark:border-transparent dark:hover:border-rose-700'}`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-rose-600 dark:bg-rose-400 flex-shrink-0"></span>
                    <span className="lab-label text-[11px] text-ink/85 dark:text-rose-300">Expired</span>
                  </div>
                  <span className="text-4xl font-medium tracking-tightest text-ink dark:text-rose-200">{expiredCount}</span>
                </button>
              </div>

              {/* Document List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="lab-label text-xs text-smoke dark:text-zinc-400">
                    {statusFilter === 'ALL' ? 'Tracked Documents' : `${statusFilter} Documents`}
                  </h2>
                  <span className="lab-label text-[10px] text-smoke dark:text-zinc-500">
                    Showing {filteredDocuments.length} of {documents.length}
                  </span>
                </div>

                {filteredDocuments.length === 0 ? (
                  <div className="bg-paper dark:bg-zinc-900 border border-ink/5 dark:border-zinc-800 rounded-2xl p-10 text-center">
                    <p className="text-smoke dark:text-zinc-400 text-sm mb-4">
                      No documents in <span className="font-medium text-ink dark:text-zinc-200">{statusFilter}</span>.
                    </p>
                    <button
                      type="button"
                      onClick={() => setStatusFilter('ALL')}
                      className="px-5 py-2 rounded-full bg-ink dark:bg-zinc-100 text-paper dark:text-ink text-xs font-medium tracking-tightest hover:opacity-90 transition-opacity"
                    >
                      Show All Documents
                    </button>
                  </div>
                ) : (
                  filteredDocuments.map((doc) => {
                  const config = getStatusConfig(doc.status);
                  return (
                    <div
                      key={doc.id}
                      className="bg-paper dark:bg-zinc-900 border border-ink/15 dark:border-zinc-800 rounded-2xl p-6 sm:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 transition-colors hover:border-ink/35 dark:hover:border-zinc-700"
                    >
                      <div className="flex-1 min-w-0">
                        <h3 className="text-xl font-medium tracking-tightest text-ink dark:text-zinc-100 leading-snug mb-1 truncate">
                          {doc.document_type}
                        </h3>
                        <p className="lab-label text-[11px] text-smoke dark:text-zinc-500">
                          Added {format(new Date(doc.created_at), 'MMM d, yyyy')}
                        </p>
                      </div>

                      <div className="flex flex-row items-center gap-6 sm:gap-10 w-full md:w-auto">
                        <div className="flex flex-col">
                          <span className="lab-label text-[10px] text-smoke dark:text-zinc-500 mb-1">Expires</span>
                          <span className="font-medium text-ink dark:text-zinc-200 text-base tracking-tightest">
                            {format(new Date(doc.expiry_date), 'MMM d, yyyy')}
                          </span>
                        </div>

                        <div className="flex flex-col">
                          <span className="lab-label text-[10px] text-smoke dark:text-zinc-500 mb-1">Remaining</span>
                          <span className="font-medium text-base tracking-tightest text-ink dark:text-zinc-200">
                            {doc.days_remaining < 0 ? 'Expired' : `${doc.days_remaining}d`}
                          </span>
                        </div>

                        <div className={`hidden sm:flex px-4 py-1.5 rounded-full lab-label text-[11px] items-center gap-2 ${config.bg} ${config.text}`}>
                          <span className={`w-2.5 h-2.5 rounded-full ${config.dot}`}></span>
                          {config.label}
                        </div>

                        <button
                          onClick={() => handleDelete(doc.id)}
                          className="ml-auto md:ml-0 text-smoke dark:text-zinc-500 hover:text-ink dark:hover:text-zinc-200 bg-bone dark:bg-zinc-800 hover:bg-blush dark:hover:bg-zinc-700 p-2.5 rounded-full transition-colors flex-shrink-0"
                          title="Remove tracking"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
