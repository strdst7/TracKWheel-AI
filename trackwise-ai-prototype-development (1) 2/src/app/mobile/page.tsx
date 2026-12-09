"use client";

import { PorterPhone } from "@/components/PorterPhone";

export default function MobilePorterPage() {
  return (
    <div className="mobile-backdrop">
      <PorterPhone className="w-full max-w-[410px] min-h-[740px] rounded-[22px] border border-border shadow-xl shadow-slate-300/25" />
    </div>
  );
}
