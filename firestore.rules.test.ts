// Reference verification suite for MOTHERGUARD Dirty Dozen security payloads
export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Unauthenticated read on /beneficiaries/b1', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified email write on /users/uid1', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Identity spoofing ownerId mismatch on /beneficiaries', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Shadow field injection isVerified=true on /beneficiaries', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'ID poisoning bad!id$123 on /beneficiaries', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Orphaned healthLog referencing missing beneficiary', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Cross-owner healthLog referencing another user beneficiary', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Client timestamp spoofing createdAt != request.time', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Terminal state bypass reverting resolved SOS alert', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Blanket list query without ownerId filter', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Cross-user PII read on /users/other_uid', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Value poisoning oversized status string on /sosAlerts', expected: 'PERMISSION_DENIED' },
  { id: 13, name: 'Orphaned growthMilestone referencing missing or cross-owner beneficiary', expected: 'PERMISSION_DENIED' },
  { id: 14, name: 'Shadow field or oversized note (>300 chars) on /growthMilestones', expected: 'PERMISSION_DENIED' },
  { id: 15, name: 'Client tampering update on immutable /smsAlertLogs/{logId}', expected: 'PERMISSION_DENIED' },
];
