import {
  orderRepository,
  productRepository,
  pickListRepository,
  packingRepository,
  shippingRepository,
} from "@wms/db";
import { publish, CHANNELS } from "@wms/pubsub";
import type { Job } from "bullmq";

interface OrderJobData {
  taskId: string;
  name: string;
  type: string;
  orderId: string;
  orderNumber: string;
}

const CARRIERS = [
  { carrier: "usps", service: "priority", rate: 8.95, days: 3 },
  { carrier: "ups", service: "ground", rate: 12.5, days: 5 },
  { carrier: "fedex", service: "express", rate: 24.99, days: 2 },
  { carrier: "usps", service: "ground", rate: 5.99, days: 7 },
  { carrier: "ups", service: "express", rate: 29.99, days: 1 },
];

export async function processOrderFulfillment(job: Job<OrderJobData>) {
  const { orderId, orderNumber } = job.data;
  console.log(`\n🛒 Processing order: ${orderNumber}`);

  const order = await orderRepository.findById(orderId);
  if (!order) throw new Error(`Order ${orderId} not found`);

  // ═══ STEP 1: Processing ═══
  await orderRepository.updateStatus(orderId, "processing", {
    processedAt: new Date(),
  });
  await publish(CHANNELS.TASKS, "order:processing", {
    orderId,
    orderNumber,
    status: "processing",
    previousStatus: "pending",
    message: "Order received, generating pick list",
  });
  await job.updateProgress(10);
  await delay(800);

  // ═══ STEP 2: Generate Pick List ═══
  const pickItems = order.lines.map((l: any) => ({
    productId: l.productId,
    quantity: l.quantity,
  }));

  const pickList = await pickListRepository.create(orderId, pickItems);

  await publish(CHANNELS.TASKS, "picklist:generated", {
    pickListId: pickList.id,
    orderId,
    orderNumber,
    itemCount: pickList.items.length,
    items: pickList.items.map((item: any) => ({
      sku: item.product.sku,
      name: item.product.name,
      quantity: item.quantity,
      location: item.product.location,
    })),
  });
  console.log(`  📋 Pick list generated: ${pickList.items.length} items`);
  await job.updateProgress(20);
  await delay(1000);

  // ═══ STEP 3: Pick Each Item ═══
  await pickListRepository.updateStatus(pickList.id, "in_progress", {
    startedAt: new Date(),
  });
  await orderRepository.updateStatus(orderId, "picking");

  for (let i = 0; i < pickList.items.length; i++) {
    const item = pickList.items[i] as any;
    await delay(1200);

    await pickListRepository.markItemPicked(item.id);

    await publish(CHANNELS.TASKS, "picklist:item_picked", {
      pickListId: pickList.id,
      orderNumber,
      sku: item.product.sku,
      name: item.product.name,
      quantity: item.quantity,
      location: item.product.location,
      progress: Math.round(((i + 1) / pickList.items.length) * 100),
    });

    console.log(
      `  📦 Picked: ${item.product.sku} (${item.quantity}x) from ${item.product.location} — ${i + 1}/${pickList.items.length}`,
    );
    const pickProgress = 20 + ((i + 1) / pickList.items.length) * 25;
    await job.updateProgress(Math.round(pickProgress));
  }

  await pickListRepository.updateStatus(pickList.id, "completed", {
    completedAt: new Date(),
  });

  await publish(CHANNELS.TASKS, "picklist:completed", {
    pickListId: pickList.id,
    orderNumber,
    message: `All ${pickList.items.length} items picked`,
  });

  await orderRepository.updateStatus(orderId, "picked");
  await publish(CHANNELS.TASKS, "order:picked", {
    orderId,
    orderNumber,
    status: "picked",
    previousStatus: "picking",
    message: `${pickList.items.length} item(s) picked and ready for packing`,
  });
  await job.updateProgress(50);
  await delay(600);

  // ═══ STEP 4: Packing ═══
  const packingTask = await packingRepository.create(orderId);

  await packingRepository.updateStatus(packingTask.id, "in_progress", {
    startedAt: new Date(),
  });
  await orderRepository.updateStatus(orderId, "packing");
  await publish(CHANNELS.TASKS, "packing:started", {
    packingTaskId: packingTask.id,
    orderNumber,
    status: "in_progress",
  });
  console.log(`  📦 Packing started`);
  await delay(800);

  // Verify each item during packing
  for (let i = 0; i < order.lines.length; i++) {
    await delay(800);
    const line = order.lines[i] as any;

    await publish(CHANNELS.TASKS, "packing:item_verified", {
      packingTaskId: packingTask.id,
      orderNumber,
      sku: line.product.sku,
      name: line.product.name,
      progress: Math.round(((i + 1) / order.lines.length) * 100),
    });

    console.log(`  ✅ Verified: ${line.product.sku}`);
    const packProgress = 50 + ((i + 1) / order.lines.length) * 20;
    await job.updateProgress(Math.round(packProgress));
  }

  const weight = +(Math.random() * 10 + 1).toFixed(2);
  const dimensions = {
    length: Math.round(Math.random() * 20 + 6),
    width: Math.round(Math.random() * 15 + 4),
    height: Math.round(Math.random() * 10 + 2),
  };

  await packingRepository.updateStatus(packingTask.id, "completed", {
    completedAt: new Date(),
    weight,
  });

  await publish(CHANNELS.TASKS, "packing:completed", {
    packingTaskId: packingTask.id,
    orderNumber,
    status: "completed",
    weight,
    dimensions,
  });

  await orderRepository.updateStatus(orderId, "packed");
  await publish(CHANNELS.TASKS, "order:packed", {
    orderId,
    orderNumber,
    status: "packed",
    previousStatus: "picked",
    message: `Packed — ${weight}lbs (${dimensions.length}x${dimensions.width}x${dimensions.height}in)`,
  });
  await job.updateProgress(75);
  await delay(500);

  // ═══ STEP 5: Create Shipping Label ═══
  const selectedCarrier = CARRIERS[Math.floor(Math.random() * CARRIERS.length)];
  const trackingNumber = `${selectedCarrier.carrier.toUpperCase()}${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  const label = await shippingRepository.create({
    orderId,
    carrier: selectedCarrier.carrier,
    service: selectedCarrier.service,
    trackingNumber,
    rate: selectedCarrier.rate,
    estimatedDays: selectedCarrier.days,
    labelUrl: `https://labels.example.com/${trackingNumber}.pdf`,
  });

  await publish(CHANNELS.TASKS, "shipping:label_created", {
    labelId: label.id,
    orderId,
    orderNumber,
    carrier: selectedCarrier.carrier,
    service: selectedCarrier.service,
    trackingNumber,
    rate: selectedCarrier.rate,
    estimatedDays: selectedCarrier.days,
  });

  console.log(
    `  🏷️  Label: ${selectedCarrier.carrier.toUpperCase()} ${selectedCarrier.service} — ${trackingNumber} ($${selectedCarrier.rate})`,
  );
  await job.updateProgress(90);
  await delay(600);

  // ═══ STEP 6: Ship ═══
  await orderRepository.updateStatus(orderId, "shipped", {
    shippedAt: new Date(),
  });
  await publish(CHANNELS.TASKS, "order:shipped", {
    orderId,
    orderNumber,
    status: "shipped",
    previousStatus: "packed",
    message: `Shipped via ${selectedCarrier.carrier.toUpperCase()} ${selectedCarrier.service} — ${trackingNumber}`,
  });
  await delay(400);

  // ═══ STEP 7: Release inventory + complete ═══
  for (const line of order.lines) {
    await productRepository.releaseReserved(line.productId, line.quantity);
  }

  await orderRepository.updateStatus(orderId, "completed");
  await publish(CHANNELS.TASKS, "order:completed", {
    orderId,
    orderNumber,
    status: "completed",
    previousStatus: "shipped",
    message: "Order fulfilled successfully",
  });
  await job.updateProgress(100);

  console.log(`  🎉 ${orderNumber} completed!\n`);
  return { orderNumber, trackingNumber, carrier: selectedCarrier.carrier };
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
