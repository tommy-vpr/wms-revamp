import { OrdersDashboard } from "../components/OrdersDashboard";
import { useAppContext } from "../layouts";

export default function OrdersPage() {
  const { events } = useAppContext();
  return <OrdersDashboard events={events} />;
}
