/**
 * Browser helpers for the FastAPI service, served same-origin under /api/py.
 * Every call carries the Clerk session token as a bearer token.
 */

import type { Macros, MealItem } from '@/lib/day';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
  }
}

export interface MessageResult {
  reply: string;
  /** The saved meal, or null when the message wasn't food. */
  meal: { id: string; meal_type: string; items: MealItem[] } | null;
  /** The new daily targets, or null when the message didn't change them. */
  targets: Macros | null;
  input_tokens: number;
  output_tokens: number;
  duration_ms: number;
}

/**
 * Send a chat message; Claude replies, logs a meal when it describes food, and
 * saves new targets when the user asks to change them.
 */
export async function sendMessage(
  body: { message: string; eaten_on: string; local_time: string },
  token: string | null
): Promise<MessageResult> {
  const res = await fetch('/api/py/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token ?? ''}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const detail = await res
      .json()
      .then((j) => (typeof j.detail === 'string' ? j.detail : null))
      .catch(() => null);
    throw new ApiError(detail ?? `Request failed (${res.status})`, res.status);
  }
  return res.json();
}
