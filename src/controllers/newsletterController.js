import NewsletterSubscriber from '../models/NewsletterSubscriber.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/responses.js';

export const subscribe = asyncHandler(async (req, res) => {
  const { email, source } = req.body;

  const existing = await NewsletterSubscriber.findOne({ email });
  if (existing) {
    if (!existing.active) {
      existing.active = true;
      existing.unsubscribedAt = null;
      existing.source = source || existing.source;
      await existing.save();
    }
    return ok(res, null, 'You are already subscribed. Thank you!');
  }

  await NewsletterSubscriber.create({ email, source, active: true });
  created(res, null, "You're in. We'll be in touch when it matters.");
});

export const unsubscribe = asyncHandler(async (req, res) => {
  const { email } = req.params;
  const subscriber = await NewsletterSubscriber.findOne({ email: String(email).toLowerCase() });
  if (subscriber && subscriber.active) {
    subscriber.active = false;
    subscriber.unsubscribedAt = new Date();
    await subscriber.save();
  }
  ok(res, null, 'You have been unsubscribed.');
});

export const listSubscribers = asyncHandler(async (_req, res) => {
  const subscribers = await NewsletterSubscriber.find().sort({ createdAt: -1 }).limit(500);
  const active = subscribers.filter((s) => s.active);
  ok(res, subscribers, 'Subscribers fetched', 200, { activeCount: active.length, total: subscribers.length });
});

export const deleteSubscriber = asyncHandler(async (req, res) => {
  const subscriber = await NewsletterSubscriber.findByIdAndDelete(req.params.id);
  if (!subscriber) {
    return ok(res, null, 'Subscriber not found');
  }
  ok(res, null, 'Subscriber deleted');
});