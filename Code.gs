/**
 * LinkedIn job alert email to Notion job tracker automation.
 *
 * Required Apps Script properties:
 * - NOTION_TOKEN
 * - NOTION_DATABASE_ID
 *
 * Optional Apps Script properties:
 * - GMAIL_QUERY
 */

const DEFAULT_GMAIL_QUERY =
  'from:(linkedin.com) subject:(job OR jobs OR alert) newer_than:14d -label:notion-job-tracker-processed';
const PROCESSED_LABEL_NAME = 'notion-job-tracker-processed';
const NOTION_VERSION = '2022-06-28';

function syncLinkedInJobAlertsToNotion() {
  const scriptProperties = PropertiesService.getScriptProperties();
  const notionToken = scriptProperties.getProperty('NOTION_TOKEN');
  const notionDatabaseId = scriptProperties.getProperty('NOTION_DATABASE_ID');
  const gmailQuery = scriptProperties.getProperty('GMAIL_QUERY') || DEFAULT_GMAIL_QUERY;

  if (!notionToken || !notionDatabaseId) {
    throw new Error(
      'Missing NOTION_TOKEN or NOTION_DATABASE_ID in Apps Script project properties.'
    );
  }

  const processedLabel = getOrCreateLabel(PROCESSED_LABEL_NAME);
  const threads = GmailApp.search(gmailQuery, 0, 25);
  let createdCount = 0;
  let skippedCount = 0;

  threads.forEach((thread) => {
    const messages = thread.getMessages();

    messages.forEach((message) => {
      const jobRecords = parseLinkedInJobAlertEmail({
        subject: message.getSubject(),
        plainBody: message.getPlainBody(),
        htmlBody: message.getBody(),
        receivedAt: message.getDate(),
      });

      if (jobRecords.length === 0) {
        skippedCount += 1;
        return;
      }

      jobRecords.forEach((jobRecord) => {
        createNotionJobPage(jobRecord, notionToken, notionDatabaseId);
        createdCount += 1;
      });
    });

    thread.addLabel(processedLabel);
  });

  Logger.log(`Created ${createdCount} Notion job pages. Skipped ${skippedCount} messages.`);
}

function getOrCreateLabel(labelName) {
  return GmailApp.getUserLabelByName(labelName) || GmailApp.createLabel(labelName);
}

function createNotionJobPage(jobRecord, notionToken, notionDatabaseId) {
  const payload = {
    parent: { database_id: notionDatabaseId },
    properties: {
      Role: {
        title: [{ text: { content: jobRecord.role } }],
      },
      Company: {
        rich_text: [{ text: { content: jobRecord.company } }],
      },
      Location: {
        rich_text: [{ text: { content: jobRecord.location } }],
      },
      'Job URL': {
        url: jobRecord.jobUrl || null,
      },
      Source: {
        select: { name: 'LinkedIn' },
      },
      Status: {
        select: { name: 'New' },
      },
      'Date Received': {
        date: { start: toIsoDate(jobRecord.receivedAt) },
      },
      'Email Subject': {
        rich_text: [{ text: { content: jobRecord.emailSubject } }],
      },
    },
    children: [
      {
        object: 'block',
        type: 'paragraph',
        paragraph: {
          rich_text: [
            {
              type: 'text',
              text: {
                content:
                  'Imported from a LinkedIn job alert email. Review the posting before applying.',
              },
            },
          ],
        },
      },
    ],
  };

  const response = UrlFetchApp.fetch('https://api.notion.com/v1/pages', {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Authorization: `Bearer ${notionToken}`,
      'Notion-Version': NOTION_VERSION,
    },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });

  const statusCode = response.getResponseCode();
  if (statusCode < 200 || statusCode >= 300) {
    throw new Error(`Notion API error ${statusCode}: ${response.getContentText()}`);
  }
}

