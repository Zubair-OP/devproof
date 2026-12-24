"use client";

import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { FormError } from "@/components/auth/auth-page";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";

interface ConfirmButtonProps {
  /** What stands on the button. */
  children: ReactNode;
  /** The question, and what will happen after a yes. */
  title: string;
  description: string;
  /** The button that says yes. It names the action, not only "OK". */
  action: string;
  /** For something that cannot be undone or that hurts somebody. */
  isDangerous?: boolean;
  success: string;
  onConfirm: () => Promise<unknown>;
}

/** A button that asks first. An error stays in the dialog, so the admin can read it and try again. */
export function ConfirmButton(props: ConfirmButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    setIsWorking(true);
    setError("");
    try {
      await props.onConfirm();
      setIsOpen(false);
      toast.success(props.success);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "Something went wrong.");
    } finally {
      setIsWorking(false);
    }
  }

  return (
    <>
      <Button
        variant="ghost"
        onClick={() => {
          setError("");
          setIsOpen(true);
        }}
      >
        {props.children}
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent title={props.title} description={props.description}>
          <div className="grid gap-5">
            <FormError>{error}</FormError>
            <div className="flex flex-wrap justify-end gap-2">
              <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
              <Button
                variant={props.isDangerous ? "destructive" : "default"}
                disabled={isWorking}
                onClick={() => void confirm()}
              >
                {isWorking ? "Working" : props.action}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
