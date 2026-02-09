import { PackingStation } from "../components/PackingStation";
import { useAppContext } from "../layouts";

export default function PackingPage() {
  const { events } = useAppContext();
  return <PackingStation events={events} />;
}
