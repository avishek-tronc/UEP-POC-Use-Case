'use strict';

const express = require('express');
const authRoutes = require('./routes/auth');
const mscRoutes = require('./routes/msc');
const RET = require('./retCodes');

const app = express();

app.use(express.json({ limit: '5mb' }));

app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/msc', mscRoutes);

app.use((req, res) => {
  res.status(404).json({ Ret_Code: RET.NOT_FOUND, Ret_Error: `Route not found: ${req.method} ${req.path}` });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ MSC_Summary: '', Ret_Code: RET.INVALID_PAYLOAD, Ret_Error: 'Request body is not valid JSON' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ MSC_Summary: '', Ret_Code: RET.INVALID_PAYLOAD, Ret_Error: 'Request body is too large' });
  }
  console.error('Unhandled error:', err);
  return res.status(500).json({ MSC_Summary: '', Ret_Code: RET.INTERNAL_ERROR, Ret_Error: 'Internal server error' });
});

module.exports = app;
