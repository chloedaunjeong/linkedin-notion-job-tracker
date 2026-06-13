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
  'from:jobalerts-noreply@linkedin.com newer_than:14d -label:notion-job-tracker-processed';

const PROCESSED_LABEL_NAME = 'notion-job-tracker-processed';
const NOTION_VERSION = '2022-06-28';

/**
 * Main function.
 * Searches Gmail for LinkedIn job alert emails, parses job info,
 * creates Notion database records, and labels processed Gmail threads.
 */
function syncLinkedInJobAlertsToNotion() {
  const scriptProperties = PropertiesService.getScriptProperties();

  const notionToken = scriptProperties.getProperty('NOTION_TOKEN');
  const notionDatabaseId = scriptProperties.getProperty('NOTION_DATABASE_ID');
  const gmailQuery =
    scriptProperties.getProperty('GMAIL_QUERY') || DEFAULT_GMAIL_QUERY;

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

  Logger.log(
    `Created ${createdCount} Notion job pages. Skipped ${skippedCount} messages.`
  );
}

/**
 * Gets an existing Gmail label or creates it.
 */
function getOrCreateLabel(labelName) {
  return GmailApp.getUserLabelByName(labelName) || GmailApp.createLabel(labelName);
}

/**
 * Creates one Notion database page for one job record.
 */
