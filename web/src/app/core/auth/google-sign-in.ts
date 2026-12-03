import { DOCUMENT, Injectable, inject } from '@angular/core';
import { ACTIVE_LANGUAGE } from '../i18n/language';
import { translate } from '../i18n/translate';

export const GOOGLE_CLIENT_ID =
  '849016863825-97v6tb10ppmkr1d308m0mssah1ohru65.apps.googleusercontent.com';
const SCRIPT_URL = 'https://accounts.google.com/gsi/client?hl=en';
const MIN_BUTTON_WIDTH = 200;
const MAX_BUTTON_WIDTH = 400;

type CredentialHandler = (idToken: string) => void;

/** Loads Google Identity Services once and renders its "Sign in with Google" button. */
@Injectable({ providedIn: 'root' })
export class GoogleSignIn {
  private readonly document = inject(DOCUMENT);
  private scriptLoading: Promise<void> | null = null;
  private initialized = false;
  private onCredential: CredentialHandler = () => undefined;

  async renderButton(container: HTMLElement, onCredential: CredentialHandler): Promise<void> {
    await this.loadScript();
    this.onCredential = onCredential;
    if (!this.initialized) {
      google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response) => this.onCredential(response.credential),
      });
      this.initialized = true;
    }
    google.accounts.id.renderButton(container, {
      theme: 'outline',
      size: 'large',
      type: 'standard',
      text: 'signin_with',
      locale: ACTIVE_LANGUAGE,
      width: buttonWidth(container),
    });
  }

  private loadScript(): Promise<void> {
    this.scriptLoading ??= new Promise<void>((resolve, reject) => {
      const script = this.document.createElement('script');
      script.src = SCRIPT_URL;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        this.scriptLoading = null;
        reject(new Error(translate('auth.googleUnavailable')));
      };
      this.document.head.appendChild(script);
    });
    return this.scriptLoading;
  }
}

function buttonWidth(container: HTMLElement): number {
  return Math.max(MIN_BUTTON_WIDTH, Math.min(container.clientWidth, MAX_BUTTON_WIDTH));
}
