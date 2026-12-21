// ==================================================
// EDGE GLASS | SOCIAL MEDIA INTELLIGENCE AGENT
// ==================================================

// --------------------------------------------------
// 1. CONFIGURATION
// --------------------------------------------------

const SPREADSHEET_URL = 'https://docs.google.com/spreadsheets/d/1LDSA69jWDdOQr3y27fkVFMnKkPD2Z4-1-MyHTgWwwB8/edit?usp=sharing';


// --------------------------------------------------
// 2. DATABASE SETUP
// --------------------------------------------------
function setupEdgeGlassDatabase() {
  const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);

 const requiredSheets = [
  'Trend Research',
  'Content Ideas',
  'Competitor Research',
  'Audience Insights',
  'Daily Reports',
  'Daily 10-Second Briefs',
  'Intelligence History'
];

  requiredSheets.forEach(name => {
    if (!ss.getSheetByName(name)) {
      ss.insertSheet(name);
    }
  });

  Logger.log('Connected successfully!');
  Logger.log('Spreadsheet: ' + ss.getName());
  Logger.log('Available sheets: ' + requiredSheets.join(', '));
}

// --------------------------------------------------
// 3. YOUTUBE RESEARCH COLLECTION
// --------------------------------------------------

function runMultiTopicYouTubeResearch() {
  const apiKey = PropertiesService
    .getScriptProperties()
    .getProperty("YOUTUBE_API_KEY");

  if (!apiKey) throw new Error("YouTube API key missing.");

  const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);
  const sheet = ss.getSheetByName("Trend Research");

  if (!sheet) throw new Error("Trend Research tab not found.");

  const topics = [
    "smart glass PDLC technology",
    "modern architecture interior design trends",
    "smart glass hospital patient privacy",
    "smart glass hotel hospitality applications",
    "smart glass corporate office conference rooms",
    "smart glass construction real estate",
    "smart glass frequently asked questions",
    "smart glass vs privacy film blinds"
  ];

  // Collect previously stored video URLs to avoid duplicates.
  const existingUrls = new Set();

  if (sheet.getLastRow() > 1) {
    const urls = sheet.getRange(
      2, 4, sheet.getLastRow() - 1, 1
    ).getValues();

    urls.forEach(row => existingUrls.add(row[0]));
  }

  const videos = new Map();

  // Prioritise recently published material so the daily brief
  // is based on fresh sources rather than newly discovered old videos.
  const publishedAfter = new Date(
    Date.now() - 30 * 24 * 60 * 60 * 1000
  ).toISOString();

  // Search all eight research topics for recent videos.
  topics.forEach(topic => {
    const url =
      "https://www.googleapis.com/youtube/v3/search" +
      "?part=snippet" +
      "&type=video" +
      "&maxResults=5" +
      "&order=date" +
      "&publishedAfter=" + encodeURIComponent(publishedAfter) +
      "&q=" + encodeURIComponent(topic) +
      "&key=" + encodeURIComponent(apiKey);

    const response = UrlFetchApp.fetch(url);
    const data = JSON.parse(response.getContentText());

    if (data.error) {
      throw new Error(data.error.message);
    }

    (data.items || []).forEach(item => {
      const id = item.id.videoId;

      if (id && !videos.has(id)) {
        videos.set(id, {
          id: id,
          title: item.snippet.title,
          channel: item.snippet.channelTitle,
          published: item.snippet.publishedAt,
          topic: topic
        });
      }
    });
  });

  const videoList = Array.from(videos.values());

  if (videoList.length === 0) {
    Logger.log("No videos found.");
    return;
  }

  // Retrieve engagement statistics.
  const ids = videoList.map(video => video.id);

  const statsUrl =
    "https://www.googleapis.com/youtube/v3/videos" +
    "?part=statistics" +
    "&id=" + ids.join(",") +
    "&key=" + encodeURIComponent(apiKey);

  const statsResponse = UrlFetchApp.fetch(statsUrl);
  const statsData = JSON.parse(statsResponse.getContentText());

  const statsMap = {};

  (statsData.items || []).forEach(video => {
    statsMap[video.id] = video.statistics;
  });

  // Prepare new spreadsheet rows.
  const rows = [];

  videoList.forEach(video => {
    const videoUrl =
      "https://www.youtube.com/watch?v=" + video.id;

    if (existingUrls.has(videoUrl)) return;

    const stats = statsMap[video.id] || {};

    const views = Number(stats.viewCount || 0);
    const likes = stats.likeCount !== undefined
      ? Number(stats.likeCount)
      : "Not available";

    rows.push([
      new Date(),
      "YouTube",
      video.title + " | " + video.channel,
      videoUrl,
      "Views: " + views + " | Likes: " + likes,
      video.topic + " | Published: " + video.published,
      "Research opportunity: " + video.topic
    ]);
  });

  if (rows.length > 0) {
    sheet.getRange(
      sheet.getLastRow() + 1,
      1,
      rows.length,
      7
    ).setValues(rows);
  }

  Logger.log("Multi-topic research completed.");
  Logger.log("Unique videos discovered: " + videoList.length);
  Logger.log("New videos saved: " + rows.length);
  Logger.log("Duplicates skipped: " + (videoList.length - rows.length));
}
// ==========================================
// 4. AI VIDEO ANALYSIS & HISTORICAL TRACKING
// ==========================================
function analyzeNextFiveVideos() {

  const apiKey = PropertiesService
    .getScriptProperties()
    .getProperty("GEMINI_API_KEY");

  if (!apiKey) throw new Error("Gemini API key missing.");

  const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);
  const sheet = ss.getSheetByName("Trend Research");
  const historySheet = ss.getSheetByName("Intelligence History");

  if (!sheet || sheet.getLastRow() < 2) {
    throw new Error("No research records found.");
  }

  if (!historySheet) {
    throw new Error("Intelligence History sheet not found.");
  }

  // Validate history headers.
  const expectedHeaders = [
    "Analysis Date",
    "Discovery Date",
    "Source URL",
    "Topic",
    "Relevance Score",
    "Target Audience",
    "Content Opportunity",
    "Recommended Platform",
    "Content Format",
    "Priority",
    "AI Reasoning",
    "Change Status"
  ];

  const actualHeaders = historySheet
    .getRange(1, 1, 1, 12)
    .getDisplayValues()[0];

  if (actualHeaders.some((header, index) =>
    header.trim() !== expectedHeaders[index]
  )) {
    throw new Error("Intelligence History headers do not match.");
  }

  // Set existing analysis headers.
  const headers = [
    "AI Relevance Score",
    "Target Audience",
    "Content Opportunity",
    "Recommended Platform",
    "Content Format",
    "Priority",
    "AI Reasoning",
    "Analysis Status"
  ];

  sheet.getRange(1, 8, 1, 8).setValues([headers]);

  const lastRow = sheet.getLastRow();

  const data = sheet.getRange(
    2, 1, lastRow - 1, 15
  ).getValues();

  // Select five unanalyzed records.
  const batch = [];

  data.forEach((row, index) => {

    if (
      String(row[14]).trim().toLowerCase() !== "done" &&
      batch.length < 5
    ) {
      batch.push({
        id: batch.length + 1,
        rowNumber: index + 2,
        title: row[2],
        source: row[3],
        popularity: row[4],
        researchTopic: row[5]
      });
    }

  });

  if (batch.length === 0) {
    Logger.log("All videos have been analysed.");
    return;
  }

  Logger.log("Videos selected: " + batch.length);

  // Load historical records for comparison.
  const historyLastRow = historySheet.getLastRow();

  const historyData = historyLastRow >= 2
    ? historySheet.getRange(
        2, 2, historyLastRow - 1, 10
      ).getDisplayValues()
    : [];

  // Use the latest 40 historical records to keep
  // the Gemini prompt manageable.
  const historicalRecords = historyData
    .slice(-40)
    .map(row => ({
      discoveryDate: row[0],
      topic: row[2],
      relevanceScore: row[3],
      targetAudience: row[4],
      contentOpportunity: row[5],
      recommendedPlatform: row[6],
      contentFormat: row[7],
      priority: row[8],
      reasoning: row[9]
    }));

  Logger.log(
    "Historical records supplied: " +
    historicalRecords.length
  );

  // Build intelligence comparison prompt.
  const prompt = `
You are the senior social media intelligence analyst
for EDGE GLASS, a smart glass and PDLC solutions company.

Analyse the following newly collected YouTube metadata.

IMPORTANT:
- You are analysing metadata, NOT watching videos.
- Do not invent video contents or technical specifications.
- Do not treat views as proof of quality or a current trend.
- Evaluate relevance to EDGE GLASS.
- Recommend original content opportunities.
- Use cautious language where evidence is limited.

NEW VIDEOS:
${JSON.stringify(batch)}

HISTORICAL INTELLIGENCE:
${JSON.stringify(historicalRecords)}

TASK:

Analyse every new video and compare its findings with
the supplied historical intelligence.

Determine whether its opportunity represents a genuinely
new finding or relates to something already recorded.

Return ONLY a valid JSON array with one object per video.

Each object must contain:

id
relevanceScore (integer from 1 to 10)
targetAudience
contentOpportunity
recommendedPlatform (Instagram, LinkedIn or YouTube)
contentFormat (Reel, Carousel, Post or Video)
priority (High, Medium or Low)
reasoning
changeStatus (NEW, CHANGED, CONTINUING or NO CHANGE)

CHANGE DETECTION RULES:

1. NEW:
A genuinely distinct opportunity not represented
in historical intelligence.

2. CHANGED:
An existing opportunity with a meaningful new development,
such as a different audience need or a materially different
content opportunity.

3. CONTINUING:
An existing relevant topic with a meaningful additional
observation that supports continued attention.

4. NO CHANGE:
Repeated information without a meaningful development.

ADDITIONAL RULES:

- A different source URL does not automatically mean NEW.
- Similar wording does not automatically mean CHANGED.
- Do not invent market trends or developments.
- Compare topic, audience, opportunity and reasoning.
- Use NO CHANGE when evidence is insufficient.
- Do not confuse a new video with a new market opportunity.
- Every supplied video must receive one classification.
- Preserve the original video ID.
`;

  // Gemini model.
  const model = "gemini-3.5-flash-lite";

  const url =
    "https://generativelanguage.googleapis.com/v1beta/models/" +
    model + ":generateContent";

  const payload = {
    contents: [{
      parts: [{ text: prompt }]
    }],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 4000,
      responseMimeType: "application/json"
    }
  };

  let response;
  let result;

  // Retry temporary API failures.
  for (let attempt = 1; attempt <= 3; attempt++) {

    response = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      headers: {
        "x-goog-api-key": apiKey
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });

    const status = response.getResponseCode();

    if (status === 200) {
      result = JSON.parse(response.getContentText());
      break;
    }

    if (
      attempt === 3 ||
      ![429, 500, 502, 503, 504].includes(status)
    ) {
      throw new Error(
        "Gemini API error " + status + ": " +
        response.getContentText()
      );
    }

    Utilities.sleep(attempt * 2000);
  }

  if (
    !result ||
    !result.candidates ||
    !result.candidates.length ||
    !result.candidates[0].content ||
    !result.candidates[0].content.parts
  ) {
    throw new Error("Gemini returned no analysis.");
  }

  const answer = result.candidates[0]
    .content.parts
    .map(part => part.text || "")
    .join("")
    .trim();

  const cleanAnswer = answer
    .replace(/^```json\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  const analyses = JSON.parse(cleanAnswer);

  if (!Array.isArray(analyses)) {
    throw new Error("Invalid AI analysis format.");
  }

  const resultsById = {};

  analyses.forEach(item => {
    if (resultsById[item.id]) {
      throw new Error("Duplicate video ID returned by Gemini.");
    }

    resultsById[item.id] = item;
  });

  // Validate every result before writing anything.
  const changeStatuses = {};

  const output = batch.map(video => {

    const item = resultsById[video.id];

    if (!item) {
      throw new Error(
        "Missing analysis for video " + video.id
      );
    }

    const score = Number(item.relevanceScore);

    if (
      !Number.isFinite(score) ||
      score < 1 ||
      score > 10
    ) {
      throw new Error(
        "Invalid relevance score for video " + video.id
      );
    }

    if (
      !["High", "Medium", "Low"].includes(item.priority)
    ) {
      throw new Error(
        "Invalid priority for video " + video.id
      );
    }

    const validStatuses = [
      "NEW",
      "CHANGED",
      "CONTINUING",
      "NO CHANGE"
    ];

    const changeStatus = String(
      item.changeStatus || ""
    ).trim().toUpperCase();

    if (!validStatuses.includes(changeStatus)) {
      throw new Error(
        "Invalid change status for video " + video.id
      );
    }

    const requiredTextFields = [
      "targetAudience",
      "contentOpportunity",
      "recommendedPlatform",
      "contentFormat",
      "reasoning"
    ];

    requiredTextFields.forEach(field => {
      if (
        typeof item[field] !== "string" ||
        !item[field].trim()
      ) {
        throw new Error(
          "Missing " + field + " for video " + video.id
        );
      }
    });

    if (
      !["Instagram", "LinkedIn", "YouTube"]
        .includes(item.recommendedPlatform)
    ) {
      throw new Error(
        "Invalid recommended platform for video " + video.id
      );
    }

    if (
      !["Reel", "Carousel", "Post", "Video"]
        .includes(item.contentFormat)
    ) {
      throw new Error(
        "Invalid content format for video " + video.id
      );
    }

    changeStatuses[video.id] = changeStatus;

    return [
      score,
      item.targetAudience,
      item.contentOpportunity,
      item.recommendedPlatform,
      item.contentFormat,
      item.priority,
      item.reasoning,
      "Done"
    ];

  });

  // Check existing history URLs to prevent duplicates.
  const currentHistoryLastRow = historySheet.getLastRow();

  const existingUrls = new Set(
    currentHistoryLastRow >= 2
      ? historySheet.getRange(
          2, 3, currentHistoryLastRow - 1, 1
        ).getDisplayValues().flat()
      : []
  );

  const analysisDate = new Date();
  const historyRows = [];

  // Prepare historical records.
  batch.forEach((video, index) => {

    const original = sheet.getRange(
      video.rowNumber, 1, 1, 15
    ).getValues()[0];

    const sourceUrl = String(original[3] || "").trim();

    if (!sourceUrl || existingUrls.has(sourceUrl)) {
      return;
    }

    const item = output[index];

    historyRows.push([
      analysisDate,
      original[0],
      sourceUrl,
      original[2],
      item[0],
      item[1],
      item[2],
      item[3],
      item[4],
      item[5],
      item[6],
      changeStatuses[video.id]
    ]);

    existingUrls.add(sourceUrl);

  });

  // Save history first.
  if (historyRows.length > 0) {

    const historyStartRow = historySheet.getLastRow() + 1;

    historySheet.getRange(
      historyStartRow,
      1,
      historyRows.length,
      12
    ).setValues(historyRows);

    historySheet.getRange(
      historyStartRow,
      1,
      historyRows.length,
      2
    ).setNumberFormat("dd/MM/yyyy HH:mm");

  }

  // Save analysis results to Trend Research.
  batch.forEach((video, index) => {

    sheet.getRange(
      video.rowNumber,
      8,
      1,
      8
    ).setValues([output[index]]);

  });

  Logger.log("AI analysis completed successfully.");
  Logger.log("Videos analysed: " + batch.length);
  Logger.log("Historical records added: " + historyRows.length);
  Logger.log("Model: " + model);

  // Log classification totals.
  const counts = {
    NEW: 0,
    CHANGED: 0,
    CONTINUING: 0,
    "NO CHANGE": 0
  };

  Object.values(changeStatuses).forEach(status => {
    counts[status]++;
  });

  Logger.log("Change classification: " + JSON.stringify(counts));
}

// --------------------------------------------------
// 5. DAILY INTELLIGENCE REPORT
// --------------------------------------------------

function generateDailyIntelligenceReport() {

  const apiKey = PropertiesService
    .getScriptProperties()
    .getProperty("GEMINI_API_KEY");

  if (!apiKey) throw new Error("Gemini API key missing.");

  const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);
  const research = ss.getSheetByName("Trend Research");
  const sheet = ss.getSheetByName("Daily Reports");

  if (!research || !sheet) {
    throw new Error("Required sheets not found.");
  }

  // Read analysed research.
  const lastRow = research.getLastRow();

  const data = research.getRange(
    2, 1, lastRow - 1, 15
  ).getValues();

  const records = data
    .filter(row =>
      String(row[14]).toLowerCase() === "done"
    )
    .map(row => ({
      title: row[2],
      source: row[3],
      popularity: row[4],
      topic: row[5],
      score: row[7],
      audience: row[8],
      opportunity: row[9],
      platform: row[10],
      format: row[11],
      priority: row[12],
      reasoning: row[13]
    }));

  if (records.length === 0) {
    throw new Error("No analysed videos found.");
  }

  Logger.log("Records ready: " + records.length);

  const prompt = `
You are the senior marketing intelligence analyst
for EDGE GLASS, a smart glass and PDLC solutions company.

Analyse the following research records.

RESEARCH:
${JSON.stringify(records)}

Create a professional marketing intelligence report.

Return ONLY valid JSON with these exact fields:

{
  "executiveSummary": "A concise executive summary.",
  "topOpportunities": "Five ranked content opportunities with explanations and target audiences.",
  "audienceInsights": "The most relevant customer segments and their interests.",
  "instagramStrategy": "Specific Instagram recommendations.",
  "linkedinStrategy": "Specific LinkedIn recommendations.",
  "youtubeStrategy": "Specific YouTube recommendations.",
  "priorityActionPlan": "Five practical actions ranked by priority."
}

RULES:

1. Use only the supplied research as evidence.
2. Make recommendations specific to EDGE GLASS.
3. Do not invent market statistics or competitor performance.
4. Do not invent technical product specifications.
5. Distinguish research observations from recommendations.
6. Avoid generic marketing advice.
7. Make recommendations commercially practical.
8. Each field must contain readable text.
9. Do not omit any field.
`;


const models = [
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite"
];
const payload = {
  contents: [{
    parts: [{ text: prompt }]
  }],
  generationConfig: {
    temperature: 0.2,
    maxOutputTokens: 4000,
    responseMimeType: "application/json"
  }
};

let result = null;
let model = null;
let lastError = "";

for (const candidate of models) {
  Logger.log("Trying model: " + candidate);

  const url =
    "https://generativelanguage.googleapis.com/v1beta/models/" +
    candidate + ":generateContent";

  try {
    const response = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      headers: {
        "x-goog-api-key": apiKey
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });

    const status = response.getResponseCode();

    if (status === 200) {
      const data = JSON.parse(response.getContentText());

      if (
        data.candidates &&
        data.candidates.length &&
        data.candidates[0].content &&
        data.candidates[0].content.parts
      ) {
        result = data;
        model = candidate;

        Logger.log("SUCCESS: " + candidate);
        break;
      }

      lastError = "Empty response from " + candidate;

    } else {
      lastError = "HTTP " + status + " from " +
        candidate + ": " + response.getContentText();

      Logger.log("FAILED: " + lastError);

      // Don't retry permanent authentication or request errors.
      if ([400, 401, 403, 404].includes(status)) {
        throw new Error(lastError);
      }
    }

  } catch (error) {
    if ([400, 401, 403, 404].some(code =>
      String(error.message).includes("HTTP " + code)
    )) {
      throw error;
    }

    lastError = error.message;
    Logger.log("ERROR: " + candidate + " | " + lastError);
  }

  Utilities.sleep(300);
}

if (!result) {
  throw new Error(
    "All Gemini models failed. Last error: " + lastError
  );
}

Logger.log("Report generated using: " + model);


  if (!result || !result.candidates ||
      !result.candidates.length) {
    throw new Error("Gemini returned no report.");
  }

  const answer = result.candidates[0]
    .content.parts
    .map(part => part.text || "")
    .join("")
    .trim();

  const report = JSON.parse(
    answer.replace(/^```json\s*/i, "")
      .replace(/\s*```$/, "")
  );

  const requiredFields = [
    "executiveSummary",
    "topOpportunities",
    "audienceInsights",
    "instagramStrategy",
    "linkedinStrategy",
    "youtubeStrategy",
    "priorityActionPlan"
  ];

  requiredFields.forEach(field => {
    if (
      typeof report[field] !== "string" ||
      !report[field].trim()
    ) {
      throw new Error("Missing or invalid field: " + field);
    }
  });



  // Save all eight columns in the correct order.
  const output = [
    new Date(),
    records.length,
    report.executiveSummary,
    report.topOpportunities,
    report.audienceInsights,
    [
      "INSTAGRAM\n" + report.instagramStrategy,
      "LINKEDIN\n" + report.linkedinStrategy,
      "YOUTUBE\n" + report.youtubeStrategy
    ].join("\n\n"),
    report.priorityActionPlan,
  ];

  const newRow = sheet.getLastRow() + 1;

  sheet.getRange(newRow, 1, 1, 7)
    .setValues([output]);

  // Professional spreadsheet formatting.
  const widths = [
  130, 120, 350, 430,
  350, 430, 380
];

  widths.forEach((width, index) => {
    sheet.setColumnWidth(index + 1, width);
  });

  sheet.getRange(newRow, 1, 1, 7)
    .setWrap(true)
    .setVerticalAlignment("top");

  sheet.setRowHeight(newRow, 400);
  sheet.setFrozenRows(1);

  Logger.log("Daily Intelligence Report generated!");
  Logger.log("Records analysed: " + records.length);
  Logger.log("All seven sections saved separately.");
}

// --------------------------------------------------
// 6. MAIN AUTOMATION CONTROLLER
// --------------------------------------------------

function runEdgeGlassDailyIntelligence() {

  const lock = LockService.getScriptLock();

  if (!lock.tryLock(1000)) {
    Logger.log("Another intelligence run is already active.");
    return;
  }

  const startTime = Date.now();
  const maxRuntime = 4 * 60 * 1000;

  try {

    Logger.log("EDGE GLASS DAILY INTELLIGENCE STARTED");

    // STEP 1: Collect new YouTube research.
    Logger.log("Step 1: Collecting new research...");

    runMultiTopicYouTubeResearch();

    Logger.log("Research collection completed.");

    // STEP 2: Analyse all pending records in batches of five.
    Logger.log("Step 2: Analysing pending videos...");

    const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);
    const research = ss.getSheetByName("Trend Research");

    function getPendingCount() {
      const lastRow = research.getLastRow();

      if (lastRow < 2) return 0;

      const statuses = research.getRange(
        2, 15, lastRow - 1, 1
      ).getValues();

      return statuses.filter(
        row => String(row[0]).toLowerCase() !== "done"
      ).length;
    }

    let pending = getPendingCount();

    Logger.log("Pending videos: " + pending);

    while (pending > 0) {

      if (Date.now() - startTime > maxRuntime) {
        throw new Error(
          "Runtime safety limit reached. " +
          pending + " videos remain pending."
        );
      }

      const previousPending = pending;

      analyzeNextFiveVideos();

      pending = getPendingCount();

      if (pending >= previousPending) {
        throw new Error(
          "Analysis did not reduce pending records. " +
          "Stopping to prevent an infinite loop."
        );
      }

      Logger.log(
        "Remaining pending videos: " + pending
      );
    }

    Logger.log("All pending videos analysed.");

    // STEP 3: Create and send the concise daily intelligence brief.
    Logger.log("Step 3: Preparing the 10-second daily brief...");
    generateAndSendDailyTenSecondBrief();

    Logger.log("EDGE GLASS DAILY INTELLIGENCE COMPLETED.");

  } catch (error) {

    Logger.log(
      "DAILY INTELLIGENCE ERROR: " + error.message
    );

    throw error;

  } finally {

    lock.releaseLock();

  }
}

// --------------------------------------------------
// 7. DAILY 10-SECOND INTELLIGENCE BRIEF
// --------------------------------------------------
// The daily email is deliberately limited to one signal and one action.
// Only NEW or CHANGED findings analysed today can drive the brief.
// If there is no verified development, the brief says so rather than
// manufacturing a trend or recycling yesterday's content.

function generateAndSendDailyTenSecondBrief() {
  const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);
  const history = ss.getSheetByName("Intelligence History");
  if (!history) throw new Error("Intelligence History sheet not found.");

  // Keep the previous brief log intact; the new format has its own sheet.
  let briefSheet = ss.getSheetByName("Daily Content Briefs");
  if (!briefSheet) briefSheet = ss.insertSheet("Daily Content Briefs");

  const headers = [
    "Brief Date",
    "Today's Content Idea",
    "Today's Focusing Industry",
    "Idea Summary",
    "How It Can Work",
    "Evidence URLs",
    "Delivery Status",
    "Sent At"
  ];

  if (briefSheet.getLastRow() === 0) {
    briefSheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    briefSheet.setFrozenRows(1);
  } else {
    const actual = briefSheet.getRange(1, 1, 1, headers.length).getDisplayValues()[0];
    if (actual.some((value, index) => value !== headers[index])) {
      throw new Error("Daily Content Briefs headers do not match.");
    }
  }

  const now = new Date();
  const tz = Session.getScriptTimeZone();
  const todayKey = Utilities.formatDate(now, tz, "yyyy-MM-dd");
  const lastBriefRow = briefSheet.getLastRow();

  if (lastBriefRow >= 2) {
    const dates = briefSheet.getRange(2, 1, lastBriefRow - 1, 1).getValues();
    const alreadyCreated = dates.some(row => {
      const date = row[0] instanceof Date ? row[0] : new Date(row[0]);
      return !isNaN(date.getTime()) &&
        Utilities.formatDate(date, tz, "yyyy-MM-dd") === todayKey;
    });
    if (alreadyCreated) {
      Logger.log("A daily content brief already exists for " + todayKey + ". Skipping duplicate.");
      return { sent: false, reason: "ALREADY_CREATED" };
    }
  }

  const historyLastRow = history.getLastRow();
  const historyRows = historyLastRow >= 2
    ? history.getRange(2, 1, historyLastRow - 1, 12).getValues()
    : [];

  // Prefer today's analysed findings. If today's research is quiet, use
  // the latest relevant history as inspiration, while avoiding old ideas.
  const todayFindings = historyRows
    .filter(row => {
      const analysedAt = row[0] instanceof Date ? row[0] : new Date(row[0]);
      return !isNaN(analysedAt.getTime()) &&
        Utilities.formatDate(analysedAt, tz, "yyyy-MM-dd") === todayKey;
    });

  const sourceRows = (todayFindings.length ? todayFindings : historyRows.slice(-25))
    .filter(row => String(row[2] || "").trim() && String(row[6] || "").trim())
    .slice(-25);

  if (sourceRows.length === 0) {
    throw new Error("No analysed research is available to create a grounded content idea.");
  }

  const research = sourceRows.map(row => ({
    sourceUrl: String(row[2] || ""),
    researchTopic: String(row[3] || ""),
    audience: String(row[5] || ""),
    contentOpportunity: String(row[6] || ""),
    platform: String(row[7] || ""),
    format: String(row[8] || ""),
    priority: String(row[9] || ""),
    analysis: String(row[10] || ""),
    changeStatus: String(row[11] || "")
  }));

  const previousIdeas = briefSheet.getLastRow() >= 2
    ? briefSheet.getRange(2, 2, briefSheet.getLastRow() - 1, 4)
        .getDisplayValues()
        .slice(-30)
        .map(row => row.join(" | "))
    : [];

  const apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
  if (!apiKey) throw new Error("Gemini API key missing.");

  const prompt = [
    "You are EDGE GLASS's daily content strategist. EDGE GLASS provides smart glass and PDLC solutions.",
    "Create ONE fresh, practical social media content idea for today, grounded in the supplied research.",
    "Choose ONE specific industry to focus on (for example healthcare, hospitality, corporate offices, retail, residential, education, or commercial real estate). Do not use a broad label such as 'everyone'.",
    "The content idea must be a clear, catchy concept/title, not a generic topic.",
    "Idea summary must be exactly 2 or 3 concise sentences explaining the concept and audience problem or use case.",
    "How it can work must be 1 or 2 concise sentences describing a practical way EDGE GLASS could film, demonstrate, or publish it.",
    "Do not invent customer stories, market statistics, product specifications, or claims that are not supported.",
    "Do not claim the YouTube videos were watched; the research is based on video metadata and prior analysis.",
    "Avoid repeating or closely paraphrasing the previous content ideas.",
    "If today's research is limited, make a useful evergreen concept from the supplied research without pretending it is a new market trend.",
    "Return ONLY valid JSON with exactly these string fields: contentIdea, focusingIndustry, ideaSummary, howItCanWork.",
    "Keep the full response short enough to read in 10 seconds.",
    "RESEARCH: " + JSON.stringify(research),
    "PREVIOUS IDEAS TO AVOID: " + JSON.stringify(previousIdeas)
  ].join("\n");

  const models = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
  let generated = null;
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
          temperature: 0.7,
          maxOutputTokens: 500,
          responseMimeType: "application/json"
        }
      }),
      muteHttpExceptions: true
    });

    if (response.getResponseCode() === 200) {
      const data = JSON.parse(response.getContentText());
      const parts = data.candidates && data.candidates[0] &&
        data.candidates[0].content && data.candidates[0].content.parts;
      if (parts) {
        const raw = parts.map(part => part.text || "").join("").trim()
          .replace(/^```json\s*/i, "").replace(/\s*```$/, "");
        generated = JSON.parse(raw);
        break;
      }
    } else {
      lastError = "HTTP " + response.getResponseCode() + ": " + response.getContentText();
      if ([400, 401, 403, 404].includes(response.getResponseCode())) {
        throw new Error("Gemini content brief error: " + lastError);
      }
    }
  }

  if (!generated) throw new Error("Could not generate daily content brief. " + lastError);

  const contentIdea = String(generated.contentIdea || "").trim();
  const focusingIndustry = String(generated.focusingIndustry || "").trim();
  const ideaSummary = String(generated.ideaSummary || "").trim();
  const howItCanWork = String(generated.howItCanWork || "").trim();

  if (!contentIdea || !focusingIndustry || !ideaSummary || !howItCanWork ||
      contentIdea.length > 140 || focusingIndustry.length > 100 ||
      ideaSummary.length > 420 || howItCanWork.length > 260) {
    throw new Error("Gemini returned missing or overlong content brief fields.");
  }

  const evidenceUrls = research.map(item => item.sourceUrl)
    .filter((url, index, all) => all.indexOf(url) === index)
    .slice(0, 5);

  const row = briefSheet.getLastRow() + 1;
  briefSheet.getRange(row, 1, 1, 8).setValues([[
    now, contentIdea, focusingIndustry, ideaSummary, howItCanWork,
    evidenceUrls.join("\n"), "PENDING", ""
  ]]);
  briefSheet.getRange(row, 1).setNumberFormat("dd/MM/yyyy");
  briefSheet.getRange(row, 1, 1, 8).setWrap(true).setVerticalAlignment("top");

  const recipients = [
    "rooshika@edgeglass.in",
    "vijay@edgeglass.in",
    "karthik@edgeglass.in"
  ].join(",");

  const body = [
    "EDGE GLASS | DAILY CONTENT IDEA",
    "",
    "TODAY'S CONTENT IDEA: " + contentIdea,
    "TODAY'S FOCUSING INDUSTRY: " + focusingIndustry,
    "",
    "IDEA SUMMARY: " + ideaSummary,
    "",
    "HOW IT CAN WORK: " + howItCanWork,
    "",
    "Research references:",
    evidenceUrls.length ? evidenceUrls.join("\n") : "No source URLs available."
  ].join("\n");

  briefSheet.getRange(row, 7).setValue("SENDING");
  try {
    MailApp.sendEmail({
      to: recipients,
      subject: "EDGE GLASS | Daily Content Idea",
      body: body,
      name: "EDGE GLASS Content Intelligence"
    });
    briefSheet.getRange(row, 7).setValue("SENT");
    briefSheet.getRange(row, 8).setValue(new Date());
  } catch (error) {
    briefSheet.getRange(row, 7).setValue("DELIVERY UNCERTAIN — CHECK EMAIL");
    throw error;
  }

  Logger.log("Daily content idea sent: " + contentIdea);
  Logger.log("Focusing industry: " + focusingIndustry);
  return {
    sent: true,
    contentIdea: contentIdea,
    focusingIndustry: focusingIndustry
  };
}
// --------------------------------------------------
// 7. EMAIL DELIVERY
// --------------------------------------------------

function sendEdgeGlassDailyReport() {

  const recipients = [
    "rooshika@edgeglass.in",
    "vijay@edgeglass.in",
    "karthik@edgeglass.in",
  ].join(",");

  const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);
  const sheet = ss.getSheetByName("Daily Reports");

  if (!sheet || sheet.getLastRow() < 2) {
    throw new Error("No daily report available to email.");
  }

  // Read the latest report.
  const lastRow = sheet.getLastRow();

  const report = sheet.getRange(
    lastRow, 1, 1, 7
  ).getDisplayValues()[0];

  const [
    reportDate,
    recordsAnalysed,
    executiveSummary,
    topOpportunities,
    audienceInsights,
    platformStrategy,
    priorityActionPlan
  ] = report;

  if (!executiveSummary || !priorityActionPlan) {
    throw new Error("Latest report is incomplete.");
  }

  const spreadsheetLink = ss.getUrl();

  const subject =
    "EDGE GLASS | Daily Marketing Intelligence Report";

  const body = `
EDGE GLASS
DAILY MARKETING INTELLIGENCE REPORT

Report Date: ${reportDate}
Research Records Analysed: ${recordsAnalysed}

================================

1. EXECUTIVE SUMMARY

${executiveSummary}

================================

2. TOP 5 CONTENT OPPORTUNITIES

${topOpportunities}

================================

3. AUDIENCE INSIGHTS

${audienceInsights}

================================

4. PLATFORM STRATEGY

${platformStrategy}

================================

5. PRIORITY ACTION PLAN

${priorityActionPlan}

================================

VIEW THE RESEARCH DATABASE

${spreadsheetLink}

--------------------------------
EDGE GLASS
Automated Social Media Intelligence
  `;

  MailApp.sendEmail({
    to: recipients,
    subject: subject,
    body: body,
    name: "EDGE GLASS Intelligence Agent"
  });

  Logger.log("Daily report email sent successfully.");
  Logger.log("Recipients: " + recipients);
  Logger.log("Report date: " + reportDate);
}


// ==================================================
// EDGE GLASS | INSTAGRAM CONTENT STUDIO
// ==================================================

// 1. Add Content Studio to the Google Sheets menu.

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("EDGE GLASS Content Studio")
    .addItem("Create Instagram Content", "openContentStudio")
    .addToUi();
}


// 2. Open the HTML sidebar.

function openContentStudio() {
  const html = HtmlService
    .createHtmlOutputFromFile("ContentStudio")
    .setTitle("Instagram Content Studio")
    .setWidth(380);

  SpreadsheetApp.getUi().showSidebar(html);
}


// 3. Research YouTube videos and generate Instagram ideas.



function generateInstagramContent(topic) {

  topic = String(topic || "").trim();

  if (!topic) {
    throw new Error("Please enter a research topic.");
  }

  if (topic.length > 150) {
    throw new Error("Please keep the topic under 150 characters.");
  }

  const properties = PropertiesService.getScriptProperties();

  const youtubeKey = properties.getProperty("YOUTUBE_API_KEY");
  const geminiKey = properties.getProperty("GEMINI_API_KEY");

  if (!youtubeKey || !geminiKey) {
    throw new Error("YouTube or Gemini API key is missing.");
  }

  const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);

  // --------------------------------------------------
  // STEP A: PREPARE THE CONTENT DATABASE
  // --------------------------------------------------

  let sheet = ss.getSheetByName("Instagram Content Ideas");

  if (!sheet) {
    sheet = ss.insertSheet("Instagram Content Ideas");
  }

  const oldHeaders = [
    "Research Date",
    "Topic",
    "Idea Number",
    "Reel Concept",
    "Content Angle",
    "Opening Hook",
    "Suggested Scenes",
    "Instagram Caption",
    "Hashtags",
    "Call To Action",
    "Cover Text",
    "Research References"
  ];

  const headers = [
    "Research Date",
    "Topic",
    "Idea Number",
    "Reel Concept",
    "Content Angle",
    "Opening Hook",
    "Story Summary",
    "Suggested Scenes",
    "Instagram Caption",
    "Hashtags",
    "Call To Action",
    "Cover Text",
    "Research References"
  ];

  if (sheet.getLastRow() === 0) {

    sheet.getRange(1, 1, 1, headers.length)
      .setValues([headers]);

  } else {

    let existingHeaders = sheet
      .getRange(1, 1, 1, sheet.getLastColumn())
      .getDisplayValues()[0];

    // Automatically upgrade the old 12-column layout.
    if (existingHeaders.join("|") === oldHeaders.join("|")) {

      sheet.insertColumnBefore(7);
      sheet.getRange(1, 7).setValue("Story Summary");

      existingHeaders = sheet
        .getRange(1, 1, 1, headers.length)
        .getDisplayValues()[0];
    }

    if (existingHeaders.slice(0, headers.length).join("|")
        !== headers.join("|")) {
      throw new Error(
        "Instagram Content Ideas headers do not match the expected layout."
      );
    }
  }

  // --------------------------------------------------
  // STEP B: YOUTUBE RESEARCH
  // --------------------------------------------------

  const queries = [
    topic + " architecture design innovation patient experience",
    topic + " smart glass PDLC privacy glass applications"
  ];

  const videos = new Map();

  queries.forEach(query => {

    const searchUrl =
      "https://www.googleapis.com/youtube/v3/search" +
      "?part=snippet" +
      "&type=video" +
      "&maxResults=5" +
      "&order=relevance" +
      "&q=" + encodeURIComponent(query) +
      "&key=" + encodeURIComponent(youtubeKey);

    const response = UrlFetchApp.fetch(searchUrl, {
      muteHttpExceptions: true
    });

    if (response.getResponseCode() !== 200) {
      throw new Error(
        "YouTube API error: " + response.getContentText()
      );
    }

    const data = JSON.parse(response.getContentText());

    (data.items || []).forEach(item => {

      const id = item.id && item.id.videoId;

      if (id && !videos.has(id)) {

        videos.set(id, {
          id: id,
          title: item.snippet.title,
          channel: item.snippet.channelTitle,
          published: item.snippet.publishedAt,
          url: "https://www.youtube.com/watch?v=" + id
        });

      }

    });

  });

  const videoList = Array.from(videos.values());

  if (videoList.length === 0) {
    throw new Error("No relevant YouTube videos were found.");
  }

  // Retrieve video statistics.

  const ids = videoList.map(video => video.id);

  const statsUrl =
    "https://www.googleapis.com/youtube/v3/videos" +
    "?part=statistics" +
    "&id=" + ids.join(",") +
    "&key=" + encodeURIComponent(youtubeKey);

  const statsResponse = UrlFetchApp.fetch(statsUrl, {
    muteHttpExceptions: true
  });

  if (statsResponse.getResponseCode() !== 200) {
    throw new Error("Could not retrieve YouTube statistics.");
  }

  const statsData = JSON.parse(statsResponse.getContentText());

  const statsMap = {};

  (statsData.items || []).forEach(item => {
    statsMap[item.id] = item.statistics;
  });

  const research = videoList.map(video => {

    const stats = statsMap[video.id] || {};

    return {
      title: video.title,
      channel: video.channel,
      published: video.published,
      views: stats.viewCount || "Unavailable",
      likes: stats.likeCount || "Unavailable",
      url: video.url
    };

  });

  // --------------------------------------------------
  // STEP C: STORY-DRIVEN GEMINI CONTENT GENERATION
  // --------------------------------------------------

  const prompt = `
You are an award-winning Instagram Reel creative director,
short-film storyteller and video production scriptwriter
working exclusively for EDGE GLASS.

EDGE GLASS specialises in smart glass and PDLC solutions.

USER'S RESEARCH TOPIC:
${topic}

YOUTUBE RESEARCH:
${JSON.stringify(research)}

YOUR MISSION:

Create exactly FIVE original, compelling,
story-driven Instagram Reel concepts for EDGE GLASS.

These must feel like short films, not ordinary advertisements.

Every concept must have:
- A beginning.
- A relatable character or situation.
- A problem or conflict.
- An interesting reveal.
- A satisfying resolution.
- A memorable EDGE GLASS ending.

STORY STRUCTURE:

1. HOOK:
Grab attention within the first 2 seconds.
Use a surprising visual, emotional moment,
relatable problem or intriguing question.

2. SETUP:
Introduce the character, location and situation.

3. CONFLICT:
Show a realistic inconvenience, frustration
or unmet need connected to the topic.

4. REVEAL:
Introduce EDGE GLASS smart glass or PDLC
naturally within the story.

5. RESOLUTION:
Show the improved experience or transformation.

6. BRAND ENDING:
Finish with a memorable line and EDGE GLASS branding.

STORY SUMMARY REQUIREMENTS:

Write a separate 2-3 sentence summary for every concept.

The summary must explain:
- Who the story is about.
- What problem happens.
- How EDGE GLASS enters the story.
- How the story concludes.

It must explain the complete narrative,
not simply repeat the opening hook.

VIDEO PRODUCTION REQUIREMENTS:

- Each Reel must be between 10 and 25 seconds.
- Provide a complete chronological storyboard.
- Divide the story into timestamped scenes.
- Include approximate duration for every scene.
- Describe what the camera captures.
- Specify camera angle and movement.
- Include character dialogue or voiceover.
- Include on-screen text.
- Describe transitions between scenes.
- Include sound effects and background music direction.
- Make the story understandable without sound.
- Make every scene practical to film or create using AI video tools.
- Include an EDGE GLASS branding moment at the end.

CREATIVE DIRECTION:

- Use realistic Indian locations and people where appropriate.
- Make stories emotional, engaging and relatable.
- Avoid repetitive concepts.
- Use natural conversational dialogue.
- Make EDGE GLASS part of the story,
  not an awkward advertisement.
- Prioritise visual storytelling.
- Make the concepts visually interesting enough to stop scrolling.
- Do not invent product specifications.
- Do not claim smart glass provides soundproofing,
  infection prevention or medical benefits.
- Do not invent testimonials or real customer case studies.
- You are analysing YouTube metadata, not watching videos.
- Do not invent Instagram performance statistics or trends.
- Use research as inspiration, not proof of performance.

CAPTION REQUIREMENTS:

Each caption must include:
- A compelling opening sentence.
- A natural explanation of the story.
- A connection to EDGE GLASS.
- A clear call to action.
- Relevant Instagram hashtags.

STORYBOARD FORMAT:

The scenes field MUST be a single readable text string.

Use this structure:

SCENE 1 | 0–3 seconds
Visual:
Camera:
Dialogue / Voiceover:
On-screen text:
Sound:
Transition:

SCENE 2 | 3–7 seconds
Visual:
Camera:
Dialogue / Voiceover:
On-screen text:
Sound:
Transition:

Continue until the final brand scene.

RETURN ONLY VALID JSON:

{
  "concepts": [
    {
      "title": "Story title",
      "angle": "Central storytelling idea",
      "hook": "Opening visual and spoken hook",
      "storySummary": "A clear 2-3 sentence explanation of the entire story.",
      "scenes": "Complete timestamped production storyboard.",
      "caption": "Complete Instagram caption.",
      "hashtags": "#RelevantHashtags",
      "cta": "Call to action",
      "coverText": "Short Reel cover headline",
      "reason": "Why this story could appeal to the audience"
    }
  ]
}

Return EXACTLY 5 concepts.

All five must have different storylines and creative approaches.

Every field must contain meaningful content.

The storySummary must explain the complete narrative.

The scenes field must contain a complete production-ready script,
not a short paragraph or general video description.

Return valid JSON only. Do not use Markdown fences.
`;

  // --------------------------------------------------
  // STEP D: GEMINI API REQUEST
  // --------------------------------------------------

  const models = [
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite"
  ];

  let result = null;
  let lastError = "";

  for (const model of models) {

    const geminiUrl =
      "https://generativelanguage.googleapis.com/v1beta/models/" +
      model + ":generateContent";

    const payload = {
      contents: [{
        parts: [{ text: prompt }]
      }],
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 8192,
        responseMimeType: "application/json"
      }
    };

    const response = UrlFetchApp.fetch(geminiUrl, {
      method: "post",
      contentType: "application/json",
      headers: {
        "x-goog-api-key": geminiKey
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });

    const status = response.getResponseCode();

    if (status === 200) {

      result = JSON.parse(response.getContentText());

      if (
        result.candidates &&
        result.candidates.length &&
        result.candidates[0].content &&
        result.candidates[0].content.parts
      ) {
        break;
      }

      result = null;
      lastError = "Gemini returned an empty response.";

    } else {

      lastError = response.getContentText();

      if ([400, 401, 403].includes(status)) {
        throw new Error("Gemini API error: " + lastError);
      }

    }

  }

  if (!result) {
    throw new Error("Gemini generation failed: " + lastError);
  }

  // --------------------------------------------------
  // STEP E: PARSE GEMINI RESPONSE
  // --------------------------------------------------

  const answer = result.candidates[0].content.parts
    .map(part => part.text || "")
    .join("")
    .trim();

  const cleanAnswer = answer
    .replace(/^```json\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  let generated;

  try {

    generated = JSON.parse(cleanAnswer);

  } catch (parseError) {

    Logger.log("Gemini JSON invalid. Attempting repair.");

    const repairPrompt = `
Convert the following response into valid JSON.

Preserve all original information.
Do not invent or remove concepts.
Use double quotes around property names.
Ensure all JSON strings are properly escaped.

Return exactly five concepts with these fields:
title, angle, hook, storySummary, scenes,
caption, hashtags, cta, coverText, reason.

The storySummary must explain the entire narrative.
The scenes field must be a complete storyboard as text.
Do not shorten or summarise the storyboard.

Return ONLY valid JSON:

{
  "concepts": [
    {
      "title": "",
      "angle": "",
      "hook": "",
      "storySummary": "",
      "scenes": "",
      "caption": "",
      "hashtags": "",
      "cta": "",
      "coverText": "",
      "reason": ""
    }
  ]
}

CONTENT TO REPAIR:
${answer}
`;

    const repairUrl =
      "https://generativelanguage.googleapis.com/v1beta/models/" +
      "gemini-3.5-flash-lite:generateContent";

    const repairResponse = UrlFetchApp.fetch(repairUrl, {
      method: "post",
      contentType: "application/json",
      headers: {
        "x-goog-api-key": geminiKey
      },
      payload: JSON.stringify({
        contents: [{
          parts: [{ text: repairPrompt }]
        }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 8192,
          responseMimeType: "application/json"
        }
      }),
      muteHttpExceptions: true
    });

    if (repairResponse.getResponseCode() !== 200) {
      throw new Error("Gemini JSON repair failed.");
    }

    const repairData = JSON.parse(
      repairResponse.getContentText()
    );

    if (
      !repairData.candidates ||
      !repairData.candidates.length ||
      !repairData.candidates[0].content ||
      !repairData.candidates[0].content.parts
    ) {
      throw new Error("Gemini JSON repair returned no content.");
    }

    const repairedText = repairData.candidates[0].content.parts
      .map(part => part.text || "")
      .join("")
      .trim();

    generated = JSON.parse(
      repairedText
        .replace(/^```json\s*/i, "")
        .replace(/\s*```$/, "")
        .trim()
    );

  }

  // --------------------------------------------------
  // STEP F: VALIDATE GENERATED CONCEPTS
  // --------------------------------------------------

  if (
    !generated ||
    !Array.isArray(generated.concepts) ||
    generated.concepts.length !== 5
  ) {
    throw new Error(
      "Gemini did not return exactly 5 concepts."
    );
  }

  const requiredFields = [
    "title",
    "angle",
    "hook",
    "storySummary",
    "scenes",
    "caption",
    "hashtags",
    "cta",
    "coverText",
    "reason"
  ];

  // --------------------------------------------------
  // STEP G: PREPARE SPREADSHEET ROWS
  // --------------------------------------------------

  const rows = generated.concepts.map((idea, index) => {

    if (!idea.scenes) {
      idea.scenes =
        idea.storyboard ||
        idea.sceneBreakdown ||
        idea.scene_by_scene ||
        idea.script ||
        idea.scene ||
        "";
    }

    if (Array.isArray(idea.scenes)) {

      idea.scenes = idea.scenes.map((scene, sceneIndex) => {

        if (typeof scene === "string") {
          return "SCENE " + (sceneIndex + 1) + "\n" + scene;
        }

        return [
          "SCENE " + (sceneIndex + 1),
          "Duration: " + (scene.duration || ""),
          "Visual: " + (scene.visual || scene.action || ""),
          "Camera: " + (scene.camera || ""),
          "Dialogue / Voiceover: " +
            (scene.voiceover || scene.dialogue || ""),
          "On-screen text: " +
            (scene.onScreenText || scene.text || ""),
          "Transition: " + (scene.transition || ""),
          "Sound: " + (scene.sound || "")
        ].join("\n");

      }).join("\n\n");

    }

    requiredFields.forEach(field => {

      if (
        typeof idea[field] !== "string" ||
        !idea[field].trim()
      ) {

        throw new Error(
          "Missing " + field + " in concept " + (index + 1)
        );

      }

    });

    const references = research.map(video =>
      video.title + " | " + video.url
    ).join("\n");

    return [
      new Date(),
      topic,
      index + 1,
      idea.title,
      idea.angle,
      idea.hook,
      idea.storySummary,
      idea.scenes,
      idea.caption,
      idea.hashtags,
      idea.cta,
      idea.coverText,
      references
    ];

  });

  // --------------------------------------------------
  // STEP H: SAVE CONTENT TO GOOGLE SHEETS
  // --------------------------------------------------

  const startRow = sheet.getLastRow() + 1;

  sheet.getRange(
    startRow,
    1,
    rows.length,
    headers.length
  )
    .setValues(rows)
    .setWrap(true)
    .setVerticalAlignment("top");

  sheet.getRange(startRow, 1, rows.length, 1)
    .setNumberFormat("dd/MM/yyyy HH:mm");

  sheet.setFrozenRows(1);

  const widths = [
    145, 160, 90, 230, 260, 250,
    350, 450, 400, 250, 220, 200, 400
  ];

  widths.forEach((width, index) => {
    sheet.setColumnWidth(index + 1, width);
  });

  for (
    let row = startRow;
    row < startRow + rows.length;
    row++
  ) {
    sheet.setRowHeight(row, 240);
  }

  Logger.log("Instagram Content Studio completed.");
  Logger.log("Topic: " + topic);
  Logger.log("Concepts generated: " + rows.length);

  return "Success! 5 story-driven Instagram Reel concepts with story summaries have been saved in the Instagram Content Ideas tab.";

}


function showContentStudioMenu() {
  SpreadsheetApp.getUi()
    .createMenu("EDGE GLASS Content Studio")
    .addItem("Create Instagram Content", "openContentStudio")
    .addToUi();
}


// Run this function ONCE from Apps Script.
function installContentStudioOpenTrigger() {

  const ss = SpreadsheetApp.openByUrl(SPREADSHEET_URL);

  // Remove only an older trigger for this specific menu.
  ScriptApp.getProjectTriggers().forEach(trigger => {
    if (trigger.getHandlerFunction() === "showContentStudioMenu") {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  ScriptApp.newTrigger("showContentStudioMenu")
    .forSpreadsheet(ss)
    .onOpen()
    .create();

  Logger.log("Content Studio spreadsheet trigger installed.");
}