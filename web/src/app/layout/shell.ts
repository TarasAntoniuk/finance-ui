import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { LanguageSwitcher } from '../core/i18n/language-switcher';
import { TranslatePipe } from '../core/i18n/translate';
import { Viewport } from '../core/layout/viewport';
import { NavTree } from './nav-tree';
import { NAVIGATION, visibleNavigation } from './navigation';
import { ROLE_LABELS } from '../core/auth/current-user';

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    NavTree,
    MatSidenavModule,
    MatToolbarModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    LanguageSwitcher,
    TranslatePipe,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  private readonly auth = inject(AuthService);

  protected readonly user = this.auth.currentUser;
  protected readonly roleLabels = ROLE_LABELS;
  protected readonly navigation = computed(() =>
    visibleNavigation(NAVIGATION, this.auth.isAdmin()),
  );
  protected readonly isHandset = inject(Viewport).isHandset;

  protected closeOnHandset(drawer: MatSidenav): void {
    if (this.isHandset()) {
      drawer.close();
    }
  }

  protected logout(): void {
    void this.auth.logout();
  }
}
