// ==================================================
// EDGE GLASS | WEEKLY INTELLIGENCE BRIEF
// ==================================================
// This file is intentionally separate from Code.js so the
// weekly briefing can be reviewed independently before deployment.

const WEEKLY_BRIEF_SHEET = "Weekly Intelligence Brief";
const WEEKLY_BRIEF_RECIPIENTS = [
  "rooshika@edgeglass.in",
  "vijay@edgeglass.in",
  "karthik@edgeglass.in"
];

function runEdgeGlassWeeklyBrief() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) {
    Logger.log("Another intelligence run is active. Weekly brief skipped.");
    return { sent: false, reason: "LOCKED" };
  }

  try {
    const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);
    const researchSheet = ss.getSheetByName("Trend Research");
    if (!researchSheet || researchSheet.getLastRow() < 2) {
      return recordWeeklyBriefSkip_(ss, "No research records are available.");
    }

    const now = new Date();
    const windowStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const rows = researchSheet.getRange(
      2, 1, researchSheet.getLastRow() - 1, 15
    ).getValues();

    const freshRecords = rows
      .filter(row => {
        const discovered = row[0] instanceof Date ? row[0] : new Date(row[0]);
        return !isNaN(discovered.getTime()) &&
          discovered >= windowStart &&
          discovered <= now &&
          String(row[14] || "").toLowerCase() === "done";
      })
      .map(row => ({
        discoveredAt: row[0],
        sourceType: row[1],
        title: row[2],
        sourceUrl: row[3],
        popularity: row[4],
        topic: row[5],
        initialContext: row[6],
        relevanceScore: row[7],
        targetAudience: row[8],
        contentOpportunity: row[9],
        recommendedPlatform: row[10],
        contentFormat: row[11],
        priority: row[12],
        reasoning: row[13]
      }));

    const briefSheet = getWeeklyBriefSheet_(ss);
    const existingEdition = findWeeklyBriefForWeek_(briefSheet, now);
    if (existingEdition) {
      if (existingEdition.status === "QUALITY PASSED — EMAIL PENDING") {
        // A pending row means the email attempt was never marked as started.
        // Resume the saved edition instead of generating a second one.
        const savedBrief = JSON.parse(briefSheet.getRange(existingEdition.row, 8).getValue());
        briefSheet.getRange(existingEdition.row, 5).setValue("SENDING — DELIVERY NOT YET CONFIRMED");
        try {
          sendWeeklyBriefEmail_(ss, savedBrief, existingEdition.start, existingEdition.end);
          briefSheet.getRange(existingEdition.row, 5).setValue("SENT");
          briefSheet.getRange(existingEdition.row, 6).setValue(new Date());
          Logger.log("Pending weekly brief successfully sent.");
          return { sent: true, resumed: true };
        } catch (sendError) {
          briefSheet.getRange(existingEdition.row, 5).setValue("DELIVERY UNCERTAIN — CHECK EMAIL");
          throw sendError;
        }
      }
      Logger.log("A weekly brief already exists for this calendar week: " + existingEdition.status);
      return { sent: false, reason: "WEEK_ALREADY_PROCESSED", status: existingEdition.status };
    }

    if (freshRecords.length < 3) {
      return recordWeeklyBriefSkip_(
        ss,
        "Only " + freshRecords.length +
        " newly analysed research records were found in the last seven days; minimum is three."
      );
    }

    const previousTitles = getRecentBriefTitles_(briefSheet);
    const brief = generateWeeklyBrief_(freshRecords, previousTitles);

    const validation = validateWeeklyBrief_(brief, freshRecords, previousTitles);
    if (!validation.ok) {
      return recordWeeklyBriefSkip_(ss, "Quality gate failed: " + validation.reason);
    }

    const saved = saveWeeklyBrief_(briefSheet, brief, freshRecords.length, windowStart, now);
    // Mark the send attempt before calling MailApp. If execution stops after
    // delivery but before the SENT update, a later run will not send it twice.
    briefSheet.getRange(saved.row, 5).setValue("SENDING — DELIVERY NOT YET CONFIRMED");
    try {
      sendWeeklyBriefEmail_(ss, brief, windowStart, now);
      briefSheet.getRange(saved.row, 5).setValue("SENT");
      briefSheet.getRange(saved.row, 6).setValue(new Date());
    } catch (sendError) {
      briefSheet.getRange(saved.row, 5).setValue("DELIVERY UNCERTAIN — CHECK EMAIL");
      throw sendError;
    }
    Logger.log("Weekly Intelligence Brief sent. Concepts: " + brief.contentConcepts.length);
    return { sent: true, concepts: brief.contentConcepts.length };

  } catch (error) {
    Logger.log("WEEKLY BRIEF ERROR: " + error.message);
    throw error;
  } finally {
    lock.releaseLock();
  }
}

