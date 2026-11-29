"use client";

import { useState } from "react";
import { useAdminStats } from "@/hooks/admin/useAdminStats";
import { AdminDashboardView } from "@/components/features/admin";
import { AdminState, AdminRetry } from "@/components/features/admin/AdminState";
import { PageHead } from "@/components/ui/kit";

const RANGES = [7, 30, 90] as const;

export default function AdminDashboardClient() {
  const [days, setDays] = useState<(typeof RANGES)[number]>(7);
  const { stats, isLoading, isError, mutate } = useAdminStats(days);

  return (
    <>
      <PageHead eyebrow="Admin" title="Overview">
        <div
          role="tablist"
          aria-label="Range"
          className="u-tabs overflow-y-hidden"
        >
          {RANGES.map((range) => (
            <button
              key={range}
              type="button"
              role="tab"
              aria-selected={days === range}
              onClick={() => setDays(range)}
            >
              {range} days
            </button>
          ))}
        </div>
      </PageHead>
      {isError ? (
        <AdminState
          tone="error"
          title="The overview did not load"
          description="The statistics service did not answer. Try again in a minute."
          action={<AdminRetry onRetry={() => mutate()} />}
        />
      ) : (
        <AdminDashboardView stats={stats} statsLoading={isLoading} />
      )}
    </>
  );
}