function parseLinkedInJobAlertEmail(emailData) {
  const subject = normalizeWhitespace(emailData.subject || '');
  const plainBody = emailData.plainBody || '';
  const htmlBody = emailData.htmlBody || '';
  const receivedAt = emailData.receivedAt || new Date();
  const jobUrls = extractLinkedInJobUrls(`${htmlBody}\n${plainBody}`);
  const fallbackJobUrl = jobUrls[0] || '';

  const recordsFromBody = parseJobsFromBody(plainBody, subject, receivedAt, jobUrls);
  if (recordsFromBody.length > 0) {
    return recordsFromBody;
  }

  const recordFromSubject = parseJobFromSubject(subject, receivedAt, fallbackJobUrl);
  return recordFromSubject ? [recordFromSubject] : [];
}

function parseJobsFromBody(plainBody, subject, receivedAt, jobUrls) {
  const lines = plainBody
    .split(/\n|•|·/)
    .map((line) => normalizeWhitespace(line))
    .filter(Boolean);

  const records = [];
  const jobLinePattern = /^(.+?)\s+(?:at|@)\s+(.+?)(?:\s+[-–]\s+(.+))?$/i;

  lines.forEach((line) => {
    const cleanedLine = removeLinkedInNoise(line);
    const match = cleanedLine.match(jobLinePattern);

    if (!match) {
      return;
    }

    const role = cleanField(match[1]);
    const company = cleanField(match[2]);
    const location = cleanField(match[3] || 'Location not provided');

    if (role.length < 3 || company.length < 2) {
      return;
    }

    records.push({
      role,
      company,
      location,
      jobUrl: jobUrls[records.length] || jobUrls[0] || '',
      source: 'LinkedIn',
      status: 'New',
      receivedAt,
      emailSubject: subject,
    });
  });

  return records.slice(0, 10);
}

function parseJobFromSubject(subject, receivedAt, jobUrl) {
  const patterns = [
    /new\s+(.+?)\s+jobs?\s+at\s+(.+)/i,
    /(.+?)\s+at\s+(.+?)\s+is\s+hiring/i,
    /(.+?)\s+job\s+alert/i,
  ];

  for (let index = 0; index < patterns.length; index += 1) {
    const match = subject.match(patterns[index]);
    if (!match) {
      continue;
    }

    return {
      role: cleanField(match[1] || 'Role not provided'),
      company: cleanField(match[2] || 'Company not provided'),
      location: 'Location not provided',
      jobUrl,
      source: 'LinkedIn',
      status: 'New',
      receivedAt,
      emailSubject: subject,
    };
  }

  return null;
}

function extractFirstLinkedInJobUrl(text) {
  const jobUrls = extractLinkedInJobUrls(text);
  return jobUrls[0] || '';
}

function extractLinkedInJobUrls(text) {
  const urlMatch = String(text).match(/https?:\/\/[^\s"'<>]+/g);
  if (!urlMatch) {
    return [];
  }

  return urlMatch
    .filter((url) => url.includes('linkedin.com') && url.includes('jobs'))
    .map((url) => url.replace(/&amp;/g, '&'));
}

function removeLinkedInNoise(text) {
  return text
    .replace(/^promoted\s+/i, '')
    .replace(/\s+view job.*$/i, '')
    .replace(/\s+apply now.*$/i, '');
}

function cleanField(value) {
  return normalizeWhitespace(String(value || ''))
    .replace(/^[-–:]+/, '')
    .replace(/[-–:]+$/, '')
    .trim();
}

function normalizeWhitespace(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function toIsoDate(value) {
  const date = value instanceof Date ? value : new Date(value);
  return date.toISOString().slice(0, 10);
}

if (typeof module !== 'undefined') {
  module.exports = {
    parseLinkedInJobAlertEmail,
    parseJobsFromBody,
    parseJobFromSubject,
    extractFirstLinkedInJobUrl,
    extractLinkedInJobUrls,
  };
}
