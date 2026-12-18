import { ActivityList } from "@/components/admin/activity-list";
import { PageTitle } from "@/components/admin/parts";

export default function AdminActivityPage() {
  return (
    <div className="stagger space-y-4">
      <PageTitle title="Activity" />
      <ActivityList />
    </div>
  );
}
