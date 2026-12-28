/*
  Deeaura Arch Studio: receives website enquiries and reviews.

  Runs in Google Apps Script, attached to a Google Sheet.
    Enquiry: saved in the Sheet, then sent to the studio by WhatsApp and email.
    Review:  saved as "Pending" and emailed with an approve link.
             The website shows it only after the studio approves it.

  WhatsApp needs two Script properties (Project Settings > Script properties):
    WA_TOKEN     the Meta access token. Never write it in this file.
    WA_PHONE_ID  the "Phone number ID" of the sending number
  Without them, enquiries still arrive by email.

  After changing this file: Deploy > Manage deployments > Edit > New version > Deploy.
*/

const STUDIO_EMAIL = "deeauraarchstudio@gmail.com";
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbzuAH0J5Kxkk7SteFctPk8Op8XQPYN3ywGlcd0ZVI6LMpKLIfoWMWeURNzKZsn47nnfVQ/exec";
const WHATSAPP_TO = "917339419037"; // the studio's number, which receives the enquiries
const WHATSAPP_TEMPLATE = "website_enquiry"; // approved in WhatsApp Manager, language English
const WHATSAPP_FIELDS = ["name", "phone", "city", "property", "requirement", "start"]; // {{1}} to {{6}}
const MAX_PER_HOUR = 200; // stops spam from flooding the studio
const REVIEWS_ON_SITE = 12; // newest approved reviews shown on the website

const FORMS = {
  enquiry: {
    sheet: "Enquiries",
    subject: "New website enquiry",
    fields: ["name", "phone", "city", "property", "requirement", "start", "whatsappUpdates", "note"],
    extra: ["Email", "WhatsApp"],
  },
  review: {
    sheet: "Reviews",
    subject: "Approve this website review",
    fields: ["rating", "name", "project", "area", "review"],
    extra: ["Email", "Status", "Key"],
  },
};

// ---------- Forms sent from the website ----------
function doPost(e) {
  try {
    return reply_(handle_(JSON.parse(e.postData.contents)));
  } catch (err) {
    console.error(err);
    return reply_({ ok: false, error: "bad_request" });
  }
}

function handle_(data) {
  const form = Object.prototype.hasOwnProperty.call(FORMS, data.type) ? FORMS[data.type] : null;
  if (!form) return { ok: false, error: "unknown_type" };
  if (data.website) return { ok: true }; // hidden field: only bots fill it
  if (!valid_(data.type, data)) return { ok: false, error: "invalid" };

  const values = form.fields.map((f) => clean_(data[f]));
  const isReview = data.type === "review";
  const key = isReview ? Utilities.getUuid() : ""; // secret part of the approve link
  const cache = CacheService.getScriptCache();
  const id = "id_" + clean_(data.id).slice(0, 60);
  let saved = false;
  let row = 0; // stays 0 when the row number is not certain
  let sheet = null;
  try {
    sheet = getSheet_(form);
  } catch (err) {
    console.error("Sheet: " + err);
  }
  // Many people can submit together. Waiting for a turn is best, but nobody is refused if it takes too long.
  const lock = LockService.getScriptLock();
  const myTurn = lock.tryLock(20000);
  try {
    if (data.id && cache.get(id)) return { ok: true }; // the same form sent twice

    const hour = "count_" + Math.floor(Date.now() / 3600000);
    const count = Number(cache.get(hour) || 0);
    if (count >= MAX_PER_HOUR) return { ok: false, error: "busy" };
    cache.put(hour, String(count + 1), 3600);

    try {
      // The leading ' makes Sheets keep the value as plain text, never a formula.
      sheet.appendRow([new Date()].concat(values.map((v) => "'" + v), isReview ? ["", "Pending", key] : ["", ""]));
      saved = true;
      if (myTurn) row = sheet.getLastRow();
    } catch (err) {
      console.error("Sheet: " + err);
    }
    // A review must be in the Sheet to be approved later. An enquiry can still go by email alone.
    if (isReview && !saved) return { ok: false, error: "not_saved" };
    if (data.id) cache.put(id, "1", 3600);
  } finally {
    if (myTurn) lock.releaseLock();
  }

  const whatsapp = isReview ? "" : sendWhatsApp_(form, values);
  let email = "Sent";
  try {
    sendEmail_(form, values, key, whatsapp);
  } catch (err) {
    console.error(err);
    email = ("Failed: " + (err.message || err)).slice(0, 300);
  }
  if (row) {
    sheet.getRange(row, values.length + 2).setValue(email);
    if (!isReview) sheet.getRange(row, values.length + 3).setValue(whatsapp);
  }

  const ok = saved || email === "Sent" || whatsapp === "Sent";
  if (!ok && data.id) cache.remove(id); // nothing got through, so allow a retry
  return { ok: ok };
}

