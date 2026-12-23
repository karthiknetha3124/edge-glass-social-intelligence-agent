/**
 * EDGE GLASS Intelligence Hub — public read-only dashboard API.
 *
 * Returns only explicitly allowlisted aggregate and editorial fields.
 * Never expose source URLs, AI reasoning, recipient addresses, Script Properties,
 * API keys, raw spreadsheet rows, or competitor records through this endpoint.
 *
 * Deploy as a Web App only after reviewing the public fields below.
 * Execute as: Me. Access: Anyone.
 */
function doGet(e) {
  const params = (e && e.parameter) || {};
  const callback = String(params.callback || "");

  // JSONP callback is used by the static dashboard to avoid cross-origin fetch issues.
  if (callback && !/^[A-Za-z_$][0-9A-Za-z_$\.]{0,80}$/.test(callback)) {
    return ContentService.createTextOutput("/* Invalid callback */")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  const cache = CacheService.getScriptCache();
  const cached = cache.get("public_dashboard_payload_v1");
  let payload;

  if (cached) {
    payload = JSON.parse(cached);
  } else {
    payload = buildPublicDashboardPayload_();
    cache.put("public_dashboard_payload_v1", JSON.stringify(payload), 300);
  }

  const body = callback
    ? callback + "(" + JSON.stringify(payload) + ");"
    : JSON.stringify(payload);

  return ContentService.createTextOutput(body).setMimeType(
    callback ? ContentService.MimeType.JAVASCRIPT : ContentService.MimeType.JSON
  );
}

function buildPublicDashboardPayload_() {
  const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);
  const tz = Session.getScriptTimeZone() || "Asia/Kolkata";

  function readSheet(name) {
    const sheet = ss.getSheetByName(name);
    if (!sheet || sheet.getLastRow() < 2) return { headers: [], rows: [] };
    const values = sheet.getDataRange().getDisplayValues();
    return { headers: values[0].map(String), rows: values.slice(1) };
  }

  function col(headers, name) {
    return headers.indexOf(name);
  }

  function cell(row, headers, name) {
    const i = col(headers, name);
    return i < 0 ? "" : String(row[i] || "").trim();
  }

  const trend = readSheet("Trend Research");
  const history = readSheet("Intelligence History");
  const reports = readSheet("Daily Reports");
  const dailyBriefs = readSheet("Daily Content Briefs");

  // Raw research titles, audiences and competitor-derived signals are intentionally
  // excluded from the public endpoint. The dashboard keeps curated illustrative
  // category labels until a separately reviewed public taxonomy is approved.
  const signals = [];

  let latestBrief = null;
  if (dailyBriefs.rows.length) {
    const row = dailyBriefs.rows[dailyBriefs.rows.length - 1];
    latestBrief = {
      date: cell(row, dailyBriefs.headers, "Brief Date"),
      idea: cell(row, dailyBriefs.headers, "Today's Content Idea"),
      industry: cell(row, dailyBriefs.headers, "Today's Focusing Industry"),
      summary: cell(row, dailyBriefs.headers, "Idea Summary"),
      howItWorks: cell(row, dailyBriefs.headers, "How It Can Work")
    };
  }

  // Publish only daily aggregate counts from Analysis Date; no row-level data.
  const activityByDate = {};
  const analysisDateIndex = col(history.headers, "Analysis Date");
  if (analysisDateIndex >= 0) {
    history.rows.forEach(row => {
      const raw = String(row[analysisDateIndex] || "").trim();
      if (!raw) return;
      let date = null;
      const parsed = new Date(raw);
      if (!isNaN(parsed.getTime())) {
        date = Utilities.formatDate(parsed, tz, "yyyy-MM-dd");
      } else {
        const parts = raw.split("/");
        if (parts.length === 3 && parts[2].length === 4) date = parts[2] + "-" + String(parts[1]).padStart(2, "0") + "-" + String(parts[0]).padStart(2, "0");
      }
      if (date) activityByDate[date] = (activityByDate[date] || 0) + 1;
    });
  }
  const activity = [];
  for (let offset = 6; offset >= 0; offset--) {
    const day = new Date();
    day.setDate(day.getDate() - offset);
    const key = Utilities.formatDate(day, tz, "yyyy-MM-dd");
    activity.push({
      date: key,
      label: Utilities.formatDate(day, tz, "EEE"),
      analysed: activityByDate[key] || 0
    });
  }

  const latestReport = reports.rows.length
    ? reports.rows[reports.rows.length - 1]
    : null;

  return {
    ok: true,
    generatedAt: Utilities.formatDate(new Date(), tz, "yyyy-MM-dd HH:mm:ss"),
    counts: {
      researchRecords: trend.rows.filter(row => row.some(value => String(value).trim())).length,
      analysedRecords: history.rows.filter(row => row.some(value => String(value).trim())).length,
      contentConcepts: readSheet("Content Ideas").rows.filter(row => row.some(value => String(value).trim())).length +
        readSheet("Instagram Content Ideas").rows.filter(row => row.some(value => String(value).trim())).length,
      dailyReports: reports.rows.filter(row => row.some(value => String(value).trim())).length
    },
    latestBrief: latestBrief,
    signals: signals,
    activity: activity,
    latestReportDate: latestReport ? cell(latestReport, reports.headers, "Report Date") : ""
  };
}

/** Run manually in Apps Script to validate the allowlisted payload before deployment. */
function testPublicDashboardPayload() {
  const payload = buildPublicDashboardPayload_();
  Logger.log(JSON.stringify(payload, null, 2));
  return payload;
}
