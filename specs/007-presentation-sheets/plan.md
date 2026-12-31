# Plan
1. Implement pure model snapshots, fit/scale and page layout algorithms, text sanitization/limits and schedule capture.
2. Implement local PDF compositor using existing pinned jsPDF and session UI; integrate source capture and cleanup.
3. Validate original model unchanged, actual PDF MediaBox, vector scale and openings, image placement, schedule coverage, pagination and revisions using Node tests, browser UI and independent PyMuPDF rendering/text inspection. Review representative pages.
4. Document limits, update rendering skill, commit on existing branch and update draft PR.
