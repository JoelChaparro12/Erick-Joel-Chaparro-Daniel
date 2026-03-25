
/**
 * Service to sync data to Google Sheets via a Webhook (Google Apps Script)
 */

export const syncToGoogleSheets = async (type: 'reservation' | 'maintenance' | 'vehicle', data: any) => {
  const webhookUrl = import.meta.env.VITE_GOOGLE_SHEETS_WEBHOOK_URL;
  
  if (!webhookUrl) {
    console.warn('Google Sheets Webhook URL not configured. Skipping sync.');
    return;
  }

  try {
    // Prepare data for Google Sheets
    // We flatten the object to make it easier for the sheet to handle
    const payload = {
      action: 'sync',
      type,
      ...data,
      syncTimestamp: new Date().toISOString()
    };

    console.log(`Syncing ${type} to Google Sheets...`);

    // Using 'no-cors' mode because Google Apps Script redirects can cause CORS issues in some browsers,
    // and we don't necessarily need to read the response body for a fire-and-forget sync.
    // However, for better reliability, we use standard fetch and handle the redirect if possible.
    const response = await fetch(webhookUrl, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    // With no-cors, response.ok will be false and we can't see the status, 
    // but the request still reaches the server.
    console.log(`Sync request sent to Google Sheets for ${type}`);
  } catch (error) {
    console.error(`Error syncing to Google Sheets (${type}):`, error);
  }
};
