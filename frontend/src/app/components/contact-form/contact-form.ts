import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { AuthModalService } from '../../core/auth-modal.service';
import { AuthService } from '../../core/auth.service';
import { MessageService } from '../../core/message.service';
import { notBlank, trimmedMinLength } from '../../core/forms';

/**
 * idle: the form. account: written, and the writer has no account yet (the last step).
 * busy: the API refused for now (too many messages in a short time).
 */
type SendState = 'idle' | 'account' | 'sending' | 'sent' | 'error' | 'busy';

/** At least one of phone/email must be provided so the vendor can reply. */
function contactRequired(group: AbstractControl): ValidationErrors | null {
  const phone = (group.get('phone')?.value ?? '').trim();
  const email = (group.get('email')?.value ?? '').trim();
  return phone || email ? null : { contactRequired: true };
}

/**
 * The message form on a business's profile.
 *
 * Writing needs a couple's account (2026-12-11; the call button beside it stays open to
 * everyone, as on myauto.ge). The account is asked for last, not first: a visitor writes, presses
 * the button, and only then chooses to sign in (the window opens here, and the message goes as
 * soon as they are in) or to sign up (the text waits in MessageService, and the profile opens
 * this form again when they come back). The text waits only once one of the two was chosen, and
 * closing the form drops it: nothing is sent later for someone who turned back. Someone signed
 * in as a business or the admin is told that those accounts don't write.
 */
@Component({
  selector: 'app-contact-form',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe],
  templateUrl: './contact-form.html',
  styleUrl: './contact-form.scss',
})
export class ContactForm {
  readonly vendorId = input.required<number>();

  private readonly fb = inject(FormBuilder);
  private readonly messages = inject(MessageService);
  private readonly auth = inject(AuthService);
  private readonly authModal = inject(AuthModalService);
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly injector = inject(Injector);

  protected readonly state = signal<SendState>('idle');

  /** Nobody is signed in: the button says "continue", and a line says an account comes next. */
  protected readonly visitor = computed(() => !this.auth.isAuthenticated());
  /** Signed in, but as a business or the admin. */
  protected readonly wrongAccount = computed(() => this.auth.isAuthenticated() && !this.auth.isCouple());
  /** Where sign-up returns to: this profile. */
  protected readonly here = this.router.url.split(/[?#]/)[0];

  // Lengths mirror the server's CreateMessageDto (body 2–4000, name 200, phone 40) so a
  // too-short or over-long message fails here with its own message, not a bare 400. The body
  // is checked on the trimmed text, which is what gets sent: only spaces is "required".
  protected readonly form = this.fb.group(
    {
      name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(200)]],
      phone: ['', [Validators.maxLength(40)]],
      email: ['', [Validators.email]],
      body: ['', [notBlank, trimmedMinLength(2), Validators.maxLength(4000)]],
    },
    { validators: contactRequired },
  );

  constructor() {
    // A couple is signed in: now, or a moment after the page woke up, or because they just
    // signed in through the window while the last step was showing.
    effect(() => {
      if (!this.auth.isCouple()) return;
      untracked(() => this.asCouple());
    });
  }

  private asCouple(): void {
    const state = this.state();
    if (state === 'account') {
      // signed in here: the form still holds what they wrote
      this.messages.forgetDraft();
      this.send();
      return;
    }
    if (state !== 'idle') return;

    // back from sign-up, where the page was left: the text waited in this tab
    const draft = this.messages.draftFor(this.vendorId());
    if (draft) {
      this.messages.forgetDraft();
      this.form.patchValue({ name: draft.name, phone: draft.phone, email: draft.email, body: draft.body });
      if (this.form.valid) this.send();
      return;
    }

    // an ordinary visit: the account's e-mail is offered as a way to answer, and can be cleared
    if (!this.form.dirty && !this.form.controls.email.value) {
      this.form.patchValue({ email: this.auth.user()?.email ?? '' });
    }
  }

  protected submit(): void {
    if (this.wrongAccount()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      // Move focus to the first invalid field (WCAG: focus management on submit).
      const firstInvalid = this.host.nativeElement.querySelector(
        'input.ng-invalid, textarea.ng-invalid',
      ) as HTMLElement | null;
      firstInvalid?.focus();
      return;
    }

    if (!this.auth.isCouple()) {
      // Nothing is kept yet: someone who reads "an account is needed" and closes the form has
      // not asked for anything to be sent later.
      this.state.set('account');
      this.focus('.cstep__title');
      return;
    }
    this.send();
  }

  /**
   * The last step, on the way to an account: from here the text waits in this tab, because the
   * page may be left (sign-up, or the sign-in window's own sign-up buttons). The profile drops
   * it again if the form is closed.
   */
  protected keep(): void {
    this.messages.rememberDraft(this.draft());
  }

  /** The last step: sign in without leaving the page (the message goes once they are in). */
  protected signIn(): void {
    this.keep();
    this.authModal.open({ coupleOnly: true });
  }

  /** The last step: back to the text. */
  protected edit(): void {
    this.messages.forgetDraft();
    this.state.set('idle');
    this.focus('#cf-body');
  }

  private draft() {
    const v = this.form.getRawValue();
    return {
      vendorId: this.vendorId(),
      name: v.name?.trim() ?? '',
      phone: v.phone?.trim() ?? '',
      email: v.email?.trim() ?? '',
      body: v.body?.trim() ?? '',
    };
  }

  private send(): void {
    const d = this.draft();
    this.state.set('sending');
    this.messages
      .send({
        vendorId: d.vendorId,
        senderName: d.name || undefined,
        senderPhone: d.phone || undefined,
        senderEmail: d.email || undefined,
        body: d.body,
      })
      .subscribe({
        next: () => {
          this.state.set('sent');
          this.form.reset();
        },
        error: (e: HttpErrorResponse) => {
          // The session ran out while they wrote: the sign-in page comes next (auth.interceptor)
          // and returns here, so the text waits for them like a visitor's.
          if (e.status === 401) this.messages.rememberDraft(d);
          this.state.set(e.status === 429 ? 'busy' : 'error');
        },
      });
  }

  private focus(selector: string): void {
    afterNextRender(
      () => (this.host.nativeElement.querySelector(selector) as HTMLElement | null)?.focus(),
      { injector: this.injector },
    );
  }

  protected showError(control: string): boolean {
    const c = this.form.get(control);
    return !!c && c.invalid && (c.touched || c.dirty);
  }

  protected get contactGroupError(): boolean {
    return !!this.form.errors?.['contactRequired'] && this.form.touched;
  }
}
