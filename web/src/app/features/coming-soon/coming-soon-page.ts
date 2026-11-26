import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-coming-soon-page',
  template: `
    <h1>{{ title }}</h1>
    <p>This page is being migrated from the previous interface.</p>
  `,
})
export class ComingSoonPage {
  protected readonly title = inject(ActivatedRoute).snapshot.title ?? '';
}
