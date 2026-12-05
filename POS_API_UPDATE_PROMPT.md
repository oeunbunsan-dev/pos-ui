# Prompt: Update Elysia `pos-api` to Support All `pos-ui` Features

Copy and paste the prompt below into your **Elysia (`pos-api`)** workspace to update the backend API, database schema, validation, authentication/RBAC, and seed data so it matches every feature implemented in `pos-ui/src/shared/features/`.

---

## Prompt

You are updating an existing **ElysiaJS (Bun + TypeScript)** backend project (`pos-api`) so that it fully supports all frontend features implemented in `pos-ui/src/shared/features/`.

Before making changes:
1. Inspect the existing `pos-api` directory structure, database/ORM setup (Prisma / Drizzle / Mongoose / SQL), auth/JWT plugin, error handling, and response envelope conventions.
2. Preserve existing working conventions (folder layout, ORM, Elysia plugins, Swagger/OpenAPI docs) and extend them cleanly rather than rewriting from scratch.
3. Ensure CORS allows the Next.js frontend (`http://localhost:3000`) with `Authorization: Bearer <token>` and `Content-Type: application/json`.

---

### Standard Response & Error Conventions

- **Auth header**: `Authorization: Bearer <accessToken>` on all protected routes.
- **Standard paginated list response**:
  ```json
  {
    "data": [],
    "meta": {
      "total": 80,
      "page": 1,
      "limit": 9,
      "totalPages": 9
    }
  }
  ```
- **Standard error response** (matches `pos-ui/src/shared/apis/core.ts`):
  ```json
  {
    "message": "Human-readable error message",
    "statusCode": 400
  }
  ```

---

### Feature-by-Feature API & Schema Specification

#### 1. Authentication (`features/auth`)
- `POST /auth/register`
  - Body: `{ name: string, email: string, password: string }`
  - Hashes password, creates user/employee record, returns `{ message, data: { id, name, email, role } }`.
- `POST /auth/login`
  - Body: `{ email: string, password: string }`
  - Verifies credentials & checks `active === true`.
  - Returns `{ accessToken, refreshToken, user: { id, name, username, email, role, location, permissions } }`.
- `POST /auth/refresh`
  - Body: `{ refreshToken: string }`
  - Returns new `{ accessToken, refreshToken }`.
- `POST /auth/logout` (protected)
  - Invalidates refresh token (if persisted) and returns `{ message: "Logged out" }`.
- `GET /auth/me` (protected)
  - Returns current authenticated employee profile & permissions.

---

#### 2. Dashboard (`features/dashboard`)
- `GET /dashboard/summary` (protected)
  - Returns KPI card metrics:
    ```json
    {
      "totalSales": 970,
      "totalSalesTrend": "+12.4%",
      "totalCustomers": 80,
      "totalCustomersTrend": "+6.2%",
      "totalItems": 38,
      "newItemsCount": 3,
      "totalItemKits": 11
    }
    ```
- `GET /dashboard/sales-chart?period=month|week` (protected)
  - Returns chart series:
    ```json
    {
      "period": "month",
      "totalRevenue": 47690,
      "peak": { "label": "04", "sales": 30450, "orders": 248 },
      "data": [
        { "label": "01", "sales": 4250, "orders": 42 }
      ]
    }
    ```

---

#### 3. Customers (`features/customer`)
- **Model fields**:
  - `id` (UUID/string)
  - `personId` (auto-increment integer)
  - `name` (string, required — supports Khmer & English UTF-8)
  - `phoneNumber` (string, optional)
  - `address1` (string, optional)
  - `location` (string, e.g. `"Phnom Penh" | "Siem Reap" | "Battambang" | "Sihanoukville"`)
  - `avatarUrl` (string, optional)
  - `createdAt`, `updatedAt`
- **Endpoints** (protected):
  - `GET /customers?search=&location=&page=1&limit=9` — filters by `name`, `phoneNumber`, `address1`, or `personId`, plus optional `location`.
  - `GET /customers/:id`
  - `POST /customers` — creates customer.
  - `PATCH /customers/:id` — updates customer.
  - `DELETE /customers/:id` — deletes single customer.
  - `POST /customers/bulk-delete` — Body: `{ ids: string[] }`.

---

#### 4. Items & Categories (`features/items`)
- **Model fields (`Item`)**:
  - `id` (UUID/string)
  - `name` (string, required — supports Khmer & English UTF-8)
  - `upc` (string, optional, unique when present — `UPC/EAN/ISBN`)
  - `categoryFullPath` (string, required, e.g. `"skincare"`, `"Beverages"`, `"បញ្ចុះតម្លៃ"`)
  - `costPrice` (decimal/number, default `0`)
  - `sellingPrice` (decimal/number, default `0`)
  - `quantity` (integer, **nullable** — `null` represents `"Not set"` in the UI)
  - `imageUrl` (string, optional)
  - `isKit` (boolean, default `false` — used for `totalItemKits` KPI)
  - `createdAt`, `updatedAt`
