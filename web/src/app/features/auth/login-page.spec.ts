import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AuthResult, AuthService } from '../../core/auth/auth.service';
import { GoogleSignIn } from '../../core/auth/google-sign-in';
import { LoginPage } from './login-page';

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let element: HTMLElement;
  const auth = {
    login: vi.fn<(email: string, password: string) => Promise<AuthResult>>(),
    register: vi.fn<(email: string, password: string) => Promise<AuthResult>>(),
    loginWithGoogle: vi.fn<(idToken: string) => Promise<AuthResult>>(),
  };
  const router = { navigateByUrl: vi.fn().mockResolvedValue(true) };

  beforeEach(async () => {
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
        { provide: GoogleSignIn, useValue: { renderButton: vi.fn().mockResolvedValue(undefined) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(LoginPage);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  function type(selector: string, value: string): void {
    const input = element.querySelector<HTMLInputElement>(selector);
    if (!input) {
      throw new Error(`No input for ${selector}`);
    }
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }

  async function submit(): Promise<void> {
    element.querySelector<HTMLFormElement>('form')?.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  it('does not call the API with an empty form', async () => {
    await submit();

    expect(auth.login).not.toHaveBeenCalled();
  });

  it('signs in and opens the dashboard', async () => {
    auth.login.mockResolvedValue({ ok: true });
    type('input[type=email]', ' user@example.com ');
    type('input[type=password]', 'secret');

    await submit();

    expect(auth.login).toHaveBeenCalledWith('user@example.com', 'secret');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/dashboard');
  });

  it('shows the error returned by the API', async () => {
    auth.login.mockResolvedValue({
      ok: false,
      message: 'Invalid email or password',
      fieldErrors: {},
    });
    type('input[type=email]', 'user@example.com');
    type('input[type=password]', 'wrong');

    await submit();

    expect(element.querySelector('[role=alert]')?.textContent).toContain(
      'Invalid email or password',
    );
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('explains why the user was sent back to login', async () => {
    fixture.componentRef.setInput('reason', 'session-expired');
    await fixture.whenStable();

    expect(element.querySelector('[role=status]')?.textContent).toContain('session has expired');
  });
});
