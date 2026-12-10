import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { ChipOption, FilterChip } from './filter-chip';

@Component({
  imports: [FilterChip],
  template: `
    <app-filter-chip name="region" label="მდებარეობა" anyLabel="მთელი საქართველო" [options]="options"
      [value]="value()" [prefixed]="prefixed()" (picked)="picked.push($event)" />
    <button type="button" id="elsewhere">სხვა</button>
  `,
})
class Host {
  readonly options: ChipOption[] = [
    { value: 'tbilisi', label: 'თბილისი' },
    { value: 'kakheti', label: 'კახეთი', short: 'კახ.' },
    { value: 'imereti', label: 'იმერეთი' },
  ];
  readonly value = signal<string | undefined>(undefined);
  readonly prefixed = signal(false);
  readonly picked: string[] = [];
}

describe('app-filter-chip', () => {
  async function make(value?: string) {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.value.set(value);
    await fixture.whenStable();
    const el: HTMLElement = fixture.nativeElement;
    return {
      fixture,
      host: fixture.componentInstance,
      chip: el.querySelector('app-filter-chip') as HTMLElement,
      button: el.querySelector('.fchip__btn') as HTMLButtonElement,
      text: () => el.querySelector('.fchip__text')!.textContent!.trim(),
      rows: () => [...el.querySelectorAll<HTMLElement>('.fchip__opt')],
    };
  }

  async function key(fixture: ComponentFixture<Host>, button: HTMLElement, name: string): Promise<KeyboardEvent> {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    button.dispatchEvent(event);
    await fixture.whenStable();
    return event;
  }

  it("says the filter's name until something is chosen, then the value", async () => {
    const { fixture, host, chip, button, text } = await make();
    expect(text()).toBe('მდებარეობა');
    expect(chip.classList.contains('is-used')).toBe(false);
    expect(button.getAttribute('aria-label')).toBe('მდებარეობა: მთელი საქართველო');

    host.value.set('tbilisi');
    await fixture.whenStable();
    expect(text()).toBe('თბილისი');
    expect(chip.classList.contains('is-used')).toBe(true);
    expect(button.getAttribute('aria-label')).toBe('მდებარეობა: თბილისი');

    // a row's short name is for the chip; the screen reader still hears the whole one
    host.value.set('kakheti');
    await fixture.whenStable();
    expect(text()).toBe('კახ.');
    expect(button.getAttribute('aria-label')).toBe('მდებარეობა: კახეთი');

    host.prefixed.set(true);
    await fixture.whenStable();
    expect(text()).toBe('მდებარეობა: კახ.');
  });

  it('treats a value its list does not have as nothing chosen', async () => {
    const { chip, text } = await make('mars');
    expect(text()).toBe('მდებარეობა');
    expect(chip.classList.contains('is-used')).toBe(false);
  });

  it('opens its list on a click: "any" first, the chosen row marked', async () => {
    const { fixture, button, rows } = await make('kakheti');
    expect(rows()).toEqual([]);
    expect(button.getAttribute('aria-expanded')).toBe('false');

    button.click();
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(rows().map((r) => r.textContent!.trim())).toEqual(['მთელი საქართველო', 'თბილისი', 'კახეთი', 'იმერეთი']);
    expect(rows().map((r) => r.getAttribute('aria-selected'))).toEqual(['false', 'false', 'true', 'false']);
    // the keyboard starts on the chosen row, and the button points at it
    expect(rows()[2].classList.contains('is-active')).toBe(true);
    expect(button.getAttribute('aria-activedescendant')).toBe(rows()[2].id);
    expect(button.getAttribute('aria-controls')).toBe(fixture.nativeElement.querySelector('.fchip__list').id);

    button.click();
    await fixture.whenStable();
    expect(rows()).toEqual([]);
  });

  it('gives the row clicked, and nothing for the row already chosen', async () => {
    const { fixture, host, button, rows } = await make('tbilisi');
    button.click();
    await fixture.whenStable();
    rows()[1].click(); // the one in use
    await fixture.whenStable();
    expect(host.picked).toEqual([]);
    expect(rows()).toEqual([]);

    button.click();
    await fixture.whenStable();
    rows()[3].click();
    await fixture.whenStable();
    expect(host.picked).toEqual(['imereti']);

    // "any" takes the filter off: an empty value
    button.click();
    await fixture.whenStable();
    rows()[0].click();
    await fixture.whenStable();
    expect(host.picked).toEqual(['imereti', '']);
  });

  it('works from the keyboard: arrows move, Enter chooses, Home and End jump', async () => {
    const { fixture, host, button, rows } = await make();
    const opened = await key(fixture, button, 'ArrowDown');
    expect(opened.defaultPrevented).toBe(true); // the page must not scroll
    expect(rows().length).toBe(4);
    expect(rows()[0].classList.contains('is-active')).toBe(true);

    await key(fixture, button, 'ArrowDown');
    await key(fixture, button, 'ArrowDown');
    expect(rows()[2].classList.contains('is-active')).toBe(true);
    await key(fixture, button, 'ArrowUp');
    expect(rows()[1].classList.contains('is-active')).toBe(true);
    await key(fixture, button, 'End');
    expect(rows()[3].classList.contains('is-active')).toBe(true);
    await key(fixture, button, 'ArrowDown'); // stays on the last row
    expect(rows()[3].classList.contains('is-active')).toBe(true);
    await key(fixture, button, 'Home');
    await key(fixture, button, 'ArrowDown');

    const enter = await key(fixture, button, 'Enter');
    expect(enter.defaultPrevented).toBe(true); // or the button's own click would open it again
    expect(host.picked).toEqual(['tbilisi']);
    expect(rows()).toEqual([]);

    // the space bar opens it as well
    await key(fixture, button, ' ');
    expect(rows().length).toBe(4);
  });

  it('closes without choosing on Escape, on Tab and on a press elsewhere', async () => {
    const { fixture, host, button, rows } = await make();
    for (const leave of ['Escape', 'Tab']) {
      button.click();
      await fixture.whenStable();
      expect(rows().length).toBe(4);
      await key(fixture, button, leave);
      expect(rows()).toEqual([]);
    }

    button.click();
    await fixture.whenStable();
    fixture.nativeElement.querySelector('#elsewhere').dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await fixture.whenStable();
    expect(rows()).toEqual([]);
    expect(host.picked).toEqual([]);

    // a press on the list itself is not "elsewhere", and must not take the keyboard off the button
    button.click();
    await fixture.whenStable();
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    rows()[1].dispatchEvent(new Event('pointerdown', { bubbles: true }));
    rows()[1].dispatchEvent(down);
    await fixture.whenStable();
    expect(down.defaultPrevented).toBe(true);
    expect(rows().length).toBe(4);
  });

  it('lets the mouse take the highlight only by moving', async () => {
    const { fixture, button, rows } = await make();
    await key(fixture, button, 'ArrowDown');
    await key(fixture, button, 'ArrowDown');
    expect(rows()[1].classList.contains('is-active')).toBe(true);

    const move = (row: HTMLElement, x: number) => row.dispatchEvent(new MouseEvent('mousemove', { screenX: x, screenY: 300, bubbles: true }));
    // the list opened under a mouse lying still: the browser reports it, the keyboard keeps its row
    move(rows()[3], 500);
    move(rows()[3], 500);
    await fixture.whenStable();
    expect(rows()[1].classList.contains('is-active')).toBe(true);

    move(rows()[3], 502);
    await fixture.whenStable();
    expect(rows()[3].classList.contains('is-active')).toBe(true);

    // the keyboard moves on; rows then slide under the mouse, which has not moved
    await key(fixture, button, 'Home');
    move(rows()[2], 502);
    await fixture.whenStable();
    expect(rows()[0].classList.contains('is-active')).toBe(true);

    move(rows()[2], 506);
    await fixture.whenStable();
    expect(rows()[2].classList.contains('is-active')).toBe(true);
  });

  it("gives the phone's own list the same rows, and its choice back", async () => {
    const { fixture, host } = await make('kakheti');
    const select: HTMLSelectElement = fixture.nativeElement.querySelector('.fchip__native');
    expect(select.getAttribute('aria-label')).toBe('მდებარეობა');
    expect([...select.options].map((o) => o.value)).toEqual(['', 'tbilisi', 'kakheti', 'imereti']);
    expect(select.value).toBe('kakheti');

    select.value = 'imereti';
    select.dispatchEvent(new Event('change'));
    expect(host.picked).toEqual(['imereti']);
  });
});
