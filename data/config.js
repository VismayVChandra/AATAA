/* Site settings. Everything here is public (it ships to every phone), so never put secrets in this file. */
AATAA.version = 'aataa-v8';          // keep in step with VERSION in sw.js; sent along with feedback

/* Feedback goes to a free Google Form: no server, no cost. Setup (about 3 minutes):
   1. forms.google.com > new form. Add 4 questions, all "Short answer" except the comment, which is "Paragraph":
        Rating, Tags, Comment, Info
   2. Click the 3-dot menu > "Get pre-filled link", type a sample answer in each field, click "Get link", open it.
      The address looks like  https://docs.google.com/forms/d/e/FORM_ID/viewform?usp=pp_url&entry.111=x&entry.222=x ...
   3. Copy FORM_ID into `url` below (keep /formResponse at the end) and the entry.NNN names into the four fields.
   Leave `url` empty and the app falls back to the phone's share sheet, so the player can send the note themselves. */
AATAA.feedbackForm = {
  url: '',                               // e.g. 'https://docs.google.com/forms/d/e/FORM_ID/formResponse'
  rating: '',                            // e.g. 'entry.111'
  tags: '',                              // e.g. 'entry.222'
  comment: '',                           // e.g. 'entry.333'
  info: ''                               // e.g. 'entry.444'
};
