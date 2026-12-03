import { TestBed } from '@angular/core/testing';
import { LANGUAGE_STORAGE_KEY } from './language';
import { LanguageSwitcher, RELOAD_PAGE } from './language-switcher';

function openMenu(reload: () => void): HTMLButtonElement[] {
  TestBed.configureTestingModule({
    imports: [LanguageSwitcher],
    providers: [{ provide: RELOAD_PAGE, useValue: reload }],
  });
  const fixture = TestBed.createComponent(LanguageSwitcher);
  fixture.detectChanges();
  (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
  fixture.detectChanges();
  return Array.from(document.querySelectorAll<HTMLButtonElement>('[mat-menu-item]'));
}

describe('LanguageSwitcher', () => {
  afterEach(() => localStorage.removeItem(LANGUAGE_STORAGE_KEY));

  it('lists the languages under their own names and marks the active one', () => {
    const items = openMenu(vi.fn());

    expect(items.map((item) => item.textContent?.trim())).toEqual(['checkEnglish', 'Українська']);
    expect(items[0].getAttribute('aria-current')).toBe('true');
  });

  it('saves another language and reloads the page', () => {
    const reload = vi.fn();
    const [, ukrainian] = openMenu(reload);

    ukrainian.click();

    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('uk');
    expect(reload).toHaveBeenCalledOnce();
  });

  it('does nothing for the active language', () => {
    const reload = vi.fn();
    const [english] = openMenu(reload);

    english.click();

    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBeNull();
    expect(reload).not.toHaveBeenCalled();
  });
});
