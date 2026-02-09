import { PickingStation } from "../components/PickingStation";
import { useAppContext } from "../layouts";

export default function PickingPage() {
  const { events } = useAppContext();
  return <PickingStation events={events} />;
}