// SAFE TEST: reads research and calls Gemini, but does not write to Sheets,
// send email, create a trigger, or modify existing report history.
function testEdgeGlassWeeklyBriefDryRun() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) {
    Logger.log("DRY RUN STOPPED: another intelligence run is active.");
    return { ok: false, reason: "LOCKED" };
  }

  try {
    const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);
    const researchSheet = ss.getSheetByName("Trend Research");
    if (!researchSheet || researchSheet.getLastRow() < 2) {
      Logger.log("DRY RUN FAILED: no research records are available.");
      return { ok: false, reason: "NO_RESEARCH" };
    }

    const now = new Date();
    const windowStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const rows = researchSheet.getRange(
      2, 1, researchSheet.getLastRow() - 1, 15
    ).getValues();

    const freshRecords = rows
      .filter(row => {
        const discovered = row[0] instanceof Date ? row[0] : new Date(row[0]);
        return !isNaN(discovered.getTime()) &&
          discovered >= windowStart &&
          discovered <= now &&
          String(row[14] || "").toLowerCase() === "done";
      })
      .map(row => ({
        discoveredAt: row[0],
        sourceType: row[1],
        title: row[2],
        sourceUrl: row[3],
        popularity: row[4],
        topic: row[5],
        initialContext: row[6],
        relevanceScore: row[7],
        targetAudience: row[8],
        contentOpportunity: row[9],
        recommendedPlatform: row[10],
        contentFormat: row[11],
        priority: row[12],
        reasoning: row[13]
      }));

    Logger.log("DRY RUN — no data will be saved and no email will be sent.");
    Logger.log("Research records analysed in last 7 days: " + freshRecords.length);

    if (freshRecords.length < 3) {
      Logger.log("DRY RUN FAILED: minimum of 3 analysed records is required.");
      return { ok: false, reason: "INSUFFICIENT_RESEARCH", recordCount: freshRecords.length };
    }

    const existingSheet = ss.getSheetByName(WEEKLY_BRIEF_SHEET);
    if (existingSheet) {
      const existingEdition = findWeeklyBriefForWeek_(existingSheet, now);
      if (existingEdition) {
        Logger.log("DUPLICATE GUARD PASSED: this calendar week already has an edition with status: " +
          existingEdition.status);
        return {
          ok: false,
          reason: "WEEK_ALREADY_PROCESSED",
          status: existingEdition.status,
          recordCount: freshRecords.length
        };
      }
    }

    const previousTitles = existingSheet ? getRecentBriefTitles_(existingSheet) : [];
    const brief = generateWeeklyBrief_(freshRecords, previousTitles);
    const validation = validateWeeklyBrief_(brief, freshRecords, previousTitles);

    Logger.log("QUALITY GATE: " + (validation.ok ? "PASSED" : "FAILED"));
    if (!validation.ok) {
      Logger.log("QUALITY GATE REASON: " + validation.reason);
      return {
        ok: false,
        reason: "QUALITY_GATE_FAILED",
        detail: validation.reason,
        recordCount: freshRecords.length
      };
    }

    Logger.log("EXECUTIVE SUMMARY: " + brief.executiveSummary);
    Logger.log("WEEKLY HIGHLIGHTS: " + brief.weeklyHighlights.length);
    Logger.log("AUDIENCE INSIGHTS: " + brief.audienceInsights.length);
    Logger.log("CONTENT CONCEPTS: " + brief.contentConcepts.length);
    brief.contentConcepts.forEach((idea, index) => {
      Logger.log("CONCEPT " + (index + 1) + ": " + idea.title +
        " | " + idea.platform + " | " + idea.format);
    });
    Logger.log("PRIORITY ACTIONS: " + brief.priorityActions.length);
    Logger.log("EMAIL: NOT SENT (DRY RUN)");
    Logger.log("SHEETS: NO CHANGES MADE");
    Logger.log("DRY RUN COMPLETED SUCCESSFULLY.");

    return {
      ok: true,
      recordCount: freshRecords.length,
      conceptCount: brief.contentConcepts.length,
      highlightCount: brief.weeklyHighlights.length,
      audienceInsightCount: brief.audienceInsights.length,
      priorityActionCount: brief.priorityActions.length,
      conceptTitles: brief.contentConcepts.map(idea => idea.title)
    };
  } catch (error) {
    Logger.log("DRY RUN ERROR: " + error.message);
    throw error;
  } finally {
    lock.releaseLock();
  }
}

