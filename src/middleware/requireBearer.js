'use strict';

const jwt = require('jsonwebtoken');
const config = require('../config');
const RET = require('../retCodes');

function fail(res, code, message) {
  res.set('WWW-Authenticate', 'Bearer');
  return res.status(401).json({ MSC_Summary: '', Ret_Code: code, Ret_Error: message });
}

module.exports = function requireBearer(req, res, next) {
  const header = req.get('Authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return fail(res, RET.MISSING_TOKEN, 'Missing bearer token in Authorization header');
  }

  try {
    req.user = jwt.verify(match[1].trim(), config.auth.jwtSecret);
    return next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      return fail(res, RET.TOKEN_EXPIRED, 'Bearer token has expired');
    }
    return fail(res, RET.INVALID_TOKEN, 'Invalid bearer token');
  }
};
