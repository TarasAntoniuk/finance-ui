import {
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTabsModule } from '@angular/material/tabs';
import { Router } from '@angular/router';
import { SESSION_EXPIRED_MESSAGE, SESSION_EXPIRED_REASON } from '../../core/auth/auth-paths';
import { AuthResult, AuthService } from '../../core/auth/auth.service';
import { GoogleSignIn } from '../../core/auth/google-sign-in';
import { LanguageSwitcher } from '../../core/i18n/language-switcher';
import { TranslatePipe } from '../../core/i18n/translate';
import { DEFAULT_ROUTE } from '../../layout/navigation';
import {
  PASSWORD_HINT,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PASSWORD_PATTERN,
} from './password-rules';

const SIGN_IN_TAB = 0;

@Component({
  selector: 'app-login-page',
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatTabsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    LanguageSwitcher,
    TranslatePipe,
  ],
  templateUrl: './login-page.html',
  styleUrl: './login-page.scss',
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly googleSignIn = inject(GoogleSignIn);
  private readonly formBuilder = inject(NonNullableFormBuilder);
  private readonly googleButton = viewChild.required<ElementRef<HTMLElement>>('googleButton');

  /** Bound from the `reason` query parameter. */
  readonly reason = input<string>();

  protected readonly passwordHint = PASSWORD_HINT;
  protected readonly selectedTab = signal(SIGN_IN_TAB);
  protected readonly busy = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly notice = computed(() =>
    this.reason() === SESSION_EXPIRED_REASON ? SESSION_EXPIRED_MESSAGE : '',
  );

  protected readonly signInForm = this.formBuilder.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected readonly registerForm = this.formBuilder.group({
    email: ['', [Validators.required, Validators.email]],
    password: [
      '',
      [
        Validators.required,
        Validators.minLength(PASSWORD_MIN_LENGTH),
        Validators.maxLength(PASSWORD_MAX_LENGTH),
        Validators.pattern(PASSWORD_PATTERN),
      ],
    ],
  });

  constructor() {
    afterNextRender(() => {
      this.googleSignIn
        .renderButton(this.googleButton().nativeElement, (idToken) =>
          this.signInWithGoogle(idToken),
        )
        .catch((error: Error) => this.errorMessage.set(error.message));
    });
  }

  protected selectTab(index: number): void {
    this.selectedTab.set(index);
    this.errorMessage.set('');
  }

  protected signIn(): void {
    if (this.signInForm.invalid) {
      this.signInForm.markAllAsTouched();
      return;
    }
    const { email, password } = this.signInForm.getRawValue();
    void this.submit(() => this.auth.login(email.trim(), password));
  }

  protected register(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }
    const { email, password } = this.registerForm.getRawValue();
    void this.submit(() => this.auth.register(email.trim(), password));
  }

  private signInWithGoogle(idToken: string): void {
    void this.submit(() => this.auth.loginWithGoogle(idToken));
  }

  private async submit(action: () => Promise<AuthResult>): Promise<void> {
    this.busy.set(true);
    this.errorMessage.set('');
    const result = await action();
    this.busy.set(false);
    if (result.ok) {
      await this.router.navigateByUrl(DEFAULT_ROUTE);
      return;
    }
    this.errorMessage.set(result.message);
  }
}
