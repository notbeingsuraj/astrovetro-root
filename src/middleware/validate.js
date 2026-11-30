/* -------------------------------------------------------------------------
   Validation and rate limiting
   -------------------------------------------------------------------------

   `validate(schema, source)` parses and *replaces* the named part of the
   request with the parsed result. Replacing rather than merely checking is the
   important part: handlers then read coerced, trimmed, defaulted values and can
   trust their types. Without it, `quantity` arrives as the string "3" and
   arithmetic quietly concatenates.

   Rate limiters are initialized at server startup via initializeRateLimiters()
   in server.js. They use a distributed Redis store (Upstash) in production,
   falling back to in-memory store in development.
   ------------------------------------------------------------------------- */

import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';
import { getAuthLimiter, getSignupLimiter, getCheckoutLimiter, getWriteLimiter } from './rateLimitStore.js';

export const validate = (schema, source = 'body') => (req, _res, next) => {
  try {
    const parsed = schema.parse(req[source]);
    /* req.query and req.params are getter-only on some Express versions, so the
       parsed query is stashed for handlers rather than assigned in place. */
    if (source === 'query') req.validatedQuery = parsed;
    else req[source] = parsed;
    next();
  } catch (err) {
    if (err instanceof ZodError) return next(err);
    return next(err);
  }
};

/* Credential endpoints: tight, because this is where password guessing pays
   off. 10 attempts per 15 minutes is enough for a real customer and useless
   for an attack. */
let _authLimiter = null;
let _signupLimiter = null;
let _checkoutLimiter = null;
let _writeLimiter = null;

function createLazyLimiter(getter) {
  return (req, res, next) => {
    const limiter = getter();
    return limiter(req, res, next);
  };
}

export const authLimiter = createLazyLimiter(getAuthLimiter);
export const signupLimiter = createLazyLimiter(getSignupLimiter);
export const checkoutLimiter = createLazyLimiter(getCheckoutLimiter);
export const writeLimiter = createLazyLimiter(getWriteLimiter);

/* ── Shared field schemas ───────────────────────────────────────────────────
   Defined once because the same address shape is validated when saving an
   address and when checking out, and the two must not drift apart.
   -------------------------------------------------------------------------- */

export const objectId = (label = 'id') =>
  ApiError.badRequest(`${label} is not a valid identifier.`);

export const addressFields = {
  name: (z) => z.string().trim().min(2, 'Enter the recipient name.').max(120),
  phone: (z) =>
    z
      .string()
      .trim()
      .regex(/^[0-9+\-\s()]{7,20}$/, 'Enter a contact number we can reach you on.')
      .optional()
      .default(''),
  line1: (z) => z.string().trim().min(4, 'Enter the street address.').max(200),
  line2: (z) => z.string().trim().max(200).optional().default(''),
  city: (z) => z.string().trim().min(2, 'Enter the city.').max(100),
  state: (z) => z.string().trim().max(100).optional().default(''),
  pincode: (z) => z.string().trim().regex(/^[0-9]{6}$/, 'Enter a six-digit PIN code.'),
  country: (z) => z.string().trim().max(100).optional().default('India'),
};

export { ApiError };