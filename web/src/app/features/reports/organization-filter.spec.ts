import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ReferenceDataApi } from '../reference-data/reference-data.api';
import { OrganizationFilter } from './organization-filter';

describe('OrganizationFilter', () => {
  function render() {
    TestBed.configureTestingModule({
      imports: [OrganizationFilter],
      providers: [{ provide: ReferenceDataApi, useValue: { organizations: () => of([]) } }],
    });
    const fixture = TestBed.createComponent(OrganizationFilter);
    fixture.detectChanges();
    return fixture;
  }

  it('shows "All organizations" as the selected choice for null', async () => {
    const fixture = render();
    await fixture.whenStable();
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('All organizations');
  });

  it('leaves out "All organizations" for one-organization reports', async () => {
    const fixture = render();
    fixture.componentRef.setInput('allowAll', false);
    fixture.componentInstance.organizationId.set(2);
    fixture.detectChanges();
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('All organizations');
  });

  it('maps the "all" choice back to null', () => {
    const fixture = render();
    const filter = fixture.componentInstance as unknown as { choose(value: number): void };

    filter.choose(2);
    expect(fixture.componentInstance.organizationId()).toBe(2);
    filter.choose(-1);
    expect(fixture.componentInstance.organizationId()).toBeNull();
  });
});
