import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { Viewport } from '../core/layout/viewport';
import { NAVIGATION } from './navigation';

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  private readonly auth = inject(AuthService);

  protected readonly user = this.auth.currentUser;
  protected readonly navigation = computed(() =>
    NAVIGATION.filter((group) => !group.adminOnly || this.auth.isAdmin()),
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
