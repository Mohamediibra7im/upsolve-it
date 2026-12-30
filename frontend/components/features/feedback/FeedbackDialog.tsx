"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import FeedbackForm from "./FeedbackForm";
import { FEEDBACK_EVENT } from "./openFeedback";

/** The form over whatever page someone is on. Mounted once, in the layout. */
export default function FeedbackDialog() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    addEventListener(FEEDBACK_EVENT, show);
    return () => removeEventListener(FEEDBACK_EVENT, show);
  }, []);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tell us</DialogTitle>
          <DialogDescription className="t-muted">
            A bug, an idea or a question. We see which page you are on.
          </DialogDescription>
        </DialogHeader>
        <FeedbackForm />
      </DialogContent>
    </Dialog>
  );
}
