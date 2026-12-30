import { useState } from "react";
import useSWR from "swr";
import { useToast } from "@/components/providers/Toast";
import { apiFetcher } from "@/lib/apiClient";

/**
 * One admin page's data. What is on screen stays there while a filter, a page
 * or a refresh loads, and also when a refresh fails.
 */
export function useAdmin<T>(path: string, refreshMs = 0) {
  const { data, error, isValidating, mutate } = useSWR<T>(
    `/api/admin/${path}`,
    apiFetcher,
    {
      keepPreviousData: true,
      revalidateOnFocus: false,
      refreshInterval: refreshMs,
      refreshWhenHidden: false,
    },
  );
  return { data, error, busy: isValidating, mutate };
}

/** Runs one change, says how it went, and tells which one is running. */
export function useAct() {
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const act = async <R>(
    key: string,
    work: () => Promise<R>,
    /** What to say when it worked. */
    done: string | ((result: R) => { title: string; description?: string }),
    /** What to say when it did not. */
    failed: string,
  ) => {
    setBusy(key);
    try {
      const result = await work();
      toast({
        ...(typeof done === "string" ? { title: done } : done(result)),
        variant: "success",
        durationMs: 4000,
      });
      return true;
    } catch (error) {
      toast({
        title: failed,
        description:
          error instanceof Error ? error.message : "Try again in a minute.",
        variant: "destructive",
        durationMs: 5000,
      });
      return false;
    } finally {
      setBusy(null);
    }
  };
  return { busy, act };
}
