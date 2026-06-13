# LinkedIn Job Alerts To Notion

## Project Overview

This mini portfolio project automates a job-search workflow:

1. LinkedIn sends job alert emails to Gmail.
2. Google Apps Script checks Gmail for new LinkedIn job alert emails.
3. The script parses the email subject and body for structured job details.
4. The script creates a new item in a Notion job tracker database.
5. The processed Gmail thread receives a label to reduce duplicate imports.

This project is designed for a technical project manager or AI healthcare
project manager portfolio because it shows workflow automation, API integration,
secure token handling, and clear stakeholder-friendly documentation.

## Current Parsing Approach

The current `Code.gs` uses the LinkedIn email subject as the primary source for
role and company because LinkedIn job alert subjects are usually cleaner than
the email body.

Example subject:

```text
New job alert: AI Healthcare Project Manager at Northstar Health
```

The script converts that into:

- Role: `AI Healthcare Project Manager`
- Company: `Northstar Health`
- Source: `LinkedIn`
- Status: `New`

The email body is still used to detect supporting fields such as location,
Easy Apply, working mode, experience level, and job URL.

## Why This Project Matters

Job searches create repeated manual tracking work. This automation reduces that
manual effort and creates a structured job pipeline in Notion.

It also demonstrates useful portfolio skills:

- API integration
- Workflow automation
- Requirements documentation
- Lightweight text parsing
- Secure handling of tokens
- Project management workflow thinking

## Scope And Exclusions

Included:

- Gmail search for LinkedIn job alert emails from `jobalerts-noreply@linkedin.com`
- Subject-first parsing for role and company
- Detection for location, Easy Apply, working mode, and experience level
- Notion page creation
- Processed-label tracking to reduce duplicate imports
- Local parser tests using Node.js
- Setup documentation

Excluded:

- Direct LinkedIn API access
- Scraping LinkedIn pages
- Applying to jobs automatically
- Storing passwords or API keys in code
- Guaranteeing perfect parsing for every LinkedIn email format

## Notion Database Setup

Create a Notion database with these properties. The property names must match
because the Notion API uses the names directly.

| Property | Type | Purpose |
| --- | --- | --- |
| Role | Title | Job title parsed from the email subject |
| Company | Rich text | Company name parsed from the email subject |
| Location | Rich text | Detected location or `Location not provided` |
| Status | Status | Workflow status, initially `New` |
| Easy Apply | Checkbox | Whether the email mentions LinkedIn Easy Apply |
| Working mode | Select | Remote, Hybrid, or On-site |
| Experience level | Select | Internship, Entry level, Senior, Manager, or Director+ |
| Job URL | URL | First LinkedIn jobs URL found in the email |
| Source | Rich text | `LinkedIn` |
| Date Received | Date | Gmail message date |
| Email Subject | Rich text | Original email subject |

Recommended `Status` options:

- New
- Reviewing
- Applied
- Interview
- Closed

Recommended `Working mode` select options:

- Remote
- Hybrid
- On-site

Recommended `Experience level` select options:

- Internship
- Entry level
- Senior
- Manager
- Director+

## Required Secrets

Store these in Google Apps Script project properties:

| Property | Description |
| --- | --- |
| `NOTION_TOKEN` | Your Notion integration secret |
| `NOTION_DATABASE_ID` | The Notion database ID |
| `GMAIL_QUERY` | Optional custom Gmail search query |

Do not commit these values to GitHub.

## How To Set Up Notion

1. Create a Notion integration at <https://www.notion.so/my-integrations>.
2. Give it permission to read and insert content.
3. Copy the internal integration token.
4. Open your Notion job tracker database.
5. Share the database with your integration.
6. Copy the database ID from the database URL.
7. Confirm the Notion properties match the table above.

## How To Set Up Google Apps Script

1. Go to <https://script.google.com>.
2. Create a new Apps Script project.
3. Copy `Code.gs` into the Apps Script editor.
4. Copy `appsscript.json` into the Apps Script project manifest.
5. Add these script properties:
   - `NOTION_TOKEN`
   - `NOTION_DATABASE_ID`
   - Optional: `GMAIL_QUERY`
6. Run `syncLinkedInJobAlertsToNotion` manually once.
7. Approve the requested Gmail and external request permissions.
8. Create a time-based trigger to run the function daily or hourly.

## Default Gmail Query

The script uses this default query if `GMAIL_QUERY` is not set:

```text
from:jobalerts-noreply@linkedin.com newer_than:14d -label:notion-job-tracker-processed
```

You can customize `GMAIL_QUERY` if LinkedIn sends your alerts from a different
address or if you want a narrower search.

## Local Parser Test

The Apps Script parser can be tested locally with Node.js.

From this folder, run:

```bash
node parser.test.js
```

This does not call Gmail or Notion. It only checks that sample LinkedIn-like
email content is converted into the fields expected by the Notion payload.

## Responsible Automation Notes

- This project uses job alert emails that you already receive.
- It does not scrape LinkedIn pages.
- It does not automate job applications.
- It avoids storing API tokens in source code.
- You should review imported jobs before applying.

## Limitations

- Email parsing is heuristic and may need adjustment if LinkedIn changes its
  email format.
- One email currently creates one Notion record based mainly on the subject.
- Duplicate prevention is based on a Gmail processed label, not a Notion
  database lookup.
- The script assumes your Notion property names and types match the documented
  schema.

## Future Improvements

- Add duplicate checking against existing Notion rows.
- Add a dashboard view grouped by application status.
- Add email summary statistics, such as jobs imported per week.
- Add a manual review queue for emails that could not be parsed confidently.
- Add support for multiple job sources, such as Indeed or company career alerts.
