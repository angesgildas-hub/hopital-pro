# Security Specification for Hospital Management System

## 1. Data Invariants
- A patient record must have a first name, last name, and birth date.
- An appointment must be linked to a valid patient ID.
- An invoice must have a positive amount and a status.
- Only authenticated users (hospital staff) can create or modify records.
- In a real system, patients might only see their own data, but for this management system, we assume staff-level access for the user.

## 2. The "Dirty Dozen" Payloads (Examples)
1. **Identity Theft**: Creating a patient with someone else's ID.
2. **Invalid Status**: Setting an appointment status to "Ghosted" (not in enum).
3. **Negative Billing**: Creating an invoice with amount -1000.
4. **ID Poisoning**: Using a 2KB string as a patient ID.
5. **Orphaned Appointment**: Creating an appointment for a patientId that doesn't exist.
6. **Future Billing**: Setting an invoice date to the year 3000.
7. **Massive Data**: Injecting a 1MB string into the patient allergies field.
8. **Unauthorized Deletion**: Deleting patient records as an unauthenticated user.
9. **Field Injection**: Adding a `role: 'admin'` field to a patient document.
10. **Timestamp Spoofing**: Setting `createdAt` to a client-side timestamp instead of server time.
11. **Overdue Update**: Changing a "Paid" invoice amount.
12. **Status Loophole**: Moving an appointment from "Terminé" back to "Planifié".

## 3. Test Runner (Draft)
I will implement basic checks in the rules to prevent these.
