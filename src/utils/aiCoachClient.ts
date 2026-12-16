import type { CoachChatMessage, VerifiedCoachSnapshot } from './aiCoachContext';
import { buildLocalCoachFallback } from './aiCoachLocalFallback';

export interface StreamCoachReplyParams {
  message: string;
  history: Array<Pick<CoachChatMessage, 'role' | 'content'>>;
  snapshot: VerifiedCoachSnapshot;
  signal?: AbortSignal;
  chunkDelayMs?: number;
  onChunk: (deltaText: string) => void;
}

export async function checkCoachHealth(): Promise<{
  aiAvailable: boolean;
  mode: 'local';
}> {
  return {
    aiAvailable: true,
    mode: 'local',
  };
}

function createAbortError(): Error {
  const err = new Error('Coach response cancelled.');
  err.name = 'AbortError';
  return err;
}

export async function streamCoachReply({
  message,
  history,
  snapshot,
  signal,
  chunkDelayMs,
  onChunk,
}: StreamCoachReplyParams): Promise<string> {
  const trimmed = message.trim();
  if (!trimmed) {
    throw new Error('Please enter a question for Money Coach.');
  }

  if (signal?.aborted) {
    throw createAbortError();
  }

  const reply = buildLocalCoachFallback(trimmed, snapshot, history);
  const delay =
    typeof chunkDelayMs === 'number'
      ? Math.max(0, chunkDelayMs)
      : typeof window !== 'undefined' && typeof process === 'undefined'
        ? 14
        : 0;

  if (delay === 0) {
    if (signal?.aborted) {
      throw createAbortError();
    }
    onChunk(reply);
    return reply;
  }

  // Smooth, responsive progressive text reveal in the browser without network calls
  const tokens = reply.match(/\S+\s*/g) ?? [reply];
  const chunkSize = Math.max(2, Math.ceil(tokens.length / 8));
  let emitted = '';

  for (let i = 0; i < tokens.length; i += chunkSize) {
    if (signal?.aborted) {
      throw createAbortError();
    }
    const piece = tokens.slice(i, i + chunkSize).join('');
    emitted += piece;
    onChunk(piece);
    if (i + chunkSize < tokens.length) {
      await new Promise<void>((resolve, reject) => {
        const onAbort = () => {
          clearTimeout(timer);
          reject(createAbortError());
        };
        const timer = setTimeout(() => {
          signal?.removeEventListener('abort', onAbort);
          resolve();
        }, delay);
        signal?.addEventListener('abort', onAbort, { once: true });
      });
    }
  }

  return emitted || reply;
}
