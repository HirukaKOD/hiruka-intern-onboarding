# LearnLanka - User Story Set

Prepared by: Hiruka Sathnindu  


## Story 1: Search for a Tutor

**As a** Student  
**I want** to search for Tutors by subject, grade, language, and price  
**So that** I can find a Tutor who matches my needs.

### Acceptance Criteria

- **Given** the Student is on the Tutor search page **when** the Student selects filters and taps Search **then** only matching approved Tutors are shown.
- **Given** matching Tutors are found **when** the results appear **then** each result shows the Tutor's name, price, language, rating, and next available time.
- **Given** the search is tested from the agreed Sri Lankan network **when** response times are measured **then** at least 95% of searches finish in under 800 ms.

### INVEST self-check

- [x] Independent
- [x] Negotiable
- [x] Valuable
- [x] Estimable
- [x] Small
- [x] Testable

 This story includes the search-speed non-functional requirement.

## Story 2: Book and Pay for a Lesson

**As a** Student  
**I want** to book an available one-hour lesson and pay online  
**So that** I can confirm my lesson easily.

### Acceptance Criteria

- **Given** a Tutor has an available time **when** the Student selects it **then** the system shows the lesson date, time, price, and Tutor name.
- **Given** the Student chooses card or eZ Cash **when** payment starts **then** PayHere handles the payment.
- **Given** PayHere confirms a successful payment **when** LearnLanka receives the result **then** the booking status is updated correctly.
- **Given** payment fails **when** LearnLanka receives the failure **then** the Student sees a payment-failed message.

### INVEST self-check

- [ ] Independent
- [x] Negotiable
- [x] Valuable
- [x] Estimable
- [x] Small
- [x] Testable

 This story depends on Tutor availability and PayHere.

## Story 3: Publish Availability

**As a** Tutor  
**I want** to add my available lesson times  
**So that** Students can book times when I am free.

### Acceptance Criteria

- **Given** the Tutor is approved **when** the Tutor adds a future one-hour slot **then** the slot becomes available for booking.
- **Given** the new slot overlaps another active slot **when** the Tutor saves it **then** the system rejects the new slot.
- **Given** an unbooked future slot exists **when** the Tutor changes or removes it **then** Students see the updated availability.

### INVEST self-check

- [x] Independent
- [x] Negotiable
- [x] Valuable
- [x] Estimable
- [x] Small
- [x] Testable

---

## Story 4: Accept or Decline a Booking

**As a** Tutor  
**I want** to accept or decline a booking request  
**So that** I can manage my lessons.

### Acceptance Criteria

- **Given** a booking is waiting for the Tutor **when** the Tutor accepts it **then** the booking becomes confirmed.
- **Given** a booking is waiting for the Tutor **when** the Tutor declines it **then** the booking becomes declined and the Student is informed.
- **Given** a booking is already confirmed, declined, or cancelled **when** the Tutor tries to respond again **then** the system rejects the action.

### INVEST self-check

- [x] Independent
- [x] Negotiable
- [x] Valuable
- [x] Estimable
- [x] Small
- [x] Testable

---

## Story 5: Approve a Tutor

**As an** Operations Admin  
**I want** to review and approve Tutor applications  
**So that** only suitable Tutors can receive bookings.

### Acceptance Criteria

- **Given** a Tutor has submitted the required information **when** the Admin reviews the application **then** the Admin can approve, reject, or request changes.
- **Given** the application is approved **when** the decision is saved **then** the Tutor can appear in search results.
- **Given** the application is rejected or incomplete **when** a Student searches **then** that Tutor is not shown as available.

### INVEST self-check

- [x] Independent
- [x] Negotiable
- [x] Valuable
- [x] Estimable
- [x] Small
- [x] Testable

---

## Story 6: Prepare Weekly Tutor Payments

**As an** Operations Admin  
**I want** to prepare weekly Tutor payments  
**So that** Tutors receive the correct amount after commission.

### Acceptance Criteria

- **Given** a lesson is completed **when** the payment is calculated **then** the system shows the lesson price, 15% commission, and Tutor's final amount.
- **Given** a Tutor has completed lessons in the payment week **when** the weekly payout is prepared **then** each eligible lesson is included only once.
- **Given** a payout is sent using the approved Sampath Vishwa process **when** the result is received **then** the payout status is saved as successful, failed, or pending.

### INVEST self-check

- [x] Independent
- [x] Negotiable
- [x] Valuable
- [x] Estimable
- [ ] Small
- [x] Testable

 This story may need to be divided into calculation, payment submission, and payment-status stories.
