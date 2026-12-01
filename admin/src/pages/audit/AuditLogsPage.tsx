import React, { useEffect, useState } from 'react';
import { api } from '../../services/api/client.js';
import { useAdminAuthStore } from '../../store/authStore.js';
import { ClipboardList, Search, Loader2, Lock } from 'lucide-react';
import { toast } from 'sonner';

interface AuditLogEntry {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string | null;
    role: string;
  };
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const AuditLogsPage: React.FC = () => {
  const { user } = useAdminAuthStore();
  const isAdmin = user?.role === 'ADMIN';

  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ total: 0, page: 1, limit: 25, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [actionFilter, setActionFilter] = useState('');
  const [entityFilter, setEntityFilter] = useState('');

  const loadLogs = async (page = 1) => {
    setIsLoading(true);
    try {
      const params: Record<string, any> = { page, limit: 25 };
      if (actionFilter.trim()) params.action = actionFilter.trim();
      if (entityFilter.trim()) params.entity = entityFilter.trim();

      const res = await api.get('/audit-logs', { params });
      setLogs(res.data?.data || []);
      if (res.data?.pagination) {
        setPagination(res.data.pagination);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error?.message || 'Failed to load audit logs');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadLogs(1);
    } else {
      setIsLoading(false);
    }
  }, [isAdmin]);

  const handleFilterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadLogs(1);
  };

  if (!isAdmin) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
        <Lock className="w-8 h-8 text-amber-600 mx-auto" />
        <h1 className="text-lg font-bold text-slate-900">Administrator Access Required</h1>
        <p className="text-xs text-slate-500">
          Only users with the ADMIN role can inspect administrative audit logs.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Admin Audit Logs</h1>
        <p className="text-xs text-slate-500 mt-1">
          Chronological record of administrative changes ({pagination.total} entries)
        </p>
      </div>

      {/* Filters */}
      <form
        onSubmit={handleFilterSubmit}
        className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            placeholder="Filter by action (e.g. CREATE_STAFF)"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30"
          />
        </div>
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            placeholder="Filter by entity (e.g. User, Product, Order)"
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold"
        >
          Apply Filters
        </button>
      </form>

      {/* Logs Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="py-16 flex items-center justify-center text-slate-500 text-xs gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
            <span>Loading audit logs...</span>
          </div>
        ) : logs.length === 0 ? (
          <div className="py-16 text-center text-slate-500 space-y-2">
            <ClipboardList className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">No audit log entries found</p>
            <p className="text-xs text-slate-400">Events appear here as administrators perform tracked actions.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Timestamp</th>
                  <th className="py-3.5 px-5">Actor</th>
                  <th className="py-3.5 px-5">Action</th>
                  <th className="py-3.5 px-5">Entity</th>
                  <th className="py-3.5 px-5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {logs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/60 align-top">
                    <td className="py-3.5 px-5 whitespace-nowrap text-slate-500">
                      {new Date(entry.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="font-semibold text-slate-900">{entry.user?.name || 'Unknown'}</div>
                      <div className="text-[11px] text-slate-400">
                        {entry.user?.role} {entry.user?.email ? `• ${entry.user.email}` : ''}
                      </div>
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="inline-flex px-2.5 py-0.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-mono text-[11px] font-semibold">
                        {entry.action}
                      </span>
                    </td>
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-slate-800">{entry.entity}</div>
                      {entry.entityId && (
                        <div className="font-mono text-[11px] text-slate-400">{entry.entityId}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-5 max-w-md">
                      {entry.details ? (
                        <pre className="text-[11px] font-mono text-slate-600 bg-slate-50 border border-slate-100 rounded-lg p-2 overflow-x-auto">
                          {JSON.stringify(entry.details, null, 2)}
                        </pre>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs text-slate-600">
            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1 || isLoading}
                onClick={() => loadLogs(pagination.page - 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={pagination.page >= pagination.totalPages || isLoading}
                onClick={() => loadLogs(pagination.page + 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
