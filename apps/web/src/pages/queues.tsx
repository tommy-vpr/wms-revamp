import { QueueDashboard } from "../components/QueueDashboard";
import { useAppContext } from "../layouts";

export default function QueuesPage() {
  const { events } = useAppContext();
  return <QueueDashboard events={events} />;
}
