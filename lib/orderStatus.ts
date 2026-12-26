// What a customer sees, from the internal Lob status of an order.
export type CustomerStatus =
  | "awaiting_payment"
  | "processing"
  | "printing"
  | "on_the_way"
  | "delivered"
  | "returned"
  | "problem"
  | "refunded";

export function customerStatus(lobStatus: string | null, refundedAt: string | null): CustomerStatus {
  if (refundedAt) return "refunded";
  switch (lobStatus) {
    case "created":
      return "printing";
    case "mailed":
    case "in_transit":
    case "in_local_area":
    case "processed_for_delivery":
      return "on_the_way";
    case "delivered":
      return "delivered";
    case "returned":
      return "returned";
    case "failed":
    case "needs_review":
      return "problem";
    default:
      return "processing"; // pending, retrying, unknown
  }
}

export const STATUS_TEXT: Record<CustomerStatus, string> = {
  awaiting_payment: "Waiting for payment",
  processing: "Payment received, preparing your postcard",
  printing: "Being printed",
  on_the_way: "In the mail",
  delivered: "Delivered",
  returned: "Returned to sender",
  problem: "We hit a problem and are looking into it",
  refunded: "Refunded",
};
