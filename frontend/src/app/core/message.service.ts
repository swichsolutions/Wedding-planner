import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import { safeSessionGet, safeSessionRemove, safeSessionSet } from './auth.service';

export interface CreateMessage {
  vendorId: number;
  senderName?: string;
  senderEmail?: string;
  senderPhone?: string;
  body: string;
}

/** A message written before its writer had an account: what the form held, and for whom. */
export interface MessageDraft {
  vendorId: number;
  name: string;
  phone: string;
  email: string;
  body: string;
}

const DRAFT_KEY = 'weddingplanner.messageDraft';
/** As long as a remembered save waits (wishlist.service.ts): enough for sign-up and the start form. */
const DRAFT_TTL_MS = 60 * 60 * 1000;

/**
 * Sends couple → vendor messages to the API (POST /api/messages).
 *
 * Writing needs a couple's account (2026-12-11, Beka: an open form lets every bot and passer-by
 * write, and a business should get a real lead). A visitor still writes first: the form keeps
 * the text here while they sign in or sign up, and the profile sends it when they come back
 * (the same idea as WishlistService.rememberSave).
 */
@Injectable({ providedIn: 'root' })
export class MessageService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  send(payload: CreateMessage): Observable<void> {
    return this.http.post<void>(`${this.base}/api/messages`, payload);
  }

  /** Keep what was written through sign-in or sign-up (this tab only). */
  rememberDraft(draft: MessageDraft): void {
    safeSessionSet(DRAFT_KEY, JSON.stringify({ ...draft, at: Date.now() }));
  }

  /** The message waiting for this business, or null. One written to another business stays. */
  draftFor(vendorId: number): MessageDraft | null {
    const d = this.waiting();
    return d && d.vendorId === vendorId ? d : null;
  }

  /**
   * A message is waiting for an account, whichever business it is for. The sign-up page asks:
   * its writer is on the way to a couple's account, so it shows no choice of account.
   */
  hasDraft(): boolean {
    return this.waiting() !== null;
  }

  /** What is kept, if it can be read and is not an hour old; anything else is cleared. */
  private waiting(): MessageDraft | null {
    const raw = safeSessionGet(DRAFT_KEY);
    if (!raw) return null;
    try {
      const d = JSON.parse(raw) as Partial<MessageDraft> & { at?: number };
      const stale = typeof d.at !== 'number' || Date.now() - d.at > DRAFT_TTL_MS;
      if (stale || !Number.isInteger(d.vendorId) || typeof d.body !== 'string' || !d.body.trim()) {
        safeSessionRemove(DRAFT_KEY);
        return null;
      }
      const text = (v: unknown) => (typeof v === 'string' ? v : '');
      return { vendorId: d.vendorId as number, name: text(d.name), phone: text(d.phone), email: text(d.email), body: d.body };
    } catch {
      safeSessionRemove(DRAFT_KEY);
      return null;
    }
  }

  forgetDraft(): void {
    safeSessionRemove(DRAFT_KEY);
  }
}
