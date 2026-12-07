'use strict';

require('dotenv').config({ quiet: true });
const crypto = require('node:crypto');

// When JWT_SECRET is not set, a random secret is generated at startup.
// That is fine for a POC, but tokens will stop working after a restart.
const jwtSecret = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

module.exports = {
  port: Number(process.env.PORT) || 3000,
  auth: {
    // POC credentials, as given in the spec. Override with env vars if needed.
    username: process.env.API_USERNAME || 'Admin',
    password: process.env.API_PASSWORD || 'Admin',
    jwtSecret,
    jwtSecretIsEphemeral: !process.env.JWT_SECRET,
    tokenExpiresIn: process.env.TOKEN_EXPIRES_IN || '1h',
  },
  ai: {
    provider: process.env.AI_PROVIDER || 'anthropic',
    model: process.env.ANTHROPIC_MODEL || 'claude-opus-5-5',
    effort: process.env.ANTHROPIC_EFFORT || 'medium',
    maxTokens: Number(process.env.ANTHROPIC_MAX_TOKENS) || 4000,
  },
};
