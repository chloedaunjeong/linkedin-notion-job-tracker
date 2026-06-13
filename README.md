# LinkedIn Job Alerts To Notion

## Project Overview

This mini portfolio project automates a job-search workflow:

1. LinkedIn sends job alert emails to Gmail.
2. Google Apps Script checks Gmail for new LinkedIn job alerts.
3. The script extracts the role, company, location, and job link.
4. The script creates a new item in a Notion job tracker database.

This is designed as a practical automation project for technical project
manager, AI healthcare project manager, and technology-business bridge roles.

## Why This Project Matters

Job searches create a lot of repeated manual tracking work. This automation
reduces that manual work and creates a structured job pipeline in Notion.

It also demonstrates useful portfolio skills:

- API integration
- Workflow automation
- Requirements documentation
- Lightweight data parsing
- Secure handling of tokens
- Project management thinking

## Scope And Exclusions

Included:

- Gmail search for LinkedIn job alert emails
- Email parsing logic for common LinkedIn job alert formats
- Notion page creation
- Processed-label tracking to reduce duplicate imports
- Local parser test using Node.js
- Setup documentation

Excluded:

- Direct LinkedIn API access
- Scraping LinkedIn pages
- Applying to jobs automatically
- Storing passwords or API keys in code
- Guaranteeing perfect parsing for every LinkedIn email design

## Notion Database Setup

Create a Notion database with these properties:

| Property | Type | Purpose |
| --- | --- | --- |
| Role | Title | Job title |
| Company | Rich text | Company name |
| Location | Rich text | Job location |
| Job URL | URL | Link from the LinkedIn email |
| Source | Select | Example: LinkedIn |
| Status | Select | Example: New, Reviewing, Applied, Interview, Closed |
| Date Received | Date | Email date |
| Email Subject | Rich text | Original email subject |

Recommended status options:

- New
- Reviewing
- Applied
- Interview
- Closed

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
2. Give it insert/read content capability.
3. Copy the internal integration token.
4. Open your Notion job tracker database.
5. Share the database with your integration.
6. Copy the database ID from the database URL.

## How To Set Up Google Apps Script

1. Go to <https://script.google.com>.
2. Create a new Apps Script project.
3. Copy `Code.gs` into the Apps Script editor.
4. Add the script properties:
   - `NOTION_TOKEN`
   - `NOTION_DATABASE_ID`
   - Optional: `GMAIL_QUERY`
5. Run `syncLinkedInJobAlertsToNotion` manually once.
6. Approve the requested Gmail and external request permissions.
7. Create a time-based trigger to run the function daily or hourly.

## Default Gmail Query

The script uses this default query if `GMAIL_QUERY` is not set:

```text
from:(linkedin.com) subject:(job OR jobs OR alert) newer_than:14d -label:notion-job-tracker-processed
```

You can customize this after seeing the exact sender and subject line of your
LinkedIn job alerts.

## Local Parser Test

The Apps Script code is written so that the parsing function can also be tested
locally with Node.js.

Run:

```bash
node linkedin_notion_job_tracker/parser.test.js
```

This does not call Gmail or Notion. It only checks that sample LinkedIn-like
email text can be converted into structured job records.

## Responsible Automation Notes

- This project uses job alert emails that you already receive.
- It does not scrape LinkedIn pages.
- It does not automate job applications.
- It avoids storing API tokens in source code.
- You should review imported jobs before applying.

## Future Improvements

- Add duplicate checking against existing Notion rows.
- Add a dashboard view grouped by application status.
- Add email summary statistics, such as jobs imported per week.
- Add a manual review queue for emails that could not be parsed confidently.
- Add support for multiple sources, such as Indeed or company career alerts.
