

## Bug 1: Concurrent issues could push stock below zero

**Problem:** When two users issued the same product at the same time, both requests
passed the "enough stock" check, and the stock could become negative.

**Cause:** The stock check and the movement insert were separate queries. Both
requests read the same old stock value (race condition).

**Fix:** The check and the insert were moved into a single database transaction.
The relevant product/location row is locked with `SELECT ... FOR UPDATE`, so the
second request waits for the first to finish and then sees the updated stock.

**Result:** Insufficient stock returns "Insufficient stock at this location." and
stock never goes negative.

---

## Bug 2: Purchase order receipts could exceed the remaining quantity

**Problem:** With 60 units remaining on an order, it was possible to receive 80
units, and the order status was updated incorrectly.

**Cause:** The received quantity was only validated in the frontend form, with no
server-side check.

**Fix:** Added a server-side check against `ordered_quantity - received_quantity`.
The receipt record, the RECEIPT stock movement, and the PO status update now run
in a single transaction.

**Result:** Over-receiving is rejected. Partial deliveries set the status to
PARTIALLY_RECEIVED, and receiving the full quantity sets it to RECEIVED.