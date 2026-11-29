import useSWR from "swr";
import { apiFetcher } from "@/lib/apiClient";

export interface AuditLog {
  _id: string;
  action: string;
  entity: string;
  entityId?: string;
  performedBy: {
    _id: string;
    username?: string;
    codeforcesHandle: string;
    avatar?: string;
    glyphAvatar?: string;
  } | null;
  performedByHandle: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

export interface AdminLogsResponse {
  logs: AuditLog[];
  total: number;
  limit: number;
  offset: number;
}

export type LogFilters = {
  action?: string;
  entity?: string;
  performedByHandle?: string;
  /** ISO times bounding when it happened. */
  from?: string;
  to?: string;
};

/** The logs query string for these filters and this page. */
export const logsUrl = (filters: LogFilters, limit: number, offset: number) => {
  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  for (const [key, value] of Object.entries(filters))
    if (value) query.set(key, value);
  return `/api/admin/logs?${query}`;
};

export function useAdminLogs(
  filters: LogFilters,
  limit: number,
  offset: number,
) {
  const { data, error, mutate, isLoading } = useSWR<AdminLogsResponse>(
    logsUrl(filters, limit, offset),
    apiFetcher,
    // a new filter or page keeps the old rows on screen until the new ones come
    { keepPreviousData: true },
  );

  return {
    logs: data?.logs || [],
    total: data?.total || 0,
    isLoading,
    isError: error,
    mutate,
  };
}
