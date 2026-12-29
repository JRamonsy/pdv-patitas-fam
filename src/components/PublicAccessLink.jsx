"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function PublicAccessLink() {
  const [authenticated, setAuthenticated] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/auth/me", { cache: "no-store", signal: controller.signal })
      .then((response) => setAuthenticated(response.ok))
      .catch(() => {});
    return () => controller.abort();
  }, []);
  return <Link href={authenticated ? "/pdv" : "/login"} className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#1c1c1e] px-4 text-xs font-bold text-white transition hover:bg-[#3a3a3c] sm:px-5 sm:text-sm">{authenticated ? "Ir a PDV" : "Iniciar sesión"}</Link>;
}
