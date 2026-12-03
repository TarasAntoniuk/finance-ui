import { DOCUMENT } from '@angular/common';
import { Component, InjectionToken, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { ACTIVE_LANGUAGE, LANGUAGE_STORAGE_KEY, LANGUAGES, Language } from './language';
import { TranslatePipe, translate } from './translate';

export const RELOAD_PAGE = new InjectionToken<() => void>('RELOAD_PAGE', {
  factory: () => {
    const location = inject(DOCUMENT).location;
    return () => location.reload();
  },
});

/** Saves the chosen language and reloads, so every text and number format follows it. */
@Component({
  selector: 'app-language-switcher',
  imports: [MatButtonModule, MatIconModule, MatMenuModule, TranslatePipe],
  template: `
    <button
      mat-icon-button
      [attr.aria-label]="'language.choose' | translate"
      [matMenuTriggerFor]="languageMenu"
    >
      <mat-icon>translate</mat-icon>
    </button>
    <mat-menu #languageMenu="matMenu" xPosition="before">
      @for (option of options; track option.language) {
        <button
          mat-menu-item
          [attr.lang]="option.language"
          [attr.aria-current]="option.language === activeLanguage"
          (click)="choose(option.language)"
        >
          <mat-icon>{{ option.language === activeLanguage ? 'check' : '' }}</mat-icon>
          <span>{{ option.label }}</span>
        </button>
      }
    </mat-menu>
  `,
})
export class LanguageSwitcher {
  private readonly reloadPage = inject(RELOAD_PAGE);

  protected readonly options = LANGUAGES.map((language) => ({
    language,
    label: translate(`language.${language}`),
  }));
  protected readonly activeLanguage = ACTIVE_LANGUAGE;

  protected choose(language: Language): void {
    if (language === this.activeLanguage) {
      return;
    }
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      return;
    }
    this.reloadPage();
  }
}
