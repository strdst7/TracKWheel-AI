"use client";

import React from "react";
import { PorterPhone } from "@/components/PorterPhone";

export default function MobilePorterPage() {
  return (
    <div className="min-h-screen bg-neutral-200 flex items-start sm:items-center justify-center sm:py-8">
      <PorterPhone className="w-full sm:w-[390px] min-h-screen sm:min-h-[760px] sm:rounded-[2.5rem] sm:border-8 sm:border-neutral-900 shadow-2xl" />
    </div>
  );
}
