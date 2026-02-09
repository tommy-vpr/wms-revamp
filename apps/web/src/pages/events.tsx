import { EventFeed } from "../components/EventFeed";
import { useAppContext } from "../layouts";

export default function EventsPage() {
  const { events } = useAppContext();
  return <EventFeed events={events} />;
}
