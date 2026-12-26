"use client";

import { useEffect } from "react";

export default function PWARegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    const registerWorker = async () => {
      try {
        await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
        });

        console.log("QMQBank Service Worker registered");
      } catch (error) {
        console.error("Service Worker registration failed:", error);
      }
    };

    void registerWorker();
  }, []);

  return null;
}
