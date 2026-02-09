import { CreateOrder } from "../components/CreateOrder";
import { useNavigate } from "react-router-dom";

export default function CreateOrderPage() {
  const navigate = useNavigate();
  return <CreateOrder onCreated={() => navigate("/orders")} />;
}
