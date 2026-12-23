# EDGE GLASS Intelligence Hub

A standalone, responsive dashboard prototype for the EDGE GLASS Social Media Intelligence Agent.

## Current scope
- Overview of the agent's research and content workflow.
- Daily content direction preview.
- Research signal table with client-side filtering.
- Component status panel and workflow sequence.
- Responsive layout for desktop, tablet and mobile.
- No build step or third-party JavaScript dependency.

## Important data boundary
This first version is a **UI prototype**. It uses clearly labelled illustrative values and does not connect to the live Google Sheet or Apps Script project. Do not treat the numbers, sample content idea, chart, or activity list as current operational results.

The reviewed workbook snapshot documented:
- 92 Trend Research records and 92 Intelligence History records.
- 10 Content Ideas and 15 Instagram Content Ideas.
- Competitor Research and Audience Insights tabs were empty in that snapshot.

Those are snapshot figures, not live counts. The dashboard deliberately avoids exposing API keys, script properties, raw private records, or recipient email addresses.

## Run locally
Open `index.html` in a browser. No package installation is required.

## Next integration stage
Add a read-only Apps Script JSON endpoint that returns an allowlisted public dashboard payload. Keep the endpoint separate from the agent's write operations. Validate access, output fields, caching and error handling before enabling any public deployment. Never return API keys, email addresses, raw competitor intelligence, or unrestricted spreadsheet rows.

## Repository
This dashboard is maintained on the `feature/intelligence-dashboard` branch of the EDGE GLASS Social Intelligence Agent repository.


## Live read-only connection

The dashboard now includes a public read-only Apps Script endpoint in `apps-script/DashboardApi.gs`. It returns only:
- Aggregate counts for research, analysed history, content concepts and daily reports.
- The latest daily content brief's idea, industry, short summary and implementation note.
- Up to 12 recent research signals with topic, audience, priority, change status, platform and format.
- A refresh timestamp.

It deliberately excludes API keys, Script Properties, email addresses, AI reasoning, source URLs, raw spreadsheet rows and competitor research.

### Enable the endpoint

1. Open the Apps Script project linked to the operational spreadsheet.
2. Add the contents of `apps-script/DashboardApi.gs` as a new script file named `DashboardApi.gs`. Do not replace `Code.js`.
3. Save, then run `testPublicDashboardPayload` from the Apps Script editor. Authorise it if prompted. Inspect the execution log and confirm that the response contains only the public fields listed above.
4. In Apps Script, choose **Deploy → New deployment → Web app**.
5. Set **Execute as** to **Me** and **Who has access** to **Anyone**. This makes the allowlisted dashboard data publicly readable. Do not proceed if your organisation's policies prohibit public web apps.
6. Deploy and copy the Web App URL ending in `/exec`.
7. In `dashboard/index.html`, replace `PASTE_APPS_SCRIPT_WEB_APP_URL_HERE` with that exact URL.
8. Commit the configured dashboard file to this development branch and host the dashboard as a static page (or open it locally for a test).

The endpoint caches the public payload for five minutes. The dashboard uses JSONP for cross-origin browser compatibility. The response is intentionally read-only; there are no public actions that can trigger research, send emails or modify the spreadsheet.

### Important deployment boundary

Adding the endpoint source to GitHub does **not** deploy it to Apps Script. The web-app deployment and URL configuration are separate manual steps. Until both are completed, the dashboard displays a setup/connection status and does not pretend to show live data.

Do not enable public access until you have reviewed the exact output of `testPublicDashboardPayload`. Treat all returned editorial content as public once the endpoint is deployed.
