'use strict';

const config = require('./config');
const app = require('./app');

if (config.auth.jwtSecretIsEphemeral) {
  console.warn('JWT_SECRET is not set: using a random secret. Tokens will be invalid after a restart.');
}
if (!process.env.ANTHROPIC_API_KEY) {
  console.warn('ANTHROPIC_API_KEY is not set: the summary endpoint will return an error until it is.');
}

app.listen(config.port, () => {
  console.log(`UEP MSC Summary API listening on http://localhost:${config.port} (model: ${config.ai.model})`);
});