- **Endpoints** (protected):
  - `GET /items?search=&field=all|name|upc|category&category=&page=1&limit=9`
  - `GET /items/:id`
  - `POST /items`
  - `PATCH /items/:id`
  - `POST /items/:id/duplicate` — duplicates item with `" (Copy)"` suffix and clears unique `upc`.
  - `DELETE /items/:id`
  - `POST /items/bulk-delete` — Body: `{ ids: string[] }`.
  - `GET /categories` & `POST /categories` — list/create item categories.

---

#### 5. Suppliers (`features/suppliers`)
- **Model fields (`Supplier`)**:
  - `id` (UUID/string)
  - `personId` (auto-increment integer)
  - `companyName` (string, required — supports Khmer & English UTF-8)
  - `contactName` (string, optional)
  - `email` (string, optional)
  - `phoneNumber` (string, optional)
  - `accountNumber` (string, optional, e.g. `"SUP-1001"`)
  - `location` (string, e.g. `"Phnom Penh" | "Siem Reap" | "Battambang" | "Sihanoukville" | "Thailand" | "Vietnam"`)
  - `address` (string, optional)
  - `balance` (decimal/number, default `0`)
  - `createdAt`, `updatedAt`
- **Endpoints** (protected):
  - `GET /suppliers?search=&location=&page=1&limit=8`
  - `GET /suppliers/:id`
  - `POST /suppliers`
  - `PATCH /suppliers/:id`
  - `DELETE /suppliers/:id`
  - `POST /suppliers/bulk-delete` — Body: `{ ids: string[] }`.

---

#### 6. Sales / POS Register (`features/sales`)
- **Model fields (`Sale` & `SaleLine`)**:
  - `Sale`:
    - `id`, `invoiceNo` (unique, e.g. `INV-2026-0971`)
    - `customerId` (nullable FK -> `Customer`, null = Walk-in Customer)
    - `employeeId` (FK -> `Employee` cashier)
    - `paymentMethod`: `"cash" | "khqr" | "card"`
    - `subtotal` (decimal)
    - `discountPercent` (number, default `0`)
    - `discountAmount` (decimal, default `0`)
    - `total` (decimal, USD)
    - `khrRate` (number, default `4100`)
    - `totalKhr` (integer)
    - `paid` (decimal)
    - `change` (decimal)
    - `status`: `"completed" | "refunded"`
    - `createdAt`
  - `SaleLine`:
    - `id`, `saleId`, `itemId`, `itemName`, `unitPrice`, `unitCost`, `quantity`, `lineTotal`, `lineProfit`
- **Endpoints** (protected):
  - `POST /sales`
    - Body:
      ```json
      {
        "customerId": "optional-customer-id-or-null",
        "paymentMethod": "cash | khqr | card",
        "discountPercent": 0,
        "paid": 50,
        "lines": [{ "itemId": "item-1", "quantity": 2 }]
      }
      ```
    - Runs inside a **database transaction**:
      1. Validates items exist and checks stock if `item.quantity !== null`.
      2. Computes `subtotal`, `discountAmount`, `total`, `totalKhr`, `change`, and per-line `lineProfit = (unitPrice - unitCost) * quantity`.
      3. Decrements `item.quantity` (when not `null`).
      4. Generates sequential `invoiceNo` and returns the full receipt payload (including `lines` and `customerName`).
  - `GET /sales?search=&status=&paymentMethod=&from=&to=&page=1&limit=20`
  - `GET /sales/:id` — returns full receipt details.
  - `POST /sales/:id/refund` — marks sale as `"refunded"` and restores item stock inside a transaction.

---

#### 7. Receiving / Stock-In & Supplier Returns (`features/receiving`)
- **Model fields (`Receiving` & `ReceivingLine`)**:
  - `Receiving`:
    - `id`, `poNumber` (e.g. `PO-2026-0412` or `RET-2026-0019`)
    - `mode`: `"receive" | "return"`
    - `supplierId` (FK -> `Supplier`)
    - `employeeId` (FK -> `Employee`)
    - `location` (string)
    - `paymentType`: `"cash" | "bank" | "credit"`
    - `notes` (string, optional)
    - `totalUnits` (integer)
    - `totalCost` (decimal)
    - `createdAt`
  - `ReceivingLine`:
    - `id`, `receivingId`, `itemId`, `itemName`, `upc`, `unitCost`, `quantity`, `lineTotal`
