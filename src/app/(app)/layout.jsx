import { redirect } from "next/navigation";
import Navbar from "@/components/Navbar";
import { AuthProvider } from "@/components/AuthProvider";
import { getCurrentUser } from "@/lib/auth";

export default async function AppLayout({ children }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <AuthProvider user={user}>
      <Navbar />
      <main className="mx-auto w-full max-w-[1480px] px-4 pb-28 pt-[84px] sm:px-8 sm:pt-[100px] lg:px-8 lg:pb-10">
        {children}
      </main>
    </AuthProvider>
  );
}
