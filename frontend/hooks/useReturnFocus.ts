import { useRef } from "react";

/**
 * Gives the focus back to whatever opened a dialog. Radix does this only for a
 * dialog with its own trigger; opened from state it drops the focus on the
 * page. A menu item or a choice in a select is gone by then, so the button
 * that opened it takes the focus.
 * Spread the result on the dialog's content.
 */
export function useReturnFocus() {
  const opener = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus: () => {
      const active = document.activeElement;
      const button = active
        ?.closest("[role=menu]")
        ?.getAttribute("aria-labelledby");
      const list = active?.closest("[role=listbox]")?.id;
      const from = button
        ? document.getElementById(button)
        : list
          ? document.querySelector(`[aria-controls="${list}"]`)
          : active;
      opener.current = from instanceof HTMLElement ? from : null;
    },
    onCloseAutoFocus: (event: Event) => {
      const to = opener.current;
      if (!to?.isConnected || to === document.body) return;
      event.preventDefault();
      to.focus();
    },
  };
}
