"use client";
import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn-gold flex-1">
      <Printer className="size-4" /> Print / save PDF
    </button>
  );
}
