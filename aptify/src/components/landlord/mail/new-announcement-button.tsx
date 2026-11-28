"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { UnitOption } from "@/lib/announcements";
import { ComposeDialog } from "./compose-dialog";

// The "New announcement" button at the top of Mail. It opens the composer as an overlay.
export function NewAnnouncementButton({
  propertyId,
  units,
}: {
  propertyId: string;
  units: UnitOption[];
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        + New announcement
      </Button>
      {open && (
        <ComposeDialog propertyId={propertyId} units={units} onClose={() => setOpen(false)} />
      )}
    </>
  );
}