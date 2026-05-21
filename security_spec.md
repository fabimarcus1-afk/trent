# Security Spec

## Data Invariants
1. A DressingItem cannot exist without a valid userId that matches the authenticated user.
2. The category must be one of the explicitly allowed types.
3. Users can only read, update, or delete their own items.
4. Timestamps must be valid server timestamps and protected against modification (createdAt is immortal, updatedAt must be current time).

## The Dirty Dozen Payloads

1. **Unauthenticated Write**: Missing auth token. (Fail)
2. **Missing required fields**: No category. (Fail)
3. **Invalid Category**: Category is 'hats' instead of 'accessoires'. (Fail)
4. **Spoofed User ID**: userId is someone else's ID. (Fail)
5. **Ghost Fields**: Add an extra field like `isAdmin: true` or `isVerified: true`. (Fail)
6. **Value Poisoning 1**: `name` is a 1MB string. (Fail)
7. **Value Poisoning 2**: `category` is a number instead of string. (Fail)
8. **Temporal Integrity (Create)**: `createdAt` is a client timestamp instead of server timestamp. (Fail)
9. **Temporal Integrity (Update)**: Modifying `createdAt` during update. (Fail)
10. **State short-cutting/Update gap**: Updating userId during update to transfer ownership. (Fail)
11. **Malicious ID injection**: `itemId` is a massive text instead of standard id format. (Fail)
12. **PII Blanket / Broken Read**: User A tries to read User B's `dressingItems`. (Fail)
