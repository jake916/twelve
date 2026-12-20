"use client";

import "sileo/styles.css";
import { Toaster } from "sileo";

export default function ToastProvider() {
  return (
    <Toaster
      position="top-right"
      options={{
        roundness: 18,
      }}
    />
  );
}
