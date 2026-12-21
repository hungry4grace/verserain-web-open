import { lookupDailyVerse } from './_lib/dailyVerse.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  const requestedDate = req.query.date ? new Date(`${req.query.date}T00:00:00Z`) : new Date();
  if (Number.isNaN(requestedDate.getTime())) {
    return res.status(400).json({ error: 'Invalid date. Use YYYY-MM-DD.' });
  }
  const version = String(req.query.version || 'niv').toLowerCase();

  try {
    const result = await lookupDailyVerse(requestedDate, version);
    if (!result.entry) {
      const error = result.status === 404 ? 'No daily verse found.' : `DailyVerses returned ${result.status}`;
      return res.status(result.status).json({ error });
    }
    res.status(200).json({
      ...result.entry,
      requestedDate: result.target,
      exact: result.exact,
      translation: version,
      archiveUrl: result.archiveUrl
    });
  } catch (error) {
    console.error('Failed to fetch DailyVerses archive', error);
    res.status(500).json({ error: error.message });
  }
}
