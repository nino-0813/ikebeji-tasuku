import { StickyDesk } from "@/components/StickyDesk";
import { getTasks } from "@/lib/data";
import { dockToday } from "@/lib/dock-project";
export default async function StickiesPage() {
  return <StickyDesk tasks={await getTasks()} today={dockToday()}/>;
}
