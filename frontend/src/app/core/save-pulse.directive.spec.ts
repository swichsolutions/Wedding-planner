import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { SavePulse } from './save-pulse.directive';

@Component({
  imports: [SavePulse],
  template: `<button id="save" type="submit" [appSavePulse]="saved()">Save</button>`,
})
class Host {
  readonly saved = signal(false);
}

describe('SavePulse', () => {
  function setup(saved = false): { host: Host; button: HTMLElement } {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.saved.set(saved);
    TestBed.tick();
    return { host: fixture.componentInstance, button: fixture.nativeElement.querySelector('#save') };
  }

  function set(host: Host, saved: boolean): void {
    host.saved.set(saved);
    TestBed.tick();
  }

  function end(button: HTMLElement, name = 'save-pulse'): void {
    const e = new Event('animationend', { bubbles: true }) as AnimationEvent;
    Object.defineProperty(e, 'animationName', { value: name });
    button.dispatchEvent(e);
  }

  it('pulses when a save goes through', () => {
    const { host, button } = setup();
    expect(button.classList.contains('save-pulse')).toBe(false);
    set(host, true);
    expect(button.classList.contains('save-pulse')).toBe(true);
  });

  it('lets go of the ring when it has played', () => {
    const { host, button } = setup();
    set(host, true);
    end(button, 'other');
    expect(button.classList.contains('save-pulse')).toBe(true);
    end(button);
    expect(button.classList.contains('save-pulse')).toBe(false);
  });

  it('does not pulse for a button that arrives saved', () => {
    const { button } = setup(true);
    expect(button.classList.contains('save-pulse')).toBe(false);
  });

  it('pulses again for the next save, and not for an edit or a failure', () => {
    const { host, button } = setup(true);
    set(host, false); // an edit, or a save on its way
    expect(button.classList.contains('save-pulse')).toBe(false);
    set(host, false); // it failed: nothing to confirm
    expect(button.classList.contains('save-pulse')).toBe(false);
    set(host, true);
    expect(button.classList.contains('save-pulse')).toBe(true);
  });
});
