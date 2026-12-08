# Security Specification: WhatsApp Clone

## Data Invariants
- A `Chat` must have exactly 2 participants for 'private' types.
- A `Message` must belong to a `Chat` where the `senderId` is a participant.
- `User` profiles are partially public (read-only for others, read-write for owner).
- Users cannot modify the `uid` or `email` of any profile.
- Timestamps must be valid server-side or close to request time.

## The Dirty Dozen Payloads

1. **Identity Theft**: Update `users/user_b` with `request.auth.uid = user_a`.
2. **Eavesdropping**: List `chats/chat_secret/messages` where `user_a` is not in `chats/chat_secret.participants`.
3. **Impersonation**: Create `chats/chat_1/messages/msg_1` with `senderId: 'user_b'` while authenticated as `user_a`.
4. **Orphaned Message**: Create a message in a non-existent chat.
5. **Ghost Chat**: Create a chat where the requester is not a participant.
6. **Integrity Breach**: Update a message's `text` after it has been sent.
7. **Resource Poisoning**: Create a message with a 1MB `text` field.
8. **ID Spoofing**: Use a path like `chats/../../users/admin` to bypass rules.
9. **Spamming**: Create 1000 chats in a single batch (limited by Firestore throughput, but rules can restrict).
10. **State Corruption**: Set `isOnline: true` for someone else.
11. **Metadata Manipulation**: Update `lastMessageAt` to a date in 2030.
12. **PII Leak**: Query all users and their emails (emails should be protected or only visible to self).

## Test Runner (Logic Check)
The tests will verify that:
- `get` on a chat is denied if `request.auth.uid` not in `resource.data.participants`.
- `create` on a message is denied if `incoming().senderId != request.auth.uid`.
- `update` on a user is denied if `request.path[3] != request.auth.uid`.
