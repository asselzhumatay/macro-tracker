/**
 * Browser helpers for the FastAPI service, served same-origin under /api/py.
 */

import type { MealItem } from '@/lib/day';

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
  input_tokens: number;
  output_tokens: number;
  duration_ms: number;
}

/** Send a chat message; Claude replies and logs a meal when it describes food. */
export async function sendMessage(body: {
  message: string;
  eaten_on: string;
  local_time: string;
}): Promise<MessageResult> {
  const res = await fetch('/api/py/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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
