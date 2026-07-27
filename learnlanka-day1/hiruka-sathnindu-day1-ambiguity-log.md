# LearnLanka - Ambiguity Hunt Log

**Prepared by:** Hiruka Sathnindu 

## Brief Reference

> Students must be able to search for tutors by **subject, grade, language (Sinhala, Tamil, English), and price band**.  
> Students must be able to **book a 1-hour session** with a tutor and **pay via card or eZ Cash**.  
> Tutors must be able to publish availability slots, **accept or decline bookings**, and **cancel with at least 12 hours notice**.  
> The platform must charge a **15% commission on every completed session** and **pay tutors weekly via bank transfer**.  
> Both parties must be able to rate each other and leave a **one-line comment after the session**.

The bold phrases may have more than one meaning or may be missing important rules.

## Findings

| #  | Quote from brief                      | Why it is unclear                               | Clarification question                                   | Priority |
| -- | --------------------------------------| ----------------------------------------------- | -------------------------------------------------------- | -------- |
| 1  | Vetted tutors                         | Required checks are not listed.                 | What documents must tutors provide?                      | H        |
| 2  | O/L and A/L students                  | Some students may be under 18.                  | When is parent consent needed?                           | H        |
| 3  | Search by subject                     | The subject list is missing.                    | Which subjects should be included?                       | M        |
| 4  | Price band                            | The price ranges are not given.                 | What price ranges should be used?                        | M        |
| 5  | Book a 1-hour session                 | Booking confirmation is unclear.                | Must the tutor accept each booking?                      | H        |
| 6  | Pay via card or eZ Cash               | The payment time is unclear.                    | Is payment taken before or after tutor approval?         | H        |
| 7  | Cancel with at least 12 hours' notice | Student cancellation rules are missing.         | What are the cancellation and refund rules?              | H        |
| 8  | Completed session                     | Session completion is not defined.              | How does the system confirm a completed session?         | H        |
| 9  | 15% commission                        | The calculation amount is unclear.              | Which amount is used for the commission?                 | H        |
| 10 | Pay tutors weekly                     | The payout day and failure process are missing. | When are tutors paid, and what happens if payment fails? | H        |
| 11 | 200 simultaneous video sessions       | It may mean rooms or users.                     | Does this mean 200 rooms or 200 users?                   | M        |
| 12 | Three contradictory expectations      | The three conflicts are not listed.             | What are the three conflicting expectations?             | H        |


## Results Summary

| Metric                          | Target | Achieved |
|---------------------------------|--------|----------|
| Items found                     | 10+    | 12       |
| High-priority items             | 3+     | 9        |
| Items convertible to test cases | 5+     | 10       |

## Top 3 Questions to Ask the Founders

1. Is payment taken before or after the Tutor accepts a booking, and what happens if the Tutor declines it?
2. What rules decide whether a lesson is completed and ready for commission and Tutor payment?
3. What Tutor checks and parent or guardian consent rules are required?

## Reflection

The most difficult ambiguity was the booking and payment process. The brief says the Student pays for a booking, but it also says the Tutor can accept or decline it. The team must know which action happens first and when a refund is needed.

The booking and payment question is most likely to change the system design. It affects booking statuses, PayHere integration, refunds, notifications, and the information stored in the database. If this is discovered after coding, many parts of the system may need to be changed.
