# Sai University - Campus Lost and Found Portal
## Postman API Test Suite Documentation

This directory contains the official Postman collection and environment files for the **Sai University Campus Lost and Found Portal** (B.Tech Web Technology assignment project).

---

## 1. Files in this Directory

| File | Description |
| :--- | :--- |
| `Campus-Lost-and-Found.postman_collection.json` | Complete v2.1.0 Postman collection with **23 sequential API tests** and **46 automated assertions** across 5 folders. |
| `Campus-Lost-and-Found.postman_environment.json` | Environment variables template configured for local testing (`http://localhost:5000`) with safe placeholders and token chains. |
| `README.md` | This technical guide, API test mapping, and instructions for running automated tests. |

---

## 2. API Test Coverage (23 Requests)

The collection is organized into 5 structured folders mirroring the application's lifecycle:

### Folder 1: Authentication (Requests 1–5)
1. **1. Student Registration** (`POST /api/auth/register`)
   - Pre-request script generates a unique university email and registration number (`SAIxxxx`) for idempotency.
   - Assertions: HTTP 201 Created, `success: true`, returns valid `userId`.
2. **2. Student Login** (`POST /api/auth/login`)
   - Authenticates the student with the newly registered credentials.
   - Assertions: HTTP 200 OK, `token` present, `role === "student"`.
   - Variable chaining: Saves `studentToken`.
3. **3. Admin Login** (`POST /api/auth/admin-login`)
   - Authenticates administrator account (`admin@saiuniversity.edu.in`).
   - Assertions: HTTP 200 OK, `token` present, `role === "admin"`.
   - Variable chaining: Saves `adminToken`.
4. **4. Reject Student Credentials on Admin Login** (`POST /api/auth/admin-login`)
   - Sends student credentials to admin portal endpoint.
   - Assertions: HTTP 403 Forbidden, `success: false`, message indicates administrative access boundary.
5. **5. Reject Admin Credentials on Student Login** (`POST /api/auth/login`)
   - Sends admin credentials to student login endpoint.
   - Assertions: HTTP 403 Forbidden, `success: false`, message instructs staff/admin to use admin portal.

### Folder 2: Item Management (Requests 6–12)
6. **6. Public Browse Items** (`GET /api/items`)
   - Public unauthenticated browse endpoint.
   - Assertions: HTTP 200 OK, returns array, every returned item has `status === "approved"`.
7. **7. Student Reports an Item** (`POST /api/items`)
   - Authenticated student reports a found calculator with description, date, and location.
   - Assertions: HTTP 201 Created, `item.status === "pending"`.
   - Variable chaining: Saves `itemId`.
8. **8. Pending Item Hidden from Public** (`GET /api/items`)
   - Public browse query checks whether the pending item is exposed.
   - Assertions: HTTP 200 OK, newly reported item is **not** present in public items array.
9. **9. Admin Views Pending Items** (`GET /api/items/admin/pending`)
   - Admin accesses the moderation queue.
   - Assertions: HTTP 200 OK, newly reported item **is** present in the pending list.
10. **10. Admin Approves Item** (`PATCH /api/items/{{itemId}}/status`)
    - Admin approves the item report.
    - Assertions: HTTP 200 OK, `item.status === "approved"`.
11. **11. Approved Item Visible Publicly** (`GET /api/items`)
    - Public browse query checks whether the approved item appears.
    - Assertions: HTTP 200 OK, item is now successfully present and visible.
12. **12. Admin Rejects Item** (`PATCH /api/items/{{rejectItemId}}/status`)
    - Pre-request script creates an auxiliary item report and sets `rejectItemId`.
    - Assertions: HTTP 200 OK, item status successfully updated to `rejected`.

### Folder 3: Claim Management (Requests 13–18)
13. **13. Student Submits Claim** (`POST /api/claims`)
    - Pre-request script ensures a second student exists and is logged in (`secondStudentToken`).
    - Second student submits a claim with ownership description.
    - Assertions: HTTP 201 Created, `claim.status === "pending"`.
    - Variable chaining: Saves `claimId`.
14. **14. Prevent Reporter from Claiming Own Item** (`POST /api/claims`)
    - First student (the original reporter) attempts to claim their own item.
    - Assertions: HTTP 400 Bad Request, error confirms users cannot claim their own reported items.
15. **15. Prevent Duplicate Claims** (`POST /api/claims`)
    - Second student attempts to submit a second pending claim for the same item.
    - Assertions: HTTP 400 Bad Request, error confirms duplicate claims are rejected.
16. **16. Admin Approves Claim** (`PATCH /api/claims/{{claimId}}/status`)
    - Pre-request script registers a third student and submits a competing claim (`secondClaimId`).
    - Admin approves the valid claim with remarks.
    - Assertions: HTTP 200 OK, `claim.status === "approved"`.
