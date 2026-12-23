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
