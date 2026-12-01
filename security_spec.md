# Security Specification — Dogra Digital Services

## 1. Data Invariants
1. **Owner-Only Catalog & Content Mutations**: Only the verified owner (`dograsanjay945@gmail.com` with `email_verified == true` or listed in `/admins/{uid}`) may create, update, or delete `/services`, `/notifications`, `/site_config`, and `/admins`.
2. **PII Isolation on Customer Enquiries**: `/enquiries/{enquiryId}` contains customer mobile numbers, names, addresses, and optional document uploads. Public or unowned reads (`get` and `list`) are strictly denied. Only the verified Admin or the authenticated submitting customer (`customerUid == request.auth.uid`) may read their own records.
3. **Atomic Non-PII Status Tracker**: Every new customer submission writes `/enquiries/{enquiryId}` and `/enquiry_status/{trackingCode}` in the same atomic batch, enforcing `status == 'New'` and `createdAt == request.time`. `/enquiry_status` contains zero PII and allows `get` only by exact tracking code (never public `list`).
4. **Strict Field & Size Bounds**: Every string field has explicit `.size()` constraints, document IDs match `^[a-zA-Z0-9_-]+$`, and `keys().hasAll(...)` + `keys().hasOnly(...)` block shadow fields.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated `list` on `/enquiries` -> `PERMISSION_DENIED`
2. Authenticated non-admin `get` on another user's `/enquiries/{id}` -> `PERMISSION_DENIED`
3. Customer `create` on `/enquiries` with `status: "Completed"` (state shortcutting) -> `PERMISSION_DENIED`
4. Customer `create` on `/enquiries` with forged `adminNotes: "Approved"` -> `PERMISSION_DENIED`
5. Customer `create` on `/enquiries` with shadow field `isVerified: true` -> `PERMISSION_DENIED`
6. Customer `create` on `/enquiries` with `customerUid` set to someone else's UID -> `PERMISSION_DENIED`
7. Customer `create` on `/enquiries` with client-forged `createdAt` (`!= request.time`) -> `PERMISSION_DENIED`
8. Unverified email matching owner email attempting admin write on `/services` -> `PERMISSION_DENIED`
9. Non-admin attempting `update` on `/enquiries/{id}` -> `PERMISSION_DENIED`
10. Non-admin attempting `list` on `/enquiry_status` to scrape tracking codes -> `PERMISSION_DENIED`
11. Oversized 1MB string injected into `fullName` or `serviceId` -> `PERMISSION_DENIED`
12. Invalid document ID path (`../evil` or oversized ID) on single-doc operation -> `PERMISSION_DENIED`