17. **17. Competing Claims Automatically Rejected** (`GET /api/claims`)
    - Admin retrieves claims list to inspect competing claim status.
    - Assertions: HTTP 200 OK, `secondClaimId` transitioned to `status === "rejected"` with remark "Item was claimed by another student."
18. **18. Student Cannot Access Admin Claim APIs** (`GET /api/claims`)
    - Student token attempts to fetch the administrative claim queue.
    - Assertions: HTTP 403 Forbidden, `success: false`.

### Folder 4: Handover Confirmation (Requests 19–21)
19. **19. Admin Marks Item as Received** (`PATCH /api/claims/{{claimId}}/handover`)
    - Admin confirms physical handover of the approved item to the claimant.
    - Assertions: HTTP 200 OK, `claim.status === "received"`, `claim.handoverDate` is recorded, and `item.status === "returned"`.
20. **20. Student Cannot Confirm Handover** (`PATCH /api/claims/{{claimId}}/handover`)
    - Student token attempts to trigger physical handover confirmation.
    - Assertions: HTTP 403 Forbidden, administrator privileges required.
21. **21. Prevent Duplicate Handover** (`PATCH /api/claims/{{claimId}}/handover`)
    - Admin attempts to mark an already-received claim as received again.
    - Assertions: HTTP 400 Bad Request, message confirms item was already marked as received.

### Folder 5: Password Recovery (Requests 22–23)
22. **22. Request OTP** (`POST /api/password/request-otp`)
    - Submits student university email to request a 6-digit password recovery OTP.
    - Assertions: HTTP 200 OK, `success: true`, message confirms OTP sent.
23. **23. Reject Invalid OTP** (`POST /api/password/verify-otp`)
    - Submits incorrect OTP `000000` to verify rejection.
    - Assertions: HTTP 400 Bad Request, `success: false`, message indicates invalid or expired OTP.

---

## 3. Automated vs. Manual Test Breakdown

| Category | Execution Mode | Details |
| :--- | :--- | :--- |
| **Requests 1 through 21** | **100% Fully Automated** | All registration, authentication, item reporting, approval, claim submission, competing claim auto-rejection, and handover tests run automatically in Postman Collection Runner or Newman without manual intervention. |
| **Request 22: Request OTP** | **100% Fully Automated** | Triggers backend OTP generation and Nodemailer dispatch; asserts HTTP 200 and success response automatically. |
| **Request 23: Reject Invalid OTP** | **100% Fully Automated** | Verifies backend cryptographic verification securely rejects an incorrect OTP code (`000000`); runs automatically. |
| **End-to-End Password Reset with Real OTP** | **Optional / Manual Verification** | If a user wishes to complete a full password change with a *valid* OTP, they must check the recipient Gmail inbox for the 6-digit code, paste it into `/api/password/verify-otp`, and use the returned `resetToken` in `/api/password/reset-password`. (This is covered programmatically in `backend/test_suite.js` via database inspection). |

---

## 4. How to Run in Postman (Desktop App)

1. **Start the Backend Server**:
   Ensure MongoDB Atlas is accessible and start your backend:
   ```bash
   node backend/server.js
   ```
   Confirm output displays: `Server running at http://localhost:5000`.

2. **Import Collection & Environment**:
   - Open Postman.
   - Click the **Import** button (top left).
   - Select both files:
     - `postman/Campus-Lost-and-Found.postman_collection.json`
     - `postman/Campus-Lost-and-Found.postman_environment.json`
   - In the top-right environment dropdown, select **Campus Lost and Found - Environment**.

3. **Run the Collection**:
   - Click on the collection name: **Sai University - Campus Lost and Found Portal**.
   - Click **Run collection** (or the blue **Run** button).
   - Ensure all 23 requests are checked.
   - Click **Run Sai University - Campus Lost and Found Portal**.
   - Watch all 23 tests run sequentially with 46 green assertions passed.

---

## 5. Running Headless with Newman (CLI)

You can also run the entire suite headlessly using Newman:

```bash
npx newman run postman/Campus-Lost-and-Found.postman_collection.json \
  -e postman/Campus-Lost-and-Found.postman_environment.json \
  --reporters cli
```

---

## 6. Security and Credential Hygiene

- **No Real Secrets Committed**: `Campus-Lost-and-Found.postman_environment.json` uses safe placeholder passwords (`StudentPass123!`, `ClaimantPass123!`, `AdminPassword123!`).
- **Dynamic Idempotency**: Registration requests use timestamps (`student_<timestamp>@saiuniversity.edu.in`) to prevent unique key collisions on subsequent runs.
- **Sensitive Tokens Protected**: `studentToken`, `secondStudentToken`, and `adminToken` are classified as Postman `secret` variables, populated dynamically during runtime.
