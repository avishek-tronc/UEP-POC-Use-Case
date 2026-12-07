'use strict';

const Anthropic = require('@anthropic-ai/sdk');
const config = require('../config');
const RET = require('../retCodes');

class SummaryError extends Error {
  constructor(retCode, message, httpStatus = 502) {
    super(message);
    this.retCode = retCode;
    this.httpStatus = httpStatus;
  }
}

const SYSTEM_PROMPT = [
  'You are an assistant for a scholarly publishing editorial team.',
  'You write concise, accurate summaries of submitted manuscripts (MSC).',
  'Base the summary only on the manuscript details provided. Do not invent results,',
  'data, or claims that are not present in the text. If the content is only a title,',
  'author list and affiliations, summarise what the manuscript is about from those details',
  'and do not speculate beyond them.',
  'Write one plain-text paragraph of at most 150 words, with no headings, bullet points,',
  'markdown, or preamble such as "Here is a summary".',
].join(' ');

let client;
function getClient() {
  if (!client) client = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment
  return client;
}

function buildPrompt(msc) {
  return [
    'Summarise the following manuscript.',
    '',
    '<manuscript>',
    `MSC_ID: ${msc.MSC_ID}`,
    `Title: ${msc.MSC_Title}`,
    `Authors: ${msc.Author || 'N/A'}`,
    `Journal code: ${msc.Journal_Code || 'N/A'}`,
    `Submission date: ${msc.Submission_Date || 'N/A'}`,
    'Content:',
    msc.MSC_Content,
    '</manuscript>',
  ].join('\n');
}

async function summarizeWithClaude(msc) {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    throw new SummaryError(
      RET.AI_NOT_CONFIGURED,
      'AI service is not configured: set ANTHROPIC_API_KEY',
      500,
    );
  }

  let response;
  try {
    // Beta endpoint so we can enable server-side refusal fallbacks:
    // if the primary model declines, the API retries on a fallback model.
    response = await getClient().beta.messages.create({
      model: config.ai.model,
      max_tokens: config.ai.maxTokens,
      output_config: { effort: config.ai.effort },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: buildPrompt(msc) }],
    });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) {
      throw new SummaryError(RET.AI_RATE_LIMITED, 'AI service rate limit reached, try again later', 503);
    }
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
      throw new SummaryError(RET.AI_NOT_CONFIGURED, 'AI service rejected the configured API key', 500);
    }
    if (err instanceof Anthropic.APIError) {
      throw new SummaryError(RET.AI_SERVICE_ERROR, `AI service error: ${err.message}`);
    }
    throw new SummaryError(RET.AI_SERVICE_ERROR, `AI service request failed: ${err.message}`);
  }

  if (response.stop_reason === 'refusal') {
    throw new SummaryError(RET.AI_DECLINED, 'AI model declined to summarise this manuscript', 422);
  }

  const text = response.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('')
    .trim();

  if (!text) {
    throw new SummaryError(RET.AI_EMPTY_RESPONSE, 'AI model returned an empty summary');
  }
  return text;
}

async function summarize(msc) {
  switch (config.ai.provider) {
    case 'anthropic':
      return summarizeWithClaude(msc);
    default:
      throw new SummaryError(RET.AI_NOT_CONFIGURED, `Unsupported AI_PROVIDER: ${config.ai.provider}`, 500);
  }
}

module.exports = { summarize, SummaryError, buildPrompt };