function valid_(type, d) {
  if (clean_(d.name).length < 2) return false;
  if (type === "enquiry") return /^\+91[6-9]\d{9}$/.test(clean_(d.phone)) && clean_(d.city) !== "";
  return /^[1-5]$/.test(clean_(d.rating)) && clean_(d.review).length >= 10;
}

function clean_(v) {
  return String(v === undefined || v === null ? "" : v).replace(/\s+/g, " ").trim().slice(0, 3000);
}

function getSheet_(form) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const header = ["Received"].concat(form.fields, form.extra);
  const sheet = book.getSheetByName(form.sheet) || book.insertSheet(form.sheet);
  const current = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), header.length));
  if (current.getValues()[0].join("|") !== header.join("|")) {
    current.clearContent();
    sheet.getRange(1, 1, 1, header.length).setValues([header]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// Returns "Sent", "Not set up" or "Failed: reason". A failure never stops the email.
// "Sent" means Meta accepted the message for delivery.
function sendWhatsApp_(form, values) {
  try {
    const props = PropertiesService.getScriptProperties();
    const token = (props.getProperty("WA_TOKEN") || "").trim();
    const phoneId = (props.getProperty("WA_PHONE_ID") || "").trim();
    if (!token || !phoneId) return "Not set up";
    const response = UrlFetchApp.fetch("https://graph.facebook.com/v25.0/" + phoneId + "/messages", {
      method: "post",
      contentType: "application/json",
      headers: { Authorization: "Bearer " + token },
      payload: JSON.stringify({
        messaging_product: "whatsapp",
        to: WHATSAPP_TO,
        type: "template",
        template: {
          name: WHATSAPP_TEMPLATE,
          language: { code: "en" },
          components: [{
            type: "body",
            parameters: WHATSAPP_FIELDS.map((f) => ({ type: "text", text: (values[form.fields.indexOf(f)] || "-").slice(0, 100) })),
          }],
        },
      }),
      muteHttpExceptions: true,
    });
    if (response.getResponseCode() === 200) return "Sent";
    const error = JSON.parse(response.getContentText()).error || {};
    return ("Failed: " + (error.code || "") + " " + (error.message || "unknown error")).slice(0, 300);
  } catch (err) {
    console.error(err);
    return "Failed: could not reach WhatsApp";
  }
}

function sendEmail_(form, values, key, whatsapp) {
  const lines = form.fields.map((f, i) => f + ": " + (values[i] || "-"));
  if (whatsapp && whatsapp.indexOf("Failed") === 0) lines.push("", "This enquiry did not reach WhatsApp. " + whatsapp);
  const link = key ? WEB_APP_URL + "?review=" + key : "";
  const options = {};
  if (link) {
    lines.push("", "Approve or reject: " + link);
    options.htmlBody = "<p>" + form.fields.map((f, i) => "<b>" + f + ":</b> " + escape_(values[i] || "-")).join("<br>") + "</p>"
      + '<p><a href="' + link + '" style="display:inline-block;padding:12px 24px;border-radius:24px;background:#c8693f;color:#fff;text-decoration:none;font-weight:bold">Approve or reject</a></p>'
      + "<p>The review is not on the website until you approve it.</p>";
  }
  MailApp.sendEmail(STUDIO_EMAIL, form.subject + ": " + values[form.fields.indexOf("name")], lines.join("\n"), options);
}

// ---------- Reviews: list for the website, and the approve page ----------
function doGet(e) {
  if (e.parameter.action === "reviews") return reply_({ ok: true, reviews: cachedReviews_() });
  if (e.parameter.review) return approvePage_(e.parameter.review);
  return ContentService.createTextOutput("Deeaura Arch Studio website forms");
}

function readReviews_() {
  const sheet = getSheet_(FORMS.review);
  if (sheet.getLastRow() < 2) return { sheet: sheet, list: [] };
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 9).getValues();
  return {
    sheet: sheet,
    list: rows.map((r, i) => ({
      row: i + 2, rating: Number(r[1]), name: String(r[2]), project: String(r[3]), city: String(r[4]),
      text: String(r[5]), status: String(r[7]), key: String(r[8]),
    })),
  };
}

function approvedReviews_() {
  return readReviews_().list
    .filter((r) => r.status === "Approved")
    .slice(-REVIEWS_ON_SITE)
    .reverse()
    .map((r) => ({ rating: r.rating, name: r.name, project: r.project, city: r.city, text: r.text }));
}

// Keeps the list for 10 minutes, so many visitors at once do not each read the Sheet.
function cachedReviews_() {
  const cache = CacheService.getScriptCache();
  const kept = cache.get("reviews");
  if (kept) return JSON.parse(kept);
  const reviews = approvedReviews_();
  try {
    cache.put("reviews", JSON.stringify(reviews), 600);
  } catch (err) {
    console.error("Cache: " + err);
  }
  return reviews;
}

function findReview_(key) {
  const all = readReviews_();
  const review = String(key).length > 20 ? all.list.find((r) => r.key === String(key)) : null;
  return { sheet: all.sheet, review: review };
}

// Opening the link changes nothing by itself, because some email apps open links on their own.
function approvePage_(key) {
  const r = findReview_(key).review;
  const body = !r ? "<h1>Review not found</h1><p>It may have been deleted from the Google Sheet.</p>"
    : "<h1>Website review</h1>"
      + '<p class="stars">' + "★".repeat(r.rating) + "☆".repeat(5 - r.rating) + "</p>"
      + "<blockquote>" + escape_(r.text) + "</blockquote>"
      + "<p><b>" + escape_(r.name) + "</b><br>" + escape_([r.project, r.city].filter(String).join(" · ")) + "</p>"
      + '<p id="status">Status: <b>' + escape_(r.status) + "</b></p>"
      + '<button id="yes" onclick="decide(true)">Approve: show on website</button>'
      + '<button id="no" onclick="decide(false)">Reject: keep off website</button>'
      + "<script>function decide(ok){"
      + "var s=document.getElementById('status'),b=document.querySelectorAll('button');"
      + "function busy(v){b.forEach(function(x){x.disabled=v})}"
      + "busy(true);s.textContent='Saving...';"
      + "google.script.run.withSuccessHandler(function(t){s.textContent=t;busy(false)})"
      + ".withFailureHandler(function(){s.textContent='Could not save. Please try again.';busy(false)})"
      + ".decideReview(" + JSON.stringify(r.key) + ",ok)}</script>";
  const css = "body{font:16px/1.6 system-ui,sans-serif;max-width:520px;margin:32px auto;padding:0 20px;color:#3f4741;background:#f3f1ea}"
    + "h1{font-size:24px;color:#2e3430}.stars{color:#c8693f;font-size:22px}blockquote{margin:0;padding:18px;background:#fff;border-radius:16px;overflow-wrap:anywhere}"
    + "button{display:block;width:100%;margin-top:12px;padding:14px;border-radius:28px;border:1px solid #2e3430;background:none;font:inherit;font-weight:600;cursor:pointer}"
    + "#yes{background:#c8693f;border-color:#c8693f;color:#fff}button:disabled{opacity:.5}";
  return HtmlService.createHtmlOutput("<style>" + css + "</style>" + body)
    .setTitle("Approve website review")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

// Called by the approve page. Works only with the secret key from the email.
function decideReview(key, approve) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const found = findReview_(key);
    if (!found.review) return "Review not found.";
    found.sheet.getRange(found.review.row, 8).setValue(approve === true ? "Approved" : "Rejected");
    SpreadsheetApp.flush();
    CacheService.getScriptCache().remove("reviews"); // the website shows the change at once
    return approve === true ? "Approved. It is now on your website." : "Rejected. It is not on your website.";
  } finally {
    lock.releaseLock();
  }
}

// ---------- Helpers ----------
function escape_(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function reply_(result) {
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

// Run this from the editor to check the setup: it sends a test enquiry.
function testSetup() {
  const result = handle_({
    type: "enquiry", name: "Test Enquiry", phone: "+919876543210", city: "Chennai", property: "2 BHK",
    requirement: "Full interiors", start: "Within a month", whatsappUpdates: "Yes", note: "Setup test, please ignore",
  });
  console.log(JSON.stringify(result) + " - see the Email and WhatsApp columns in the Enquiries sheet.");
}
