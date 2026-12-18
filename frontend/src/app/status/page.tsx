import { SystemStatus } from "@/components/system-status";

export default function StatusPage() {
  return (
    <main className="mx-auto w-full max-w-sm flex-1 space-y-6 px-5 py-12">
      <h1 className="text-2xl font-bold">System status</h1>
      <SystemStatus />
    </main>
  );
}
