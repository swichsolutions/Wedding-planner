import { afterEach, describe, expect, it, vi } from 'vitest';

import { focusFirstInvalid, refuse } from './forms';

/** A form as Angular leaves it after a refused submit: wrong fields carry `ng-invalid`. */
function form(html: string): HTMLElement {
  const host = document.createElement('div');
  host.innerHTML = html;
  document.body.appendChild(host);
  // the test DOM has no animations: count what would have moved
  for (const el of host.querySelectorAll<HTMLElement>('*')) el.animate = vi.fn() as never;
  return host;
}

function motion(reduce: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce && query.includes('reduce') }));
}

describe('a refused form', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('puts the cursor in the first wrong field and shakes every wrong one', () => {
    motion(false);
    const host = form(`
      <input id="ok" />
      <input id="a" class="ng-invalid" />
      <select id="b" class="ng-invalid"></select>
      <textarea id="c" class="ng-invalid"></textarea>`);

    focusFirstInvalid(host);

    expect(document.activeElement?.id).toBe('a');
    for (const id of ['a', 'b', 'c']) expect(host.querySelector<HTMLElement>('#' + id)!.animate).toHaveBeenCalledTimes(1);
    expect(host.querySelector<HTMLElement>('#ok')!.animate).not.toHaveBeenCalled();
  });

  it('shakes a tick box by its whole row', () => {
    motion(false);
    const host = form(`<label id="row"><input id="box" type="checkbox" class="ng-invalid" /><span>terms</span></label>`);

    focusFirstInvalid(host);

    expect(host.querySelector<HTMLElement>('#row')!.animate).toHaveBeenCalledTimes(1);
    expect(host.querySelector<HTMLElement>('#box')!.animate).not.toHaveBeenCalled();
  });

  it('still moves the cursor, and nothing else, with "reduce motion" on', () => {
    motion(true);
    const host = form(`<input id="a" class="ng-invalid" />`);

    focusFirstInvalid(host);

    expect(document.activeElement?.id).toBe('a');
    expect(host.querySelector<HTMLElement>('#a')!.animate).not.toHaveBeenCalled();
  });

  it('does nothing when every field is right', () => {
    motion(false);
    const host = form(`<input id="a" />`);
    expect(() => focusFirstInvalid(host)).not.toThrow();
    expect(document.activeElement).toBe(document.body);
  });

  it('survives a page that cannot animate or ask about motion (the server, an old browser)', () => {
    const host = document.createElement('div');
    host.innerHTML = `<input id="a" class="ng-invalid" />`;
    document.body.appendChild(host);
    vi.stubGlobal('matchMedia', undefined);
    expect(() => refuse(host.querySelectorAll<HTMLElement>('input'))).not.toThrow();
    motion(false);
    (host.querySelector('#a') as HTMLElement).animate = undefined as never;
    expect(() => focusFirstInvalid(host)).not.toThrow();
  });
});
