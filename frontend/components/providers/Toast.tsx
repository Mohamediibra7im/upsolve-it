"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Check, CircleAlert, Info, TriangleAlert, X } from "lucide-react";

type ToastVariant = "default" | "success" | "warning" | "destructive";

type ToastItem = {
  id: string;
  title?: string;
  description?: string;
  variant?: ToastVariant;
  durationMs?: number;
  /** One thing to do about it; doing it closes the toast. */
  action?: { label: string; run: () => void };
};

type ToastContextValue = {
  toast: (item: Omit<ToastItem, "id">) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

// Problems stay longer than confirmations: they take longer to read and act on.
const DURATION: Record<ToastVariant, number> = {
  default: 4000,
  success: 4000,
  warning: 6000,
  destructive: 8000,
};
const MAX_VISIBLE = 3;
/** As long as u-toast-out in globals.css. */
const LEAVING_MS = 180;

const ICON: Record<ToastVariant, typeof Check> = {
  default: Info,
  success: Check,
  warning: TriangleAlert,
  destructive: CircleAlert,
};

export const ToastProvider = ({ children }: { children: React.ReactNode }) => {
  const [items, setItems] = useState<ToastItem[]>([]);

  const remove = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const toast = useCallback((item: Omit<ToastItem, "id">) => {
    const id = Math.random().toString(36).slice(2);
    setItems((prev) =>
      [
        // the same message again replaces the one on screen instead of stacking
        ...prev.filter(
          (i) => i.title !== item.title || i.description !== item.description,
        ),
        { ...item, id },
      ].slice(-MAX_VISIBLE),
    );
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* The window's own corner: clear of the page's main action, which sits
          top right, and in place on a full-screen page too. */}
      <div role="region" aria-label="Notifications" className="u-toasts">
        {items.map((item) => (
          <ToastCard key={item.id} item={item} onClose={remove} />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
};

const ToastCard = ({
  item,
  onClose,
}: {
  item: ToastItem;
  onClose: (id: string) => void;
}) => {
  const { id, title, description, action, variant = "default" } = item;
  const Icon = ICON[variant];
  const duration = item.durationMs ?? DURATION[variant];

  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => onClose(id), LEAVING_MS);
    return () => window.clearTimeout(timer);
  }, [leaving, id, onClose]);

  // The clock stops while the pointer or the keyboard focus is on the toast.
  const [paused, setPaused] = useState(false);
  const remaining = useRef(duration);
  useEffect(() => {
    if (paused) return;
    const started = Date.now();
    const timer = window.setTimeout(() => setLeaving(true), remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current -= Date.now() - started;
    };
  }, [paused]);

  return (
    <div
      role={variant === "destructive" ? "alert" : "status"}
      data-variant={variant}
      data-leaving={leaving || undefined}
      className="u-toast"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* the clock: the colour darkens from the left as time runs */}
      <i
        className="u-toast__clock"
        style={{
          animationDuration: `${duration}ms`,
          animationPlayState: paused ? "paused" : "running",
        }}
      />
      <Icon aria-hidden="true" />
      <div className="u-toast__text">
        {title && <b>{title}</b>}
        {description && <span>{description}</span>}
      </div>
      {action && (
        <button
          type="button"
          className="u-btn u-toast__act"
          onClick={() => {
            action.run();
            setLeaving(true);
          }}
        >
          {action.label}
        </button>
      )}
      <button
        type="button"
        aria-label="Close notification"
        className="u-toast__close"
        onClick={() => setLeaving(true)}
      >
        <X />
      </button>
    </div>
  );
};