function createNotionJobPage(jobRecord, notionToken, notionDatabaseId) {
  const payload = {
    parent: {
      database_id: notionDatabaseId,
    },

    properties: {
      Role: {
        title: [
          {
            text: {
              content: safeText(jobRecord.role || 'LinkedIn Job Alert', 200),
            },
          },
        ],
      },

      Company: {
        rich_text: [
          {
            text: {
              content: safeText(
                jobRecord.company || 'Company not provided',
                300
              ),
            },
          },
        ],
      },

      Location: {
        rich_text: [
          {
            text: {
              content: safeText(
                jobRecord.location || 'Location not provided',
                300
              ),
            },
          },
        ],
      },

      Status: {
        status: {
          name: 'New',
        },
      },

      'Easy Apply': {
        checkbox: Boolean(jobRecord.easyApply),
      },

      'Working mode': jobRecord.workingMode
        ? {
            select: {
              name: jobRecord.workingMode,
            },
          }
        : {
            select: null,
          },

      'Experience level': jobRecord.experienceLevel
        ? {
            select: {
              name: jobRecord.experienceLevel,
            },
          }
        : {
            select: null,
          },

      'Job URL': {
        url: jobRecord.jobUrl || null,
      },

      Source: {
        rich_text: [
          {
            text: {
              content: 'LinkedIn',
            },
          },
        ],
      },

      'Date Received': {
        date: {
          start: toIsoDate(jobRecord.receivedAt),
        },
      },

      'Email Subject': {
        rich_text: [
          {
            text: {
              content: safeText(jobRecord.emailSubject || '', 300),
            },
          },
        ],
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
    throw new Error(
      `Notion API error ${statusCode}: ${response.getContentText()}`
    );
  }
}

/**
 * Main parser for LinkedIn job alert emails.
 * Uses the subject line as the primary source because LinkedIn job alert subjects
 * are usually cleaner than the email body.
 */
function parseLinkedInJobAlertEmail(emailData) {
  const subject = normalizeWhitespace(emailData.subject || '');
  const plainBody = emailData.plainBody || '';
  const htmlBody = emailData.htmlBody || '';
  const receivedAt = emailData.receivedAt || new Date();

  const fullText = `${subject}\n${plainBody}`;
  const jobUrls = extractLinkedInJobUrls(`${htmlBody}\n${plainBody}`);
  const fallbackJobUrl = jobUrls[0] || '';

  const recordFromSubject = parseJobFromSubject(
    subject,
    receivedAt,
    fallbackJobUrl,
    fullText
  );

  return recordFromSubject ? [recordFromSubject] : [];
}

/**
 * Parses job role and company from LinkedIn job alert subject.
 *
 * Example:
 * "Program Manager at Kiaora Ventures"
 * → Role: Program Manager
 * → Company: Kiaora Ventures
 */
function parseJobFromSubject(subject, receivedAt, jobUrl, fullText) {
  const cleanedSubject = normalizeWhitespace(subject)
    .replace(/^New job alert:\s*/i, '')
    .replace(/^Job alert:\s*/i, '')
    .replace(/^New jobs?:\s*/i, '')
    .replace(/^Recommended job:\s*/i, '')
    .replace(/^LinkedIn Job Alert:\s*/i, '')
    .replace(/^“|”$/g, '')
    .replace(/^"|"$/g, '');

  const atMatch = cleanedSubject.match(/^(.+)\s+at\s+(.+)$/i);

  if (atMatch) {
    return {
      role: cleanField(atMatch[1]),
      company: cleanField(atMatch[2]),
      location: detectLocation(fullText),
      jobUrl,
      source: 'LinkedIn',
      status: 'New',
      easyApply: detectEasyApply(fullText),
      workingMode: detectWorkingMode(fullText),
      experienceLevel: detectExperienceLevel(fullText),
      receivedAt,
      emailSubject: subject,
    };
  }

  return {
    role: safeText(cleanedSubject || 'LinkedIn Job Alert', 200),
    company: 'Company not provided',
    location: detectLocation(fullText),
    jobUrl,
    source: 'LinkedIn',
    status: 'New',
    easyApply: detectEasyApply(fullText),
    workingMode: detectWorkingMode(fullText),
    experienceLevel: detectExperienceLevel(fullText),
    receivedAt,
    emailSubject: subject,
  };
}

/**
 * Detects whether the job supports LinkedIn Easy Apply.
 */
function detectEasyApply(text) {
  return /easy apply/i.test(String(text || ''));
}

/**
 * Detects working mode from subject/body text.
 * Make sure Notion select options match:
 * Remote, Hybrid, On-site
 */
function detectWorkingMode(text) {
  const value = String(text || '').toLowerCase();

  if (/remote|work from home|wfh/.test(value)) {
    return 'Remote';
  }

  if (/hybrid/.test(value)) {
    return 'Hybrid';
  }

  if (/on-site|onsite|on site/.test(value)) {
    return 'On-site';
  }

  return null;
}

/**
 * Detects experience level from subject/body text.
 * Make sure Notion select options match:
 * Internship, Entry level, Senior, Manager, Director+
 */
function detectExperienceLevel(text) {
  const value = String(text || '').toLowerCase();

  if (/intern|internship|graduate trainee|trainee/.test(value)) {
    return 'Internship';
  }

  if (/entry level|junior|associate|coordinator|assistant/.test(value)) {
    return 'Entry level';
  }

  if (/director|head of|vp|vice president|chief/.test(value)) {
    return 'Director+';
  }

  if (/senior|sr\.|lead|principal/.test(value)) {
    return 'Senior';
  }

  if (/manager|program manager|project manager|product manager|delivery manager/.test(value)) {
    return 'Manager';
  }

  return null;
}

/**
 * Detects location from subject/body text.
 * This is heuristic, so it may not be perfect for every LinkedIn email.
 */
function detectLocation(text) {
  const value = normalizeWhitespace(text || '');

  const explicitPatterns = [
    /Location\s*[:\-]\s*([^\n\r]+)/i,
    /Job location\s*[:\-]\s*([^\n\r]+)/i,
    /(?:Remote|Hybrid|On-site|Onsite|On site)\s+in\s+([A-Za-z가-힣 ,.-]+)/i,
  ];

  for (let index = 0; index < explicitPatterns.length; index += 1) {
    const match = value.match(explicitPatterns[index]);

    if (match && match[1]) {
      return cleanLocation(match[1]);
    }
  }

  const knownLocations = [
    'Seoul',
    'Busan',
    'Daegu',
    'Daejeon',
    'Incheon',
    'Pangyo',
    'Gyeonggi',
    'Korea',
    'South Korea',
    'Vancouver',
    'Toronto',
    'Canada',
    'Singapore',
    'Remote',
  ];

  for (let index = 0; index < knownLocations.length; index += 1) {
    const location = knownLocations[index];
    const regex = new RegExp(`\\b${escapeRegExp(location)}\\b`, 'i');

    if (regex.test(value)) {
      return location;
    }
  }

  if (/remote/i.test(value)) {
    return 'Remote';
  }

  return 'Location not provided';
}

/**
 * Cleans detected location text.
 */
function cleanLocation(value) {
  return cleanField(value)
    .replace(/Easy Apply.*$/i, '')
    .replace(/Actively hiring.*$/i, '')
    .replace(/Be an early applicant.*$/i, '')
    .replace(/Promoted.*$/i, '')
    .trim();
}

/**
 * Extracts the first LinkedIn job URL.
 */
function extractFirstLinkedInJobUrl(text) {
  const jobUrls = extractLinkedInJobUrls(text);
  return jobUrls[0] || '';
}

/**
 * Extracts LinkedIn job URLs from text or HTML.
 */
function extractLinkedInJobUrls(text) {
  const urlMatch = String(text).match(/https?:\/\/[^\s"'<>]+/g);

  if (!urlMatch) {
    return [];
  }

  const cleanedUrls = urlMatch
    .filter((url) => url.includes('linkedin.com') && url.includes('jobs'))
    .map((url) => url.replace(/&amp;/g, '&'))
    .map((url) => url.replace(/[)\].,]+$/, ''));

  return Array.from(new Set(cleanedUrls));
}

/**
 * Cleans parsed text fields.
 */
function cleanField(value) {
  return normalizeWhitespace(String(value || ''))
    .replace(/^[-–:]+/, '')
    .replace(/[-–:]+$/, '')
    .replace(/this email was intended for.*$/i, '')
    .replace(/chloe daun jeong.*$/i, '')
    .replace(/\(mba,\s*mit.*$/i, '')
    .trim();
}

/**
 * Normalizes whitespace.
 */
function normalizeWhitespace(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

/**
 * Safely trims text for Notion rich_text/title fields.
 * Notion rich_text content has a 2,000-character limit per text object.
 */
function safeText(value, maxLength) {
  const limit = maxLength || 1900;

  return normalizeWhitespace(value).slice(0, limit);
}

/**
 * Converts Date to YYYY-MM-DD.
 */
function toIsoDate(value) {
  const date = value instanceof Date ? value : new Date(value);

  return date.toISOString().slice(0, 10);
}

/**
 * Escapes text for RegExp.
 */
function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Local Node.js exports for parser testing.
 * Apps Script ignores this because module is undefined there.
 */
if (typeof module !== 'undefined') {
  module.exports = {
    parseLinkedInJobAlertEmail,
    parseJobFromSubject,
    extractFirstLinkedInJobUrl,
    extractLinkedInJobUrls,
    detectEasyApply,
    detectWorkingMode,
    detectExperienceLevel,
    detectLocation,
    safeText,
  };
}