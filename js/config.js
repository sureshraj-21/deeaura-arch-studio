/*
  Paste the Google Apps Script web app address between the quotes (see backend/SETUP.md).
  It starts with https://script.google.com/macros/s/ and ends with /exec

  Forms are sent straight to the studio. The visitor's WhatsApp is never opened.
  Until this address is added, the forms show a "could not be sent" message.
*/
window.SITE_CONFIG = {
  sendUrl: "https://script.google.com/macros/s/AKfycbzuAH0J5Kxkk7SteFctPk8Op8XQPYN3ywGlcd0ZVI6LMpKLIfoWMWeURNzKZsn47nnfVQ/exec"
};