- **Endpoints** (protected):
  - `POST /receivings`
    - Body:
      ```json
      {
        "mode": "receive | return",
        "supplierId": "sup-1",
        "poNumber": "PO-2026-0412",
        "location": "Phnom Penh",
        "paymentType": "cash | bank | credit",
        "notes": "optional",
        "lines": [{ "itemId": "item-1", "unitCost": 18.5, "quantity": 10 }]
      }
      ```
    - Runs inside a **database transaction**:
      1. If `mode === "receive"`: increments `item.quantity` (initializing `null` to `0 + quantity`) and updates `item.costPrice`. If `paymentType === "credit"`, increments `supplier.balance` by `totalCost`.
      2. If `mode === "return"`: decrements `item.quantity` (clamped at `0`) and decrements `supplier.balance` if `paymentType === "credit"`.
      3. Persists receiving & lines and returns the created record.
  - `GET /receivings?mode=&supplierId=&page=1&limit=20`
  - `GET /receivings/:id`

---

#### 8. Reports (`features/reports`)
All endpoints accept `?range=today|week|month|year` (and optional custom `from` & `to` ISO dates):
- `GET /reports/overview?range=week` (protected)
  - Returns `{ grossSales, netProfit, transactions, avgOrderValue, profitMargin, chart: [{ label, revenue, profit }] }`.
- `GET /reports/sales?range=week&page=1&limit=20` (protected)
  - Detailed sales rows (`invoiceNo`, `dateTime`, `customer`, `itemsCount`, `paymentMethod`, `total`, `profit`, `status`).
- `GET /reports/items?range=week` (protected)
  - Aggregated item performance (`itemId`, `name`, `category`, `qtySold`, `revenue`, `cost`, `profit`).
- `GET /reports/payments?range=week` (protected)
  - Aggregated breakdown by `paymentMethod` (`cash`, `khqr`, `card`) with `transactions`, `total`, and `share` percentage.

---

#### 9. Employees & Permissions (`features/employees`)
- **Model fields (`Employee`)**:
  - `id` (UUID/string)
  - `personId` (auto-increment integer)
  - `name` (string, required)
  - `username` (string, unique, required, lowercase)
  - `email` (string, unique, optional)
  - `phoneNumber` (string, optional)
  - `passwordHash` (string, never returned in API responses)
  - `role`: `"admin" | "manager" | "cashier" | "inventory"`
  - `location` (string)
  - `active` (boolean, default `true`)
  - `permissions`: `Array<"sales" | "items" | "customers" | "suppliers" | "receiving" | "reports" | "employees">`
  - `createdAt`, `updatedAt`
- **Endpoints** (protected, requires `employees` permission or `admin` role):
  - `GET /employees?search=&role=&page=1&limit=8`
  - `GET /employees/:id`
  - `POST /employees`
  - `PATCH /employees/:id`
  - `PATCH /employees/:id/status` — toggles or sets `{ active: boolean }`.
  - `DELETE /employees/:id`
  - `POST /employees/bulk-delete` — Body: `{ ids: string[] }`.

---

#### 10. Store Settings (`features/settings`)
- **Model fields (`StoreSettings` — singleton or per-store)**:
  - `storeName` (string, default `"POS System"`)
  - `storeSubtitle` (string, default `"SMALL Operation"`)
  - `locale`: `"km" | "en"` (default `"km"`)
  - `khmerFont`: `"kantumruy-pro" | "koulen"` (default `"kantumruy-pro"`)
  - `englishFont`: `"google-sans" | "inter"` (default `"google-sans"`)
  - `khrRate` (number, default `4100`)
  - `updatedAt`
- **Endpoints**:
  - `GET /settings` (protected)
  - `PATCH /settings` (protected) — updates language, Khmer/English font preferences, store info, or exchange rate.

---

### Technical Requirements for Elysia Implementation
1. **Validation**: Use Elysia's `t` (TypeBox) schemas on every route (`body`, `query`, `params`) with strict enum validation for roles, permissions, payment methods, receiving modes, report ranges, locales, and fonts.
2. **Auth & RBAC Middleware**: Create reusable Elysia `.derive()` / macro middleware to verify JWT, attach `user` to context, and enforce module-level permissions (`requirePermission("sales")`, etc.).
3. **Database & Seed Script**:
   - Update migrations/schema for all models above.
   - Provide a seed script that creates default admin (`admin@pos.local` / `Admin123!`), default store settings (`locale: "km"`, `khmerFont: "kantumruy-pro"`, `englishFont: "google-sans"`), and sample Khmer & English customers, items, suppliers, employees, sales, and receivings.
4. **OpenAPI / Swagger**: Ensure all new routes are tagged cleanly (`Auth`, `Dashboard`, `Customers`, `Items`, `Suppliers`, `Sales`, `Receiving`, `Reports`, `Employees`, `Settings`).
5. **Verification**: Run TypeScript typecheck, migrations, seed script, and test key endpoints (`POST /auth/login`, `GET /dashboard/summary`, `GET /customers`, `GET /items`, `POST /sales`, `POST /receivings`, `GET /reports/overview`, `GET /settings`) before finishing.
