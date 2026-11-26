import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { ComingSoonPage } from './coming-soon-page';

describe('ComingSoonPage', () => {
  it('shows the route title as the heading', () => {
    TestBed.configureTestingModule({
      imports: [ComingSoonPage],
      providers: [{ provide: ActivatedRoute, useValue: { snapshot: { title: 'Payments' } } }],
    });
    const fixture = TestBed.createComponent(ComingSoonPage);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toBe(
      'Payments',
    );
  });
});
