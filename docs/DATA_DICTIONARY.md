# Data dictionary

Generated from `prisma/schema.prisma` by `scripts/gen-docs.py`. Money columns are `Decimal(14,2)` (naira, two decimal places). Ids are `cuid` strings. Times are stored in UTC and shown in Africa/Lagos.

## User

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key |
| name | String |  |
| email | String | unique |
| emailVerified | Boolean | default false |
| image | String? | optional |
| systemRole | SystemRole | default USER |
| createdAt | DateTime | default now() |
| updatedAt | DateTime |  |

## Session

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key |
| expiresAt | DateTime |  |
| token | String | unique |
| createdAt | DateTime | default now() |
| updatedAt | DateTime |  |
| ipAddress | String? | optional |
| userAgent | String? | optional |
| userId | String | foreign key |

## Account

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key |
| accountId | String |  |
| providerId | String |  |
| userId | String | foreign key |
| accessToken | String? | optional |
| refreshToken | String? | optional |
| idToken | String? | optional |
| accessTokenExpiresAt | DateTime? | optional |
| refreshTokenExpiresAt | DateTime? | optional |
| scope | String? | optional |
| password | String? | optional |
| createdAt | DateTime | default now() |
| updatedAt | DateTime |  |

## Verification

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key |
| identifier | String |  |
| value | String |  |
| expiresAt | DateTime |  |
| createdAt | DateTime | default now() |
| updatedAt | DateTime |  |

## Business

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| name | String |  |
| category | String |  |
| address | String? | optional |
| phone | String? | optional |
| email | String? | optional |
| currency | String | default "NGN" |
| timezone | String | default "Africa/Lagos" |
| isActive | Boolean | default true |
| createdAt | DateTime | default now() |
| updatedAt | DateTime |  |

## BusinessMembership

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| userId | String | foreign key |
| businessId | String | foreign key |
| role | Role |  |
| isActive | Boolean | default true |
| createdAt | DateTime | default now() |
| updatedAt | DateTime |  |

Unique together: (userId, businessId)

## Customer

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| businessId | String | foreign key |
| name | String |  |
| phone | String? | optional |
| email | String? | optional |
| address | String? | optional |
| createdAt | DateTime | default now() |
| updatedAt | DateTime |  |

## Supplier

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| businessId | String | foreign key |
| name | String |  |
| phone | String? | optional |
| email | String? | optional |
| address | String? | optional |
| createdAt | DateTime | default now() |
| updatedAt | DateTime |  |

## Product

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| businessId | String | foreign key |
| name | String |  |
| description | String? | optional |
| unitPrice | Decimal (Decimal(14, 2)) |  |
| isService | Boolean | default false |
| createdAt | DateTime | default now() |
| updatedAt | DateTime |  |

## Invoice

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| businessId | String | foreign key |
| customerId | String? | foreign key, optional |
| invoiceNumber | String |  |
| status | InvoiceStatus | default UNPAID |
| issueDate | DateTime |  |
| dueDate | DateTime |  |
| subtotal | Decimal (Decimal(14, 2)) |  |
| taxAmount | Decimal (Decimal(14, 2)) | default 0 |
| total | Decimal (Decimal(14, 2)) |  |
| amountPaid | Decimal (Decimal(14, 2)) | default 0 |
| notes | String? | optional |
| createdAt | DateTime | default now() |
| updatedAt | DateTime |  |

Unique together: (businessId, invoiceNumber)

## InvoiceItem

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| invoiceId | String | foreign key |
| productId | String? | foreign key, optional |
| description | String |  |
| quantity | Decimal (Decimal(12, 2)) |  |
| unitPrice | Decimal (Decimal(14, 2)) |  |
| lineTotal | Decimal (Decimal(14, 2)) |  |

## Payment

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| businessId | String | foreign key |
| customerId | String? | foreign key, optional |
| invoiceId | String? | foreign key, optional |
| reference | String |  |
| amount | Decimal (Decimal(14, 2)) |  |
| channel | PaymentChannel |  |
| status | TransactionStatus | default SUCCESSFUL |
| payerName | String? | optional |
| paidAt | DateTime |  |
| description | String? | optional |
| recordedById | String? | optional |
| createdAt | DateTime | default now() |
| updatedAt | DateTime |  |

Unique together: (businessId, reference)

## Transaction

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| businessId | String | foreign key |
| type | TransactionType |  |
| reference | String |  |
| amount | Decimal (Decimal(14, 2)) |  |
| channel | PaymentChannel |  |
| status | TransactionStatus | default SUCCESSFUL |
| reconStatus | ReconStatus | default UNMATCHED |
| description | String? | optional |
| transactionDate | DateTime |  |
| paymentId | String? | unique, foreign key, optional |
| incomeId | String? | unique, foreign key, optional |
| expenseId | String? | unique, foreign key, optional |
| voidedAt | DateTime? | optional |
| voidReason | String? | optional |
| recordedById | String? | optional |
| bankAccountId | String? | foreign key, optional |
| createdAt | DateTime | default now() |
| updatedAt | DateTime |  |

