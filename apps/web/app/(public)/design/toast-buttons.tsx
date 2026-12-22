"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function ToastButtons() {
  return (
    <>
      <Button variant="outline" onClick={() => toast.success("Post published.")}>
        Success toast
      </Button>
      <Button
        variant="outline"
        onClick={() => toast.error("The post was not saved. Check your connection.")}
      >
        Error toast
      </Button>
    </>
  );
}
