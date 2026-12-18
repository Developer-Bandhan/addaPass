import { AdminLogin } from "@/components/admin/admin-login";
import { BrandMark } from "@/components/ui/brand-mark";
import { SmoothHeight } from "@/components/ui/motion";

export default function AdminLoginPage() {
  return (
    <main className="stagger mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 px-4 py-8">
      <BrandMark subtitle="Admin" />
      <div className="rounded-2xl border border-stone-200 bg-white p-6">
        <SmoothHeight>
          <AdminLogin />
        </SmoothHeight>
      </div>
    </main>
  );
}
