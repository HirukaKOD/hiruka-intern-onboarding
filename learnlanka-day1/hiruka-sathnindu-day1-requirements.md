# LearnLanka - Requirements Document

## 1. Problem Statement

LearnLanka is an online tutoring platform for Sri Lankan O/L and A/L students. Students need a simple and safe way to find verified tutors, book one-hour lessons, pay online, and join video classes. Tutors need a way to show their free times, manage bookings, teach online, and receive weekly payments. LearnLanka will manage these activities while using other services for payments, video calls, SMS messages, and bank transfers.

## 2. Personas

# Student - Yuhansa

Description:Yuhansa is a 18-year-old A/L student who mainly uses an Android phone.

Goals:-Find a tutor for the correct subject, grade, language, and price.
      -Book and pay for a lesson easily.
      -Join the lesson without confusion.

Frustrations:-Tutor information may be unclear or unreliable.
             -Slow search results waste time.
             -Last-minute cancellations affect her studies.

# Tutor - Mr. Suresh

Description: Mr. Suresh is a Mathematics tutor who teaches online part-time.

Goals:- Add his available lesson times.
      - Accept or decline bookings.
      - Receive the correct weekly payment.

Frustrations:- Manual booking can cause timetable clashes.
             - Students may cancel without notice.
             - Payment deductions may be unclear.

# Operations Admin - Yenuli

Description: Yenuli works for LearnLanka and manages tutors, bookings, payments, and user problems.

Goals:- Approve suitable tutors.
      - Solve booking and payment issues.
      - Check weekly tutor payments.

Frustrations:- Missing information makes complaints difficult to solve.
             - Unclear rules can lead to different decisions.
             - External services may fail.

## 3. Functional Requirements

# Student Requirements

1. FR-S1:The system shall allow a Student to search for Tutors by subject, grade, language, and price band.
2. FR-S2:The system shall show the Tutor's name, subjects, languages, price, rating, and available times in the search results.
3. FR-S3:The system shall allow a Student to select an available one-hour lesson time.
4. FR-S4:The system shall allow a Student to pay by card or eZ Cash using PayHere.
5. FR-S5:The system shall allow a Student with a confirmed booking to join the correct online video lesson.
6. FR-S6:The system shall allow a Student to give the Tutor a rating from 1 to 5 stars and one short comment after a completed lesson.

# Tutor Requirements

1. FR-T1:The system shall allow an approved Tutor to add, change, and remove future availability slots.
2. FR-T2:The system shall allow a Tutor to accept or decline a booking request.
3. FR-T3:The system shall prevent the same Tutor time slot from being booked by two Students.
4. FR-T4:The system shall allow a Tutor to cancel a confirmed lesson when at least 12 hours remain before the start time.
5. FR-T5:The system shall show the Tutor's lesson income, 15% LearnLanka commission, and final payment amount.
6. FR-T6:The system shall allow a Tutor to rate the Student after a completed lesson.

# Operations Admin Requirements

1. FR-A1:The system shall allow an Operations Admin to review and approve or reject Tutor applications.
2. FR-A2:The system shall allow an Operations Admin to view booking and payment details when solving a user problem.
3. FR-A3:The system shall calculate a 15% commission for every completed lesson.
4. FR-A4:The system shall prepare weekly Tutor payout information for Sampath Vishwa.
5. FR-A5:The system shall allow an Operations Admin to manage data-deletion requests.
6. FR-A6:The system shall record important Admin actions with the Admin name, action, date, and time.

## 4. Non-Functional Requirements

| Category         | Metric                                                 | Target                                | How we'll measure it                   |
|------------------|--------------------------------------------------------|---------------------------------------|----------------------------------------|
| Performance      | Tutor search response time at the 95th percentile      | Under 800 ms                          | Azure Application Insights             |
| Availability     | Successful booking endpoint availability               | At least 99% per month                | Azure Monitor                          |
| Capacity         | Active video lessons                                   | At least 200 at the same time         | Video provider dashboard and load test |
| Payment security | Card or eZ Cash credentials stored by LearnLanka       | Zero                                  | Security review and database check     |
| Privacy          | Valid consent records saved                            | 100% of required consent actions      | Database report and tests              |
| Localisation     | Launch UI available in Sinhala, Tamil, and English     | 100% of launch screens                | Translation checklist and UI tests     |
| Data accuracy    | Double-booked Tutor slots                              | Zero                                  | Automated booking tests                |
| Mobile support   | Main Student tasks working on supported Android devices| Search, book, pay, and join must work | Android device testing                 |

## 5. Assumptions

1. Students and Tutors must create an account and sign in.
2. Only approved Tutors can appear in Student searches.
3. The first version supports one Student and one Tutor in each lesson.
4. Each lesson lasts exactly one hour.
5. All lesson times are shown in Sri Lanka Standard Time.
6. A rating can be added only after the lesson is marked completed.
7. LearnLanka will choose either Daily.co or 100ms before development is completed.
8. An external SMS provider will send OTPs and important booking messages.
9. The exact Student refund rules will be confirmed by the founders.
10. Students who are below the required age may need parent or guardian consent.

## 6. Out of Scope

The first version will not include,

1. LearnLanka's own video-calling technology.
2. Group classes or webinars.
3. Physical or in-person tutoring bookings.
4. Recorded lessons or downloadable courses.
5. AI Tutor recommendations.
6. Cash or cryptocurrency payments.
7. A complete parent portal.
8. Monthly subscriptions
