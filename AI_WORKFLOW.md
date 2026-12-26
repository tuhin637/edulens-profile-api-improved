# AI Workflow – EduLens Student Profile API

## 1. Why did I use AI, and what did I design myself?

I used AI during this assessment mainly as a helper, not as a replacement for my own thinking. It helped me understand the requirements, plan the project structure, review my code, and identify possible issues that I might have missed.

I used AI to:
- Understand the assessment requirements and break them into smaller tasks.
- Discuss API structure and database design.
- Review input validation and error-handling logic.
- Improve duplicate detection and profile history management.
- Write and improve automated tests.
- Review the README and project documentation.

However, I made the main technical decisions myself.

For example, I decided to use **Node.js, TypeScript, Express.js, and SQLite** because they are suitable for a small backend project and make the application easy to run locally.

I also decided to use a simple rule-based extraction function instead of requiring a paid AI API. My goal was to make sure anyone reviewing or testing my project could run it without needing an API key or additional AI service.

I designed the database with separate tables for student notes, current profile items, and profile changes. I wanted to keep the original notes and maintain a record of profile updates instead of simply replacing old information.

## 2. How did I use AI to think through the problem?

I did not just ask AI to generate the entire project. I used it to discuss specific problems and then checked whether its suggestions actually worked in my implementation.

Here are three examples of how I used AI during development.

### Example 1: Understanding the requirements and planning the API

**Prompt I used:**

"Please read the EduLens Backend Engineer Intern Assessment carefully. Explain the main requirements and help me plan the two API endpoints and database structure. I want to keep the project simple and avoid unnecessary features."

**What I learned:**

This helped me understand that the project needed only two main endpoints:

- POST `/students/:id/update` to process student notes.
- GET `/students/:id/profile` to return the current profile and recent changes.

I also understood that keeping the original notes and tracking profile changes were important parts of the assignment.

### Example 2: Handling duplicate notes and profile history

**Prompt I used:**

"How should I handle duplicate student notes? If a student submits the same note again after submitting other notes, how can I prevent duplicate profile updates? Please suggest a simple approach."

**What I learned and implemented:**

During testing, I identified that checking only the latest note would not be enough. An older note could be submitted again after another note had already been processed.

I improved the duplicate detection logic so that it checks previously processed notes for the same student.

I tested this by submitting the same note twice. The first request updated the profile, while the second request returned a duplicate response without creating another update.

### Example 3: Handling changes in student goals

**Prompt I used:**

"If a student previously wanted a frontend internship but later decides to pursue a backend internship, how should I update the current profile without losing the previous information? I also want to keep a history of the change."

**What I learned and implemented:**

I decided that the current profile should show the student's latest goal, while the previous goal should remain in the change history.

For example, if a student changes their goal from a frontend internship to a backend internship, the new goal becomes active and the previous goal is recorded as replaced.

This approach helps maintain an accurate current profile without losing useful information about the student's journey.

### One mistake I caught and fixed

During an AI-assisted code review, I found that the POST endpoint in my implementation used `/students/:id/updates`, while the assessment specifically required `/students/:id/update`.

I corrected the endpoint and updated the related documentation.

I also found a weakness in the initial duplicate detection approach, which checked only the latest note. I improved it to check all previously processed notes for that student.

These experiences reminded me that AI suggestions should always be reviewed and tested. I should not assume that generated code is correct just because it looks reasonable.

## 3. How will I go forward from here?

If 50,000 students start sending notes to this API, I expect some challenges as the number of requests and the use of real AI services increase.

I would focus on these three areas first.

### 1. Slow responses and high request volume

If many students submit notes at the same time, processing every request immediately could make the API slow.

I would introduce a background job queue using a tool such as Redis and BullMQ. The API could accept a note quickly and process more expensive tasks in the background.

I would also consider caching frequently requested profile data where appropriate.

### 2. AI extraction mistakes and increasing costs

A real AI model might misunderstand a student's note, extract incorrect information, or return an unexpected response. Sending every note to an AI service could also become expensive.

I would improve this by:
- Using structured JSON output from the AI model.
- Validating the extracted data before updating the database.
- Rejecting invalid or incomplete extraction results.
- Adding retry handling for temporary AI service failures.
- Monitoring AI usage and applying reasonable limits.

I would also keep a record of the original student notes so that extracted information can be reviewed when necessary.

### 3. Database conflicts and duplicate requests

If the same student sends multiple updates at almost the same time, two requests might try to change the profile simultaneously.

I would improve the database layer by moving to PostgreSQL and using proper transactions and database constraints.

I would also introduce idempotency keys, so retrying the same request does not accidentally create duplicate updates.

Finally, I would add rate limiting, structured logging, monitoring, and automated tests to make the system more reliable.

### Final Thoughts

This assessment helped me understand that backend development is not only about making API endpoints work. It is also about protecting data, handling unexpected situations, maintaining history, and thinking about how a system will behave as it grows.

I also learned that AI can be a useful development assistant, but the final decisions, code review, and testing should remain my responsibility.

I would like to continue improving this project as I learn more about backend development and real-world system design.
