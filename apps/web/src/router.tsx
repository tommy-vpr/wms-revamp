import { createBrowserRouter, Navigate } from "react-router-dom";
import { AppLayout } from "./layouts/AppLayout";

// Pages
import OrdersPage from "./pages/orders";
import CreateOrderPage from "./pages/create";
import PickingPage from "./pages/picking";
import PackingPage from "./pages/packing";
import InventoryPage from "./pages/inventory";
import QueuesPage from "./pages/queues";
import EventsPage from "./pages/events";

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: "/", element: <Navigate to="/orders" replace /> },
      { path: "/orders", element: <OrdersPage /> },
      { path: "/create", element: <CreateOrderPage /> },
      { path: "/picking", element: <PickingPage /> },
      { path: "/packing", element: <PackingPage /> },
      { path: "/inventory", element: <InventoryPage /> },
      { path: "/queues", element: <QueuesPage /> },
      { path: "/events", element: <EventsPage /> },
    ],
  },
]);
