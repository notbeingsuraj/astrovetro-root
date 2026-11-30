import ContactMessage from '../models/ContactMessage.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/responses.js';

export const createMessage = asyncHandler(async (req, res) => {
  const message = await ContactMessage.create(req.body);
  created(res, null, 'Thank you. Your message has been received — we will get back to you soon.');
});

export const listMessages = asyncHandler(async (_req, res) => {
  const messages = await ContactMessage.find().sort({ createdAt: -1 }).limit(200);
  ok(res, messages, 'Messages fetched');
});

export const markMessageRead = asyncHandler(async (req, res) => {
  const message = await ContactMessage.findByIdAndUpdate(
    req.params.id,
    { status: 'read' },
    { new: true }
  );
  if (!message) return ok(res, null, 'Message not found');
  ok(res, message, 'Message updated');
});

export const deleteMessage = asyncHandler(async (req, res) => {
  const message = await ContactMessage.findByIdAndDelete(req.params.id);
  if (!message) return ok(res, null, 'Message not found');
  ok(res, null, 'Message deleted');
});