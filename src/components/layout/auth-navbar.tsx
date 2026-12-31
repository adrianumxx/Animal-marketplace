"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { api, isSignedOut, type AppUser } from "@/lib/api-client";
import { Navbar } from "./navbar";

function forgetSession() {
  localStorage.removeItem("pt_token");
  localStorage.removeItem("pt_user");
}

export function AuthNavbar({ locale }: { locale: string }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!localStorage.getItem("pt_token")) return;
    api.auth.me()
      .then((me) => {
        setUser(me);
        localStorage.setItem("pt_user", JSON.stringify(me));
      })
      .catch((error) => {
        if (!isSignedOut(error)) return; // a network fault is not a logout
        forgetSession();
        setUser(null);
      });
  }, [pathname]);

  const logout = async () => {
    try {
      await api.auth.logout();
    } catch (error) {
      toast.error((error as Error).message); // the session cookie is still valid
      return;
    }
    forgetSession();
    setUser(null);
    router.push(`/${locale}`);
    router.refresh();
  };

  return <Navbar locale={locale} user={user} onLogout={logout} />;
}
