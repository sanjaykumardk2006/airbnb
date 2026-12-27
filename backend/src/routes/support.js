import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { readJsonBody, sendError, sendJson } from '../utils/http.js';
import { validateEmail } from '../utils/validate.js';

const SUPPORT_TOPICS = [
  {
    id: 'aircover',
    title: 'AirCover for Guests',
    summary: 'Get a full refund or a similar home if your host cancels or the listing is inaccurate.',
    sla: '24x7 priority resolution',
  },
  {
    id: 'upi-payments',
    title: 'UPI, Cards & GST Invoices',
    summary: 'Download SAC 996311 tax invoices or troubleshoot PhonePe / GPay / NetBanking holds.',
    sla: 'Within 2 hours',
  },
  {
    id: 'cancellations',
    title: 'Cancellations & Refunds',
    summary: 'Free cancellation up to 24 hours before check-in on eligible Indian stays.',
    sla: 'Instant self-service or 2h review',
  },
  {
    id: 'safety',
    title: 'Safety & Trust Helpline',
    summary: 'Report urgent safety issues or reach Airbnb India Neighbourhood Support.',
    sla: 'Immediate (< 10 mins)',
  },
];

export async function handleSupportRoutes(req, res, pathname, db) {
  if (req.method === 'GET' && pathname === '/api/support/topics') {
    return sendJson(res, 200, {
      topics: SUPPORT_TOPICS,
      helpline: '+91 1800-102-2472 (24×7 Toll-Free India)',
    });
  }

  if (req.method === 'GET' && pathname === '/api/support/tickets') {
    const user = await requireAuth(req, res, db);
    if (!user) return true;
    const tickets = await db.getSupportTickets(user.id);
    return sendJson(res, 200, { tickets });
  }

  if (req.method === 'POST' && pathname === '/api/support/tickets') {
    const user = await optionalAuth(req, db);
    const body = await readJsonBody(req);
    const topic = String(body.topic || 'general').trim();
    const subject = String(body.subject || '').trim();
    const description = String(body.description || '').trim();
    const contactEmail = String(body.contactEmail || user?.email || '').trim();

    if (subject.length < 4) {
      return sendError(res, 400, 'Please enter a brief subject (at least 4 characters).');
    }
    if (description.length < 10) {
      return sendError(res, 400, 'Please describe your issue in at least 10 characters.');
    }
    if (!user && !validateEmail(contactEmail)) {
      return sendError(res, 400, 'Please provide a valid contact email address.');
    }
    if (contactEmail && !validateEmail(contactEmail)) {
      return sendError(res, 400, 'Please provide a valid contact email address.');
    }

    const ticket = await db.addSupportTicket(user?.id || null, {
      topic,
      subject,
      description,
      contactEmail,
    });
    return sendJson(res, 201, { ticket });
  }

  return false;
}
