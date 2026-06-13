const assert = require('assert');
const {
  parseLinkedInJobAlertEmail,
  extractFirstLinkedInJobUrl,
  extractLinkedInJobUrls,
} = require('./Code.gs');

const sampleEmail = {
  subject: 'New AI Project Manager jobs in Toronto',
  plainBody: `
    AI Healthcare Project Manager at Northstar Health - Toronto, Ontario, Canada
    Technical Project Manager at CloudCare Systems - Remote
    View job
  `,
  htmlBody:
    '<a href="https://www.linkedin.com/jobs/view/123456789/?trackingId=abc">View job</a>' +
    '<a href="https://www.linkedin.com/jobs/view/987654321/?trackingId=def">View job</a>',
  receivedAt: new Date('2026-06-13T10:00:00Z'),
};

const parsedJobs = parseLinkedInJobAlertEmail(sampleEmail);

assert.strictEqual(parsedJobs.length, 2);
assert.strictEqual(parsedJobs[0].role, 'AI Healthcare Project Manager');
assert.strictEqual(parsedJobs[0].company, 'Northstar Health');
assert.strictEqual(parsedJobs[0].location, 'Toronto, Ontario, Canada');
assert.strictEqual(parsedJobs[0].source, 'LinkedIn');
assert.strictEqual(parsedJobs[0].status, 'New');
assert.ok(parsedJobs[0].jobUrl.includes('linkedin.com/jobs/view/123456789'));
assert.ok(parsedJobs[1].jobUrl.includes('linkedin.com/jobs/view/987654321'));

const extractedUrl = extractFirstLinkedInJobUrl(
  'Open https://www.linkedin.com/jobs/view/999?trackingId=test for details.'
);
assert.strictEqual(extractedUrl, 'https://www.linkedin.com/jobs/view/999?trackingId=test');

const extractedUrls = extractLinkedInJobUrls(
  'One https://www.linkedin.com/jobs/view/111 and two https://www.linkedin.com/jobs/view/222'
);
assert.deepStrictEqual(extractedUrls, [
  'https://www.linkedin.com/jobs/view/111',
  'https://www.linkedin.com/jobs/view/222',
]);

const subjectFallbackJobs = parseLinkedInJobAlertEmail({
  subject: 'Senior Technical Project Manager at Example Health is hiring',
  plainBody: 'See jobs that match your profile.',
  htmlBody: '',
  receivedAt: new Date('2026-06-13T10:00:00Z'),
});

assert.strictEqual(subjectFallbackJobs.length, 1);
assert.strictEqual(subjectFallbackJobs[0].role, 'Senior Technical Project Manager');
assert.strictEqual(subjectFallbackJobs[0].company, 'Example Health');

console.log('Parser tests passed.');