function getWeeklyBriefSheet_(ss) {
  let sheet = ss.getSheetByName(WEEKLY_BRIEF_SHEET);
  if (!sheet) sheet = ss.insertSheet(WEEKLY_BRIEF_SHEET);

  const headers = [
    "Generated At", "Period Start", "Period End",
    "Research Records", "Delivery Status", "Sent At",
    "Executive Summary", "Brief JSON"
  ];

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  } else {
    const current = sheet.getRange(1, 1, 1, headers.length).getDisplayValues()[0];
    if (current.some((value, index) => value !== headers[index])) {
      throw new Error("Weekly Intelligence Brief sheet has unexpected headers. No changes made.");
    }
  }
  return sheet;
}

function findWeeklyBriefForWeek_(sheet, referenceDate) {
  if (sheet.getLastRow() < 2) return null;
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, 5).getValues();
  const targetWeek = getWeeklyBriefWeekKey_(referenceDate);
  const blockingStatuses = [
    "QUALITY PASSED — EMAIL PENDING",
    "SENDING — DELIVERY NOT YET CONFIRMED",
    "SENT",
    "DELIVERY UNCERTAIN — CHECK EMAIL"
  ];

  for (let i = values.length - 1; i >= 0; i--) {
    const generatedAt = values[i][0] instanceof Date ? values[i][0] : new Date(values[i][0]);
    const status = String(values[i][4] || "");
    if (!isNaN(generatedAt.getTime()) &&
        getWeeklyBriefWeekKey_(generatedAt) === targetWeek &&
        blockingStatuses.includes(status)) {
      return {
        row: i + 2,
        status: status,
        start: values[i][1],
        end: values[i][2]
      };
    }
  }
  return null;
}

function getWeeklyBriefWeekKey_(date) {
  const tz = Session.getScriptTimeZone();
  const localDate = Utilities.formatDate(date, tz, "yyyy-MM-dd").split("-").map(Number);
  const utcDate = new Date(Date.UTC(localDate[0], localDate[1] - 1, localDate[2]));
  const daysSinceMonday = (utcDate.getUTCDay() + 6) % 7;
  utcDate.setUTCDate(utcDate.getUTCDate() - daysSinceMonday);
  return Utilities.formatDate(utcDate, "UTC", "yyyy-MM-dd");
}

