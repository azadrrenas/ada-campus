// English dictionary. `tr.ts` must define exactly the same keys (enforced by the type + tests/unit/i18n.test.ts).
export const en = {
  'app.tagline': 'Campus Inventory Management',

  // navigation
  'nav.dashboard': 'Dashboard', 'nav.products': 'Products', 'nav.categories': 'Categories', 'nav.suppliers': 'Suppliers',
  'nav.locations': 'Locations', 'nav.movements': 'Stock Movements', 'nav.receiving': 'Stock Receiving', 'nav.issuing': 'Stock Issuing',
  'nav.returns': 'Returns', 'nav.adjustments': 'Adjustments', 'nav.lowStock': 'Low Stock', 'nav.purchaseOrders': 'Purchase Orders',
  'nav.reports': 'Reports', 'nav.users': 'Users', 'nav.settings': 'Settings',

  // auth
  'auth.signIn': 'Sign in', 'auth.signingIn': 'Signing in…', 'auth.logout': 'Sign out', 'auth.email': 'Email', 'auth.password': 'Password',

  // common
  'common.activate': 'Activate', 'common.deactivate': 'Deactivate', 'common.all': 'All', 'common.apply': 'Apply', 'common.reset': 'Reset',
  'common.cancel': 'Cancel', 'common.close': 'Close', 'common.confirm': 'Confirm', 'common.save': 'Save', 'common.saving': 'Saving…',
  'common.working': 'Working…', 'common.edit': 'Edit', 'common.delete': 'Delete', 'common.search': 'Search', 'common.select': 'Select…',
  'common.name': 'Name', 'common.description': 'Description', 'common.email': 'Email', 'common.notes': 'Notes', 'common.status': 'Status',
  'common.stockStatus': 'Stock status', 'common.created': 'Created', 'common.date': 'Date', 'common.dateTime': 'Date & time',
  'common.from': 'From', 'common.to': 'To', 'common.user': 'User', 'common.quantity': 'Quantity', 'common.reference': 'Reference',
  'common.language': 'Language', 'common.loading': 'Loading…', 'common.menu': 'Menu', 'common.next': 'Next', 'common.previous': 'Previous',
  'common.pageOf': 'Page {page} of {pages}', 'common.showing': 'Showing {from}–{to} of {total}', 'common.noData': 'No data for this period',
  'common.emptyHint': 'Try changing or clearing the filters.', 'common.retry': 'Try again', 'common.viewAll': 'View all',

  // enums (labels only; DB values are never translated)
  'status.active': 'Active', 'status.inactive': 'Inactive',
  'stockStatus.IN_STOCK': 'In stock', 'stockStatus.LOW_STOCK': 'Low stock', 'stockStatus.OUT_OF_STOCK': 'Out of stock',
  'poStatus.DRAFT': 'Draft', 'poStatus.SENT': 'Sent', 'poStatus.PARTIALLY_RECEIVED': 'Partially received', 'poStatus.RECEIVED': 'Received', 'poStatus.CANCELLED': 'Cancelled',
  'movementType.RECEIPT': 'Receipt', 'movementType.ISSUE': 'Issue', 'movementType.RETURN': 'Return', 'movementType.ADJUSTMENT': 'Adjustment',
  'review.APPROVED': 'Approved', 'review.FLAGGED': 'Flagged', 'review.PENDING': 'Pending review',
  'role.storekeeper': 'Storekeeper', 'role.purchasing_officer': 'Purchasing Officer', 'role.manager': 'Manager', 'role.admin': 'Administrator',

  // toasts
  'toast.saved': 'Saved successfully.', 'toast.done': 'Done.',

  // validation
  'validation.required': 'This field is required.', 'validation.quantity': 'Please enter a valid quantity.', 'validation.number': 'Please enter a valid number.',
  'validation.email': 'Please enter a valid email address.', 'validation.tooLong': 'This value is too long.', 'validation.date': 'Please enter a valid date.',
  'validation.noItems': 'Add at least one product.', 'validation.password': 'Password must be at least 8 characters.', 'validation.passwordMatch': 'Passwords do not match.',

  // errors
  'error.page': 'Something went wrong while loading this page.',
  'error.UNKNOWN': 'An unexpected error occurred. Please try again.', 'error.VALIDATION': 'Please check the highlighted fields.',
  'error.FORBIDDEN': 'You are not authorized to perform this action.', 'error.INSUFFICIENT_STOCK': 'Insufficient stock at this location.',
  'error.INVALID_QUANTITY': 'Please enter a valid quantity.', 'error.INVALID_PRODUCT': 'The selected product is not valid.',
  'error.INVALID_LOCATION': 'The selected location is not valid.', 'error.INVALID_TYPE': 'Invalid movement type.', 'error.INVALID_DIRECTION': 'Please choose increase or decrease.',
  'error.RECIPIENT_REQUIRED': 'Please enter the department or recipient.', 'error.REASON_REQUIRED': 'Please enter a reason.',
  'error.LEDGER_IMMUTABLE': 'Stock movements cannot be changed or deleted. Post a correcting movement instead.',
  'error.INVALID_STATUS': 'Invalid status.', 'error.INVALID_MOVEMENT': 'Invalid movement.', 'error.ALREADY_REVIEWED': 'This adjustment has already been reviewed.',
  'error.INVALID_SUPPLIER': 'The selected supplier is not valid.', 'error.PO_NO_ITEMS': 'Add at least one product to the purchase order.',
  'error.DUPLICATE_PRODUCT': 'A product can only appear once per purchase order.', 'error.PO_NOT_FOUND': 'Purchase order not found.',
  'error.PO_NOT_EDITABLE': 'Only draft purchase orders can be edited.', 'error.INVALID_COST': 'Please enter a valid unit cost.',
  'error.PO_NOT_CANCELLABLE': 'This purchase order can no longer be cancelled.', 'error.PO_NOT_RECEIVABLE': 'This purchase order cannot receive items in its current status.',
  'error.INVALID_ITEM': 'Invalid purchase order item.', 'error.EXCEEDS_REMAINING': 'The received quantity exceeds the remaining purchase order quantity.',
  'error.SKU_EXISTS': 'SKU already exists.', 'error.DUPLICATE': 'A record with these values already exists.', 'error.NAME_EXISTS': 'This name already exists.',
  'error.IN_USE': 'This record is in use and cannot be removed.', 'error.INVALID_VALUE': 'One of the values is not valid.',
  'error.CATEGORY_IN_USE': 'This category still has products and cannot be deleted.', 'error.EMAIL_EXISTS': 'A user with this email already exists.',
  'error.INVALID_CREDENTIALS': 'Incorrect email or password.', 'error.ACCOUNT_INACTIVE': 'This account has been deactivated.',
  'error.CANNOT_DEMOTE_SELF': 'You cannot remove your own administrator access.', 'error.SERVICE_KEY_MISSING': 'The server is missing the SUPABASE_SERVICE_ROLE_KEY setting.',

  // dashboard
  'dashboard.welcome': 'Welcome back, {name}.', 'dashboard.totalProducts': 'Total products', 'dashboard.totalCategories': 'Total categories',
  'dashboard.totalSuppliers': 'Total suppliers', 'dashboard.totalUnits': 'Total stock units', 'dashboard.lowStock': 'Low stock products',
  'dashboard.outOfStock': 'Out-of-stock products', 'dashboard.pendingPOs': 'Pending purchase orders', 'dashboard.inventoryValue': 'Inventory value',
  'dashboard.quickActions': 'Quick actions', 'dashboard.recordReturn': 'Record Return', 'dashboard.createAdjustment': 'Create Adjustment',
  'dashboard.movementsOverTime': 'Stock movements over time (units per day)', 'dashboard.receivingVsIssuing': 'Receiving vs. issuing (units per week)',
  'dashboard.stockByCategory': 'Stock distribution by category', 'dashboard.lowestStock': 'Products with the lowest stock', 'dashboard.recentActivity': 'Recent activity',

  // products
  'product.product': 'Product', 'product.sku': 'SKU', 'product.unit': 'Unit', 'product.unitCost': 'Unit cost', 'product.unitCostHint': 'Optional. Used for stock valuation.',
  'product.minimumStock': 'Minimum stock', 'product.currentStock': 'Current stock', 'product.subtitle': 'Stock levels are calculated from the movement ledger and cannot be edited here.',
  'product.searchPlaceholder': 'Search by SKU or name…', 'product.add': 'Add Product', 'product.edit': 'Edit product', 'product.empty': 'No products found.',
  'product.information': 'Product information', 'product.stockSummary': 'Stock summary', 'product.totalStock': 'Total current stock',
  'product.stockByLocation': 'Stock by location', 'product.noStock': 'No stock in any location.', 'product.belowMinimum': 'This product is below its minimum stock level.',
  'product.movementHistory': 'Movement history', 'product.deactivateTitle': 'Deactivate product?', 'product.deactivateMsg': 'Inactive products cannot be used in new movements or purchase orders. History is kept.',
  'product.activateTitle': 'Activate product?', 'product.activateMsg': 'The product will be available for new movements and purchase orders again.',

  // categories / suppliers / locations
  'category.category': 'Category', 'category.products': 'Products', 'category.add': 'Add Category', 'category.edit': 'Edit category', 'category.empty': 'No categories found.',
  'category.subtitle': 'Group products into categories.', 'category.searchPlaceholder': 'Search categories…', 'category.deleteTitle': 'Delete category?',
  'category.deleteMsg': 'A category can only be deleted while it has no products.',
  'supplier.supplier': 'Supplier', 'supplier.add': 'Add Supplier', 'supplier.edit': 'Edit supplier', 'supplier.empty': 'No suppliers found.', 'supplier.subtitle': 'Companies that supply the campus stores.',
  'supplier.searchPlaceholder': 'Search by name, contact or email…', 'supplier.contactPerson': 'Contact person', 'supplier.phone': 'Phone', 'supplier.address': 'Address',
  'supplier.productsSupplied': 'Products supplied', 'supplier.purchaseOrders': 'Purchase orders', 'supplier.statusTitle': 'Change supplier status?',
  'supplier.statusMsg': 'Inactive suppliers cannot be used on new purchase orders.',
  'location.location': 'Location', 'location.add': 'Add Location', 'location.edit': 'Edit location', 'location.empty': 'No locations found.',
  'location.subtitle': 'Storage places. Stock is tracked separately for every product and location.', 'location.productsStored': 'Products', 'location.unitsStored': 'Units',
  'location.statusTitle': 'Change location status?', 'location.statusMsg': 'Inactive locations cannot be used for new movements.',

  // stock operations
  'stock.sourceLocation': 'Source location', 'stock.available': 'Available at this location', 'stock.direction': 'Direction', 'stock.increase': 'Increase (+)', 'stock.decrease': 'Decrease (−)',
  'stock.quantityReceived': 'Quantity received', 'stock.quantityReturned': 'Quantity returned', 'stock.adjustmentQuantity': 'Adjustment quantity',
  'stock.department': 'Department / recipient', 'stock.departmentPlaceholder': 'e.g. Chemistry Department', 'stock.reason': 'Reason', 'stock.returnReason': 'Return reason',
  'stock.responsibleUser': 'Responsible user', 'stock.timestampHint': 'Recorded automatically by the server when you submit.', 'stock.recent': 'Recent movements',
  'stock.belowMinimum': 'This product is below its minimum stock level.',
  'stock.success.RECEIPT': 'Stock received.', 'stock.success.ISSUE': 'Stock issued.', 'stock.success.RETURN': 'Return recorded.', 'stock.success.ADJUSTMENT': 'Adjustment posted.',
  'stock.submit.RECEIPT': 'Receive stock', 'stock.submit.ISSUE': 'Issue stock', 'stock.submit.RETURN': 'Record return', 'stock.submit.ADJUSTMENT': 'Post adjustment',
  'stock.subtitle.RECEIPT': 'Record goods received from suppliers. Creates a RECEIPT movement (+).',
  'stock.subtitle.ISSUE': 'Issue goods to departments. Creates an ISSUE movement (−) and is rejected if stock at the location is insufficient.',
  'stock.subtitle.RETURN': 'Record goods returned to inventory. Creates a RETURN movement (+); the original issue is never changed.',
  'stock.subtitle.ADJUSTMENT': 'Correct differences found in physical counts. Creates an ADJUSTMENT movement; nothing is ever overwritten.',
  'movements.type': 'Type', 'movements.reasonNotes': 'Reason / notes', 'movements.empty': 'No stock movements found.', 'movements.subtitle': 'The complete, immutable inventory ledger.',
  'movements.searchPlaceholder': 'Search reference, department or reason…',
  'adjustments.policy': 'Policy: storekeepers and administrators post adjustments; managers and administrators review them. Adjustments take effect immediately and are corrected only by further movements.',
  'adjustments.history': 'Adjustment history', 'adjustments.review': 'Review', 'adjustments.pendingReview': 'Awaiting review', 'adjustments.approveTitle': 'Approve adjustment?',
  'adjustments.approveMsg': 'This records your approval. Stock is not changed.', 'adjustments.flagTitle': 'Flag adjustment?', 'adjustments.flagMsg': 'This records that the adjustment needs follow-up. Stock is not changed.',
  'adjustments.reviewed': 'Review recorded.',

  // low stock
  'lowStock.subtitle': 'Products whose calculated stock is below the minimum level.', 'lowStock.shortage': 'Shortage', 'lowStock.locations': 'Stock locations',
  'lowStock.empty': 'No low-stock products.', 'lowStock.emptyHint': 'Everything is at or above its minimum level.',

  // purchase orders
  'po.subtitle': 'Order goods from suppliers and receive them in one or more deliveries.', 'po.create': 'Create Purchase Order', 'po.createSubtitle': 'Stock does not change until goods are actually received.',
  'po.edit': 'Edit', 'po.number': 'PO number', 'po.orderDate': 'Order date', 'po.expectedDelivery': 'Expected delivery', 'po.items': 'Items', 'po.addProduct': 'Add product',
  'po.orderedQty': 'Ordered', 'po.receivedQty': 'Received', 'po.remainingQty': 'Remaining', 'po.lineTotal': 'Line total', 'po.total': 'Total amount', 'po.progress': 'Received / ordered',
  'po.createdBy': 'Created by', 'po.empty': 'No purchase orders found.', 'po.searchPlaceholder': 'Search PO number or supplier…', 'po.saveDraft': 'Save draft',
  'po.markSent': 'Mark as sent', 'po.sendTitle': 'Mark as sent?', 'po.sendMsg': 'After sending, the order lines can no longer be edited. You can still receive goods or cancel it.', 'po.sent': 'Purchase order marked as sent.',
  'po.cancel': 'Cancel order', 'po.cancelTitle': 'Cancel purchase order?', 'po.cancelMsg': 'Cancelled orders cannot be received. This cannot be undone.', 'po.cancelled': 'Purchase order cancelled.',
  'po.lockedNotice': 'This order has been sent, so its original details are locked. Receive deliveries below; cancel it only if nothing has been received.',
  'po.receiveItems': 'Receive items', 'po.receiptLocation': 'Receiving location', 'po.receiveNow': 'Receive now', 'po.recordReceipt': 'Record receipt',
  'po.receiptRecorded': 'Receipt recorded and stock updated.', 'po.receiptHistory': 'Receipt history', 'po.noReceipts': 'No deliveries received yet.',

  // reports
  'reports.subtitle': 'Movement, inventory and stock value reports.', 'reports.exportCsv': 'Export CSV', 'reports.asOf': 'As of date', 'reports.totalReceipts': 'Total receipts',
  'reports.totalIssues': 'Total issues', 'reports.totalReturns': 'Total returns', 'reports.totalAdjustments': 'Net adjustments', 'reports.netMovement': 'Net movement',
  'reports.movementTotals': 'Units by movement type', 'reports.totalQuantity': 'Total quantity', 'reports.totalInventoryValue': 'Total inventory value',
  'reports.valueByCategory': 'Stock value by category', 'reports.valueByProduct': 'Stock value by product', 'reports.stockValue': 'Stock value',
  'reports.tab.movements': 'Stock movements', 'reports.tab.inventory': 'Inventory', 'reports.tab.value': 'Stock value',

  // users & settings
  'users.subtitle': 'Manage accounts and roles.', 'users.add': 'Add User', 'users.edit': 'Edit user', 'users.role': 'Role', 'users.you': 'you',
  'users.passwordHint': 'At least 8 characters.',
  'settings.subtitle': 'Your profile and preferences.', 'settings.profile': 'Profile', 'settings.security': 'Security', 'settings.changePassword': 'Change password',
  'settings.newPassword': 'New password', 'settings.confirmPassword': 'Confirm password', 'settings.languageHint': 'Your choice is remembered on this device.',
} as const;
