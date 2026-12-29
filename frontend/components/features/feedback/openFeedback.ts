export const FEEDBACK_EVENT = "upsolve:feedback";

/** Opens the feedback form on the page being shown. Waits until the menu it is
 *  called from has slid away and given the focus back, so that closing the form
 *  lands on the menu's button again. */
export const openFeedback = () =>
  setTimeout(() => dispatchEvent(new Event(FEEDBACK_EVENT)), 250);