function getRecentBriefTitles_(sheet) {
  if (sheet.getLastRow() < 2) return [];
  const start = Math.max(2, sheet.getLastRow() - 5);
  const values = sheet.getRange(start, 8, sheet.getLastRow() - start + 1, 1).getValues();
  const titles = [];
  values.forEach(row => {
    try {
      const parsed = JSON.parse(row[0]);
      (parsed.contentConcepts || []).forEach(item => titles.push(item.title));
    } catch (error) {
      Logger.log("Could not parse an older brief for novelty comparison.");
    }
  });
  return titles;
}

function generateWeeklyBrief_(records, previousTitles) {
  const apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
  if (!apiKey) throw new Error("Gemini API key missing.");

  const prompt = [
    "You are EDGE GLASS's senior marketing intelligence and creative strategy team.",
    "EDGE GLASS provides switchable smart glass / PDLC solutions.",
    "Create a genuinely useful weekly marketing brief for an Indian audience.",
    "Use only the supplied research as evidence. Recommendations may be creative, but label them as recommendations rather than observed facts.",
    "Do not invent market statistics, product specifications, customer testimonials, competitor actions or source links.",
    "The brief must be skimmable in seconds but detailed enough that the team can create content without doing another research round.",
    "",
    "NEWLY ANALYSED RESEARCH FROM THE LAST SEVEN DAYS:",
    JSON.stringify(records),
    "",
    "CONTENT TITLES USED IN RECENT BRIEFS — DO NOT REPEAT OR LIGHTLY REWORD:",
    JSON.stringify(previousTitles),
    "",
    "Return ONLY valid JSON in this exact structure:",
    JSON.stringify({
      executiveSummary: "45-65 words, state the most important new signal and recommended focus.",
      weeklyHighlights: [
        { headline: "Short headline", whatChanged: "What the evidence shows", whyItMatters: "Commercial relevance", sourceUrls: ["exact supplied URL"] }
      ],
      audienceInsights: [
        { segment: "Specific audience", need: "Need or problem", messageAngle: "How EDGE GLASS should speak to them", evidenceNote: "Evidence or clearly labelled hypothesis" }
      ],
      contentConcepts: [
        {
          title: "Distinct idea title",
          platform: "Instagram / LinkedIn / YouTube",
          format: "Reel / carousel / video / post",
          targetAudience: "Specific audience",
          hook: "Opening line or first three seconds",
          concept: "What the content communicates",
          structure: ["Beat 1", "Beat 2", "Beat 3"],
          visualDirection: "Specific shots, settings and glass states to capture",
          captionAngle: "Caption narrative",
          callToAction: "Concrete CTA",
          whyNow: "Why this idea is timely and relevant",
          sourceUrls: ["exact supplied URL or empty array if this is an original creative recommendation"]
        }
      ],
      priorityActions: [
        { action: "Specific action", reason: "Why it matters", effort: "Low / Medium / High", impact: "Low / Medium / High" }
      ],
      researchLimitations: "What this week's data cannot establish."
    }, null, 2),
    "",
    "NON-NEGOTIABLE QUALITY RULES:",
    "1. Provide at least FIVE genuinely distinct content concepts, not variants of one idea.",
    "2. Every concept must include all fields, a useful hook, a practical three-or-more-beat structure, visual direction, caption angle, CTA and rationale.",
    "3. Use a mix of formats and platforms where the evidence supports it.",
    "4. Do not repeat or lightly reword any recent concept title.",
    "5. Include at least three weekly highlights only when evidence supports them; otherwise explain the limited evidence in researchLimitations.",
    "6. Provide 2-4 audience insights and 3 priority actions.",
    "7. Every source URL must be copied exactly from the supplied research. Do not fabricate URLs.",
    "8. Separate observed findings from strategic hypotheses.",
    "9. Keep executiveSummary concise and concrete.",
    "10. Do not pad the brief. If the evidence is weak, the quality gate will reject it."
  ].join("\n");

  const models = ["gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
  let lastError = "";

  for (const model of models) {
    const url = "https://generativelanguage.googleapis.com/v1beta/models/" +
      model + ":generateContent";
    const response = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      headers: { "x-goog-api-key": apiKey },
      payload: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.55,
          maxOutputTokens: 8192,
          responseMimeType: "application/json"
        }
      }),
      muteHttpExceptions: true
    });

    const status = response.getResponseCode();
    if (status === 200) {
      const data = JSON.parse(response.getContentText());
      const text = data.candidates && data.candidates[0] &&
        data.candidates[0].content &&
        data.candidates[0].content.parts
        ? data.candidates[0].content.parts.map(part => part.text || "").join("").trim()
        : "";
      if (!text) {
        lastError = "Empty response from " + model;
        continue;
      }
      return JSON.parse(text.replace(/^\`\`\`json\s*/i, "").replace(/\s*\`\`\`$/, ""));
    }

    lastError = "HTTP " + status + " from " + model + ": " +
      response.getContentText().slice(0, 500);
    if ([400, 401, 403, 404].includes(status)) throw new Error(lastError);
    Utilities.sleep(500);
  }

  throw new Error("All Gemini models failed: " + lastError);
}

function validateWeeklyBrief_(brief, records, previousTitles) {
  if (!brief || typeof brief.executiveSummary !== "string" ||
      brief.executiveSummary.trim().length < 80 ||
      brief.executiveSummary.trim().length > 600) {
    return { ok: false, reason: "Executive summary is missing or outside the required length." };
  }

  if (!Array.isArray(brief.contentConcepts) || brief.contentConcepts.length < 5) {
    return { ok: false, reason: "Fewer than five content concepts were generated." };
  }

  const previous = previousTitles.map(normalizeBriefTitle_);
  const current = brief.contentConcepts.map(item => normalizeBriefTitle_(item.title || ""));
  for (let i = 0; i < current.length; i++) {
    if (!current[i]) return { ok: false, reason: "A content concept has no title." };
    for (let j = i + 1; j < current.length; j++) {
      if (briefTitleSimilarity_(current[i], current[j]) >= 0.55) {
        return { ok: false, reason: "Two concepts are too similar to each other." };
      }
    }
    if (previous.some(title => briefTitleSimilarity_(current[i], title) >= 0.55)) {
      return { ok: false, reason: "A concept is too similar to a recent edition." };
    }
  }
  if (!Array.isArray(brief.weeklyHighlights) || brief.weeklyHighlights.length < 2) {
    return { ok: false, reason: "Fewer than two evidence-backed weekly highlights were generated." };
  }
  if (!Array.isArray(brief.audienceInsights) || brief.audienceInsights.length < 2) {
    return { ok: false, reason: "Fewer than two audience insights were generated." };
  }

  const suppliedUrls = new Set(records.map(record => record.sourceUrl).filter(Boolean));
  for (let i = 0; i < brief.weeklyHighlights.length; i++) {
    const item = brief.weeklyHighlights[i];
    if (!item.headline || !item.whatChanged || !item.whyItMatters ||
        !Array.isArray(item.sourceUrls) || item.sourceUrls.length === 0 ||
        item.sourceUrls.some(url => !suppliedUrls.has(url))) {
      return { ok: false, reason: "Weekly highlight " + (i + 1) + " is incomplete or lacks a verified source." };
    }
  }
  const requiredConceptFields = [
    "title", "platform", "format", "targetAudience", "hook", "concept",
    "visualDirection", "captionAngle", "callToAction", "whyNow"
  ];

  for (let i = 0; i < brief.contentConcepts.length; i++) {
    const idea = brief.contentConcepts[i];
    if (requiredConceptFields.some(field =>
      typeof idea[field] !== "string" || !idea[field].trim()
    )) {
      return { ok: false, reason: "Content concept " + (i + 1) + " is incomplete." };
    }
    if (!Array.isArray(idea.structure) || idea.structure.length < 3) {
      return { ok: false, reason: "Content concept " + (i + 1) + " lacks a usable structure." };
    }
    if (!Array.isArray(idea.sourceUrls) ||
        idea.sourceUrls.some(url => !suppliedUrls.has(url))) {
      return { ok: false, reason: "A content concept contains an unverified source URL." };
    }
  }

  if (!Array.isArray(brief.priorityActions) || brief.priorityActions.length < 3) {
    return { ok: false, reason: "Fewer than three priority actions were supplied." };
  }

  const allUrls = [];
  (brief.weeklyHighlights || []).forEach(item => {
    (item.sourceUrls || []).forEach(url => allUrls.push(url));
  });
  brief.contentConcepts.forEach(item => item.sourceUrls.forEach(url => allUrls.push(url)));
  if (allUrls.some(url => !suppliedUrls.has(url))) {
    return { ok: false, reason: "A citation does not match a supplied research URL." };
  }

  return { ok: true };
}

function normalizeBriefTitle_(value) {
  return String(value || "").toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function briefTitleSimilarity_(left, right) {
  const a = new Set(normalizeBriefTitle_(left).split(" ").filter(token => token.length > 2));
  const b = new Set(normalizeBriefTitle_(right).split(" ").filter(token => token.length > 2));
  if (!a.size || !b.size) return 0;
  let intersection = 0;
  a.forEach(token => { if (b.has(token)) intersection++; });
  return intersection / (a.size + b.size - intersection);
}
function saveWeeklyBrief_(sheet, brief, recordCount, start, end) {
  const row = sheet.getLastRow() + 1;
  sheet.getRange(row, 1, 1, 8).setValues([[
    new Date(), start, end, recordCount, "QUALITY PASSED — EMAIL PENDING",
    "", brief.executiveSummary, JSON.stringify(brief)
  ]]);
  sheet.getRange(row, 1, 1, 8).setWrap(true).setVerticalAlignment("top");
  sheet.setColumnWidth(7, 420);
  sheet.setColumnWidth(8, 600);
  sheet.setRowHeight(row, 120);
  return { row: row };
}

function sendWeeklyBriefEmail_(ss, brief, start, end) {
  const tz = Session.getScriptTimeZone();
  const period = Utilities.formatDate(start, tz, "dd MMM") + " – " +
    Utilities.formatDate(end, tz, "dd MMM yyyy");
  const html = buildWeeklyBriefHtml_(ss, brief, period);
  MailApp.sendEmail({
    to: WEEKLY_BRIEF_RECIPIENTS.join(","),
    subject: "EDGE GLASS | The Intelligence Brief | " + period,
    htmlBody: html,
    body: "EDGE GLASS — The Intelligence Brief\n\n" +
      brief.executiveSummary + "\n\n" +
      "Open the Google Sheets workbook for the full edition: " + ss.getUrl(),
    name: "EDGE GLASS Intelligence"
  });
}

function buildWeeklyBriefHtml_(ss, brief, period) {
  const esc = value => String(value || "").replace(/[&<>"]/g, char =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]
  );
  const highlights = (brief.weeklyHighlights || []).map(item =>
    '<tr><td style="padding:12px;border-bottom:1px solid #e5e7eb">' +
    '<b>' + esc(item.headline) + '</b><p>' + esc(item.whatChanged) +
    '</p><p><b>Why it matters:</b> ' + esc(item.whyItMatters) +
    '</p>' + (item.sourceUrls || []).map(url =>
      '<a href="' + esc(url) + '">Source</a>'
    ).join(" · ") + '</td></tr>'
  ).join("");

  const concepts = brief.contentConcepts.map((item, index) =>
    '<tr><td style="padding:16px;border-bottom:1px solid #e5e7eb">' +
    '<div style="font-size:11px;color:#64748b">CONCEPT ' + (index + 1) +
    ' · ' + esc(item.platform) + ' · ' + esc(item.format) + '</div>' +
    '<h3 style="margin:6px 0">' + esc(item.title) + '</h3>' +
    '<p><b>Audience:</b> ' + esc(item.targetAudience) + '</p>' +
    '<p><b>Hook:</b> ' + esc(item.hook) + '</p>' +
    '<p>' + esc(item.concept) + '</p>' +
    '<p><b>Structure:</b> ' + esc(item.structure.join(" → ")) + '</p>' +
    '<p><b>Visual direction:</b> ' + esc(item.visualDirection) + '</p>' +
    '<p><b>Caption angle:</b> ' + esc(item.captionAngle) + '</p>' +
    '<p><b>CTA:</b> ' + esc(item.callToAction) + '</p>' +
    '<p><b>Why now:</b> ' + esc(item.whyNow) + '</p>' +
    (item.sourceUrls || []).map(url => '<a href="' + esc(url) + '">Research source</a>').join(" · ") +
    '</td></tr>'
  ).join("");

  const audiences = (brief.audienceInsights || []).map(item =>
    '<li><b>' + esc(item.segment) + ':</b> ' + esc(item.need) +
    ' <br><b>Message:</b> ' + esc(item.messageAngle) +
    ' <br><span style="color:#64748b">' + esc(item.evidenceNote) + '</span></li>'
  ).join("");

  const actions = (brief.priorityActions || []).map(item =>
    '<li><b>' + esc(item.action) + '</b> — ' + esc(item.reason) +
    ' <span style="color:#64748b">(' + esc(item.impact) + ' impact / ' +
    esc(item.effort) + ' effort)</span></li>'
  ).join("");

  return '<div style="max-width:760px;margin:auto;font-family:Arial,sans-serif;color:#172033;line-height:1.55">' +
    '<div style="background:#111827;color:#fff;padding:28px;border-radius:12px">' +
    '<div style="font-size:12px;letter-spacing:2px">EDGE GLASS</div>' +
    '<h1 style="margin:10px 0 4px;font-size:28px">The Intelligence Brief</h1>' +
    '<div style="color:#cbd5e1">' + esc(period) + '</div></div>' +
    '<div style="padding:22px 4px"><div style="font-size:11px;color:#64748b;letter-spacing:1px">THE 5-SECOND OVERVIEW</div>' +
    '<p style="font-size:18px;font-weight:bold">' + esc(brief.executiveSummary) + '</p></div>' +
    '<h2>What changed this week</h2><table style="width:100%;border-collapse:collapse">' + highlights + '</table>' +
    '<h2>Who we should reach</h2><ul>' + audiences + '</ul>' +
    '<h2>Five content concepts to create</h2><table style="width:100%;border-collapse:collapse">' + concepts + '</table>' +
    '<h2>What to do next</h2><ol>' + actions + '</ol>' +
    '<h2>Research limitations</h2><p>' + esc(brief.researchLimitations) + '</p>' +
    '<p style="margin-top:28px;padding:16px;background:#f3f4f6;border-radius:8px">' +
    '<a href="' + esc(ss.getUrl()) + '">Open the EDGE GLASS research workbook</a></p>' +
    '<div style="font-size:11px;color:#64748b">EDGE GLASS · Marketing Intelligence</div></div>';
}

function recordWeeklyBriefSkip_(ss, reason) {
  const sheet = getWeeklyBriefSheet_(ss);
  sheet.appendRow([new Date(), "", "", 0, "NOT SENT — " + reason, "", "", ""]);
  Logger.log("Weekly brief not sent: " + reason);
  return { sent: false, reason: reason };
}

// Run this manually once only after the weekly schedule and recipient policy
// have been reviewed. The trigger is weekly on Monday at 09:00 project time.
function installWeeklyBriefTrigger() {
  ScriptApp.getProjectTriggers().forEach(trigger => {
    if (trigger.getHandlerFunction() === "runEdgeGlassWeeklyBrief") {
      ScriptApp.deleteTrigger(trigger);
    }
  });
  ScriptApp.newTrigger("runEdgeGlassWeeklyBrief")
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.MONDAY)
    .atHour(9)
    .create();
  Logger.log("Weekly brief trigger installed for Monday 09:00 project time.");
}
