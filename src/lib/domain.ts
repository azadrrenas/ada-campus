// Language-neutral enum codes shared by DB, server and UI.
export const MOVEMENT_TYPES = ['RECEIPT', 'ISSUE', 'RETURN', 'ADJUSTMENT'] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export const PO_STATUSES = ['DRAFT', 'SENT', 'PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'] as const;
export type PoStatus = (typeof PO_STATUSES)[number];

export const STOCK_STATUSES = ['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK'] as const;
export type StockStatus = (typeof STOCK_STATUSES)[number];

export const ACTIVE_STATUSES = ['active', 'inactive'] as const;

/** Signed quantity convention: receipts/returns are +, issues are -, adjustments carry their own sign. */
export function signedQuantity(type: MovementType, quantity: number, direction?: 'INCREASE' | 'DECREASE'): number {
  if (!Number.isInteger(quantity) || quantity <= 0) throw new Error('INVALID_QUANTITY');
  if (type === 'ISSUE') return -quantity;
  if (type === 'ADJUSTMENT') {
    if (direction !== 'INCREASE' && direction !== 'DECREASE') throw new Error('INVALID_DIRECTION');
    return direction === 'INCREASE' ? quantity : -quantity;
  }
  return quantity;
}

export function onHand(signedQuantities: number[]): number {
  return signedQuantities.reduce((a, b) => a + b, 0);
}

export function stockStatus(total: number, minimum: number): StockStatus {
  if (total <= 0) return 'OUT_OF_STOCK';
  return total < minimum ? 'LOW_STOCK' : 'IN_STOCK';
}

export function poStatusAfterReceipt(lines: { ordered: number; received: number }[]): PoStatus {
  const open = lines.reduce((a, l) => a + (l.ordered - l.received), 0);
  const got = lines.reduce((a, l) => a + l.received, 0);
  return open === 0 ? 'RECEIVED' : got > 0 ? 'PARTIALLY_RECEIVED' : 'SENT';
}
