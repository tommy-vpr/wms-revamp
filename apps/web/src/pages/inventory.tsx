import { InventoryDashboard } from "../components/InventoryDashboard";
import { useAppContext } from "../layouts";

export default function InventoryPage() {
  const { events } = useAppContext();
  return <InventoryDashboard events={events} />;
}
