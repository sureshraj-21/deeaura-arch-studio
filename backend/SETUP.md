# Website forms eppadi work aaguthu

Google account: deeauraarchstudio@gmail.com
Google Sheet: "Website Enquiries" (tabs: **Enquiries**, **Reviews**)
Script: antha Sheet-la **Extensions > Apps Script** ("Deeaura website forms")

## Enquiry

Customer form submit pannina udane "Enquiries" tab-la save aagum, email-um varum.

## WhatsApp

Enquiry vandha udane studio number-ku WhatsApp message-um varum. Meta-oda test number-la irundhu varuthu.

- Meta app: Deeaura2024 business-la. Template peyar: `website_enquiry` (English, Utility, 6 variables).
- Apps Script > **Project Settings > Script Properties**-la rendu value venum: `WA_TOKEN`, `WA_PHONE_ID`.
  Token-ah GitHub-layum chat-layum podaatheenga.
- Sheet-oda **WhatsApp** column-la `Sent` illana kaaranam theriyum. WhatsApp fail aanaalum email varum.
- Token kaalaavathi aana puthu token eduthu `WA_TOKEN`-ah maathunga. Code maatha vendaam.

## Review

1. Customer-ku website link-oda kadaisila `#review` serthu anuppunga. Review form nera open aagum.
2. Avanga submit pannina "Approve this website review"-nu email varum.
3. Email-la **Approve or reject** click pannunga, apram **Approve** click pannunga. Udane website-la kaattum.

Pinnaadi edukka: athe email link-ah open panni **Reject** click pannunga. Illana Sheet-oda "Reviews" tab-la
**Status** column-la `Approved`-ah `Rejected`-nu maathunga.

Website-la pudhusa approve panna 12 reviews varaikkum kaattum.

**Key** column-ah yaarukkum kaatta koodaathu. Athu approve link-oda ragasiya part.

## Code maathinaal

1. `backend/Code.gs`-la irukkura muzhu code-ah Apps Script-la paste panni Save pannunga.
2. **Deploy > Manage deployments > Edit (pencil) > Version: New version > Deploy**.
   Ippadi pannina URL maaraathu. "New deployment" pannaatheenga, athu vera URL kudukkum.
