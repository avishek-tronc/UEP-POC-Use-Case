'use strict';

const express = require('express');
const requireBearer = require('../middleware/requireBearer');
const RET = require('../retCodes');
const summarizer = require('../services/summarizer');

const router = express.Router();

const REQUIRED_FIELDS = ['MSC_ID', 'MSC_Title', 'MSC_Content'];
const OPTIONAL_FIELDS = ['Author', 'Journal_Code', 'Submission_Date'];

function validate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return 'Request body must be a JSON object';
  }
  const missing = REQUIRED_FIELDS.filter(
    (f) => typeof body[f] !== 'string' || body[f].trim() === '',
  );
  if (missing.length) {
    return `Missing or empty required field(s): ${missing.join(', ')}`;
  }
  const badType = OPTIONAL_FIELDS.filter((f) => body[f] !== undefined && typeof body[f] !== 'string');
  if (badType.length) {
    return `Field(s) must be strings: ${badType.join(', ')}`;
  }
  return null;
}

/**
 * API-2: Generate MSC Summary (requires Authorization: Bearer <token>)
 * POST /api/msc/summary
 */
router.post('/summary', requireBearer, async (req, res) => {
  const error = validate(req.body);
  if (error) {
    return res.status(400).json({ MSC_Summary: '', Ret_Code: RET.INVALID_PAYLOAD, Ret_Error: error });
  }

  try {
    const summary = await summarizer.summarize(req.body);
    return res.json({ MSC_Summary: summary, Ret_Code: RET.SUCCESS, Ret_Error: '' });
  } catch (err) {
    if (err instanceof summarizer.SummaryError) {
      return res.status(err.httpStatus).json({ MSC_Summary: '', Ret_Code: err.retCode, Ret_Error: err.message });
    }
    console.error('Unexpected error generating summary:', err);
    return res.status(500).json({ MSC_Summary: '', Ret_Code: RET.INTERNAL_ERROR, Ret_Error: 'Internal server error' });
  }
});

module.exports = router;
