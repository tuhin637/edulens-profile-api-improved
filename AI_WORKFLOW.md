# AI Workflow Reflection

I used ChatGPT as a development and review assistant while working on this assessment. I reviewed the final answers and project decisions instead of treating generated code as automatically correct.

## 1. Why did you use AI, and what did you design yourself?

I used ChatGPT to understand the assessment checklist, review my existing API, identify missing edge cases, improve the tests, and make the setup instructions clearer. I kept the solution focused on the two endpoints requested in the assessment.

I chose a rule-based extractor instead of a live LLM API so the reviewer can run the project without an API key. I kept the data model separated into three tables: `notes` stores the original student messages, `items` stores the current state of each profile fact, and `changes` records which note caused an update. This makes it possible to show both the current profile and its history.

## 2. How did you use AI to think through the problem?

These are English versions of the requests I made while working on the assessment:

**Example 1 — understanding the requirements**

> "Please read the EduLens Backend Engineer Intern Assessment carefully and explain what I need to build."

I used the response to make a checklist of the two required endpoints, input validation, profile history, tests, and the `AI_WORKFLOW.md` reflection.

**Example 2 — reviewing my implementation**

> "I have completed this project. Review it carefully against the assessment requirements and tell me what is missing."

The review highlighted that my POST route used `/students/:id/updates`, while the assessment specifically requires `/students/:id/update`. It also highlighted that duplicate detection should check all previous notes, not just the latest note. I corrected both.

**An AI mistake or weak suggestion I checked**

An earlier review described `AI_WORKFLOW.md` as if it were already included in my uploaded ZIP. When I checked the actual ZIP contents, that file was missing. I did not rely on the earlier statement; I added the missing file and checked the project file list again. I also kept the extractor's limitations visible in the README instead of claiming that a small rule-based helper understands every kind of student note.

## 3. How will I go forward from here?

If 50,000 students started sending notes, I would expect these problems first:

1. **Slow processing and traffic spikes:** I would move note extraction to a background job queue, return a processing status, and let workers process notes with controlled concurrency.
2. **Incorrect extraction:** I would evaluate a real LLM against a reviewed test set, validate every response against a strict schema, log low-confidence cases, and let students correct profile items.
3. **Concurrent updates and database limits:** I would move from SQLite to PostgreSQL, use transactions and idempotency keys, add indexes, and monitor query latency and lock contention. I would also add rate limiting, structured logs, metrics, and retry handling.

I would measure real traffic and failure patterns before adding more infrastructure. The assessment version stays small and easy to run.