Unique together: (businessId, reference)

## Income

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| businessId | String | foreign key |
| customerId | String? | foreign key, optional |
| category | String |  |
| amount | Decimal (Decimal(14, 2)) |  |
| receivedAt | DateTime |  |
| description | String? | optional |
| createdAt | DateTime | default now() |
| updatedAt | DateTime |  |

## ExpenseCategory

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| businessId | String | foreign key |
| name | String |  |
| createdAt | DateTime | default now() |

Unique together: (businessId, name)

## Expense

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| businessId | String | foreign key |
| categoryId | String? | foreign key, optional |
| supplierId | String? | foreign key, optional |
| amount | Decimal (Decimal(14, 2)) |  |
| channel | PaymentChannel |  |
| spentAt | DateTime |  |
| description | String? | optional |
| receiptUrl | String? | optional |
| createdAt | DateTime | default now() |
| updatedAt | DateTime |  |

## BankStatementImport

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| businessId | String | foreign key |
| fileName | String |  |
| bankName | String? | optional |
| status | ImportStatus | default PROCESSING |
| rowCount | Int | default 0 |
| importedById | String? | optional |
| bankAccountId | String? | foreign key, optional |
| createdAt | DateTime | default now() |

## BankStatementRecord

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| businessId | String | foreign key |
| importId | String | foreign key |
| reference | String? | optional |
| amount | Decimal (Decimal(14, 2)) |  |
| narration | String? | optional |
| payerName | String? | optional |
| valueDate | DateTime |  |
| status | ReconStatus | default UNMATCHED |
| rowHash | String |  |
| createdAt | DateTime | default now() |

Unique together: (businessId, rowHash)

## Reconciliation

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| businessId | String | foreign key |
| importId | String? | foreign key, optional |
| runById | String? | optional |
| totalRecords | Int | default 0 |
| matchedCount | Int | default 0 |
| unmatchedCount | Int | default 0 |
| notes | String? | optional |
| createdAt | DateTime | default now() |

## ReconciliationMatch

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| reconciliationId | String | foreign key |
| transactionId | String? | foreign key, optional |
| recordId | String | foreign key |
| status | ReconStatus | default PENDING_REVIEW |
| confidence | Decimal (Decimal(5, 2)) |  |
| matchedAmount | Decimal (Decimal(14, 2)) |  |
| reasons | String? | optional |
| reviewedById | String? | optional |
| reviewedAt | DateTime? | optional |
| decisionNote | String? | optional |
| createdAt | DateTime | default now() |

## Notification

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| businessId | String | foreign key |
| userId | String? | foreign key, optional |
| type | NotificationType |  |
| title | String |  |
| message | String |  |
| isRead | Boolean | default false |
| createdAt | DateTime | default now() |

## AuditLog

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| businessId | String? | foreign key, optional |
| userId | String? | foreign key, optional |
| action | String |  |
| entity | String? | optional |
| entityId | String? | optional |
| details | Json? | optional |
| ipAddress | String? | optional |
| createdAt | DateTime | default now() |

## BankAccount

| Column | Type | Notes |
| --- | --- | --- |
| id | String | primary key, default cuid() |
| businessId | String | foreign key |
| bankName | String |  |
| accountName | String |  |
| accountNumber | String |  |
| nickname | String? | optional |
| isActive | Boolean | default true |
| createdAt | DateTime | default now() |
| updatedAt | DateTime |  |

Unique together: (businessId, bankName, accountNumber)

## Enums

- **SystemRole**: USER, SYSTEM_ADMIN
- **Role**: OWNER, ACCOUNTANT, CASHIER
- **PaymentChannel**: CASH, BANK_TRANSFER, POS, USSD, ONLINE, MOBILE_MONEY, CHEQUE, QR_CODE, OTHER
- **TransactionStatus**: SUCCESSFUL, PENDING, FAILED, VOID, REVERSED
- **TransactionType**: INCOME, EXPENSE
- **InvoiceStatus**: DRAFT, UNPAID, PARTIALLY_PAID, PAID, OVERDUE, VOID
- **ReconStatus**: MATCHED, UNMATCHED, PARTIALLY_MATCHED, DUPLICATE, PENDING_REVIEW, DISPUTED
- **ImportStatus**: PROCESSING, COMPLETED, FAILED
- **NotificationType**: RECONCILIATION_SUCCESS, UNMATCHED_PAYMENT, DUPLICATE_TRANSACTION, PENDING_PAYMENT, OVERDUE_INVOICE, OUTSTANDING_BALANCE, GENERAL
