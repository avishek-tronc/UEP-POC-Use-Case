'use strict';

const crypto = require('node:crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const config = require('../config');
const RET = require('../retCodes');

const router = express.Router();

// Constant-time comparison so the check does not leak timing information.
function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

/**
 * API-1: Generate Bearer Token
 * POST /api/auth/token   { "username": "Admin", "password": "Admin" }
 */
router.post('/token', (req, res) => {
  const { username, password } = req.body || {};

  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    return res.status(400).json({
      Ret_Code: RET.INVALID_PAYLOAD,
      Ret_Error: 'username and password are required',
    });
  }

  const ok = safeEqual(username, config.auth.username) & safeEqual(password, config.auth.password);
  if (!ok) {
    return res.status(401).json({
      Ret_Code: RET.INVALID_CREDENTIALS,
      Ret_Error: 'Invalid username or password',
    });
  }

  const token = jwt.sign({ sub: username }, config.auth.jwtSecret, {
    expiresIn: config.auth.tokenExpiresIn,
  });
  const { exp, iat } = jwt.decode(token);

  return res.json({
    access_token: token,
    token_type: 'Bearer',
    expires_in: exp - iat,
    Ret_Code: RET.SUCCESS,
    Ret_Error: '',
  });
});

module.exports = router;
