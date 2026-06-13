const assert = require('assert');
const {
  parseLinkedInJobAlertEmail,
  parseJobFromSubject,
  extractFirstLinkedInJobUrl,
  extractLinkedInJobUrls,
  detectEasyApply,
  detectWorkingMode,
  detectExperienceLevel,
  detectLocation,
  safeText,
} = require('/Users/mac/Desktop/linkedin_notion_job_tracker/Code.gs');

const sampleEmail = {
  subject: 'New job alert: AI Healthcare Project Manager at Northstar Health',
  plainBody: `
    Hybrid in Toronto
    Easy Apply
    Senior level role supporting healthcare AI delivery.
  `,
  htmlBody:
    '<a href="https://www.linkedin.com/jobs/view/123456789/?trackingId=abc">View job</a>',
  receivedAt: new Date('2026-06-13T10:00:00Z'),
};

const parsedJobs = parseLinkedInJobAlertEmail(sampleEmail);

assert.strictEqual(parsedJobs.length, 1);
assert.strictEqual(parsedJobs[0].role, 'AI Healthcare Project Manager');
assert.strictEqual(parsedJobs[0].company, 'Northstar Health');
assert.strictEqual(parsedJobs[0].location, 'Toronto');
assert.strictEqual(parsedJobs[0].source, 'LinkedIn');
assert.strictEqual(parsedJobs[0].status, 'New');
assert.strictEqual(parsedJobs[0].easyApply, true);
assert.strictEqual(parsedJobs[0].workingMode, 'Hybrid');
assert.strictEqual(parsedJobs[0].experienceLevel, 'Senior');
assert.ok(parsedJobs[0].jobUrl.includes('linkedin.com/jobs/view/123456789'));

const fallbackSubjectJob = parseLinkedInJobAlertEmail({
  subject: 'Recommended job: Technical Project Manager',
  plainBody: 'Remote role. Easy Apply.',
  htmlBody: '',
  receivedAt: new Date('2026-06-13T10:00:00Z'),
});

assert.strictEqual(fallbackSubjectJob.length, 1);
assert.strictEqual(fallbackSubjectJob[0].role, 'Technical Project Manager');
assert.strictEqual(fallbackSubjectJob[0].company, 'Company not provided');
assert.strictEqual(fallbackSubjectJob[0].location, 'Remote');
assert.strictEqual(fallbackSubjectJob[0].workingMode, 'Remote');

const directSubjectJob = parseJobFromSubject(
  'Program Manager at Kiaora Ventures',
  new Date('2026-06-13T10:00:00Z'),
  'https://www.linkedin.com/jobs/view/999',
  'Program Manager at Kiaora Ventures On-site in Seoul Easy Apply'
);

assert.strictEqual(directSubjectJob.role, 'Program Manager');
assert.strictEqual(directSubjectJob.company, 'Kiaora Ventures');
assert.strictEqual(directSubjectJob.location, 'Seoul');
assert.strictEqual(directSubjectJob.workingMode, 'On-site');
assert.strictEqual(directSubjectJob.experienceLevel, 'Manager');

const extractedUrl = extractFirstLinkedInJobUrl(
  'Open https://www.linkedin.com/jobs/view/999?trackingId=test for details.'
);
assert.strictEqual(extractedUrl, 'https://www.linkedin.com/jobs/view/999?trackingId=test');

const extractedUrls = extractLinkedInJobUrls(
  'One https://www.linkedin.com/jobs/view/111 and one duplicate https://www.linkedin.com/jobs/view/111. Then https://www.linkedin.com/jobs/view/222)'
);
assert.deepStrictEqual(extractedUrls, [
  'https://www.linkedin.com/jobs/view/111',
  'https://www.linkedin.com/jobs/view/222',
]);

assert.strictEqual(detectEasyApply('This job supports Easy Apply.'), true);
assert.strictEqual(detectEasyApply('Apply on company website.'), false);
assert.strictEqual(detectWorkingMode('Work from home available'), 'Remote');
assert.strictEqual(detectWorkingMode('Hybrid in Vancouver'), 'Hybrid');
assert.strictEqual(detectWorkingMode('Onsite in Seoul'), 'On-site');
assert.strictEqual(detectExperienceLevel('Entry level project coordinator'), 'Entry level');
assert.strictEqual(detectExperienceLevel('Director of AI programs'), 'Director+');
assert.strictEqual(detectLocation('Location: Vancouver, Canada Easy Apply'), 'Vancouver, Canada');
assert.strictEqual(safeText('x'.repeat(2500), 200).length, 200);

console.log('Parser tests passed.');
