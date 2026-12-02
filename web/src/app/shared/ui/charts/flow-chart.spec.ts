import { TestBed } from '@angular/core/testing';
import { FlowChart } from './flow-chart';

describe('FlowChart', () => {
  function render() {
    TestBed.configureTestingModule({ imports: [FlowChart] });
    const fixture = TestBed.createComponent(FlowChart);
    fixture.componentRef.setInput('currency', 'EUR');
    fixture.componentRef.setInput('points', [
      { label: 'Oct', received: 12000, paid: 4538 },
      { label: 'Nov', received: 12000, paid: 0 },
    ]);
    fixture.detectChanges();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('scales bars against a rounded maximum', () => {
    const { element } = render();
    const bars = element.querySelectorAll<HTMLElement>('.bar--received');

    expect(bars[0].style.height).toBe('60%');
    expect(element.querySelector('.grid-line__label')?.textContent).toBe('20K');
  });

  it('shows both values for the hovered month', () => {
    const { fixture, element } = render();

    element.querySelectorAll('.column')[0].dispatchEvent(new Event('mouseenter'));
    fixture.detectChanges();

    expect(element.querySelector('.tooltip')?.textContent).toContain('Paid €4,538');
  });

  it('switches to a visible table', () => {
    const { fixture, element } = render();

    element.querySelector<HTMLButtonElement>('.view-toggle')?.click();
    fixture.detectChanges();

    expect(element.querySelector('.plot')).toBeNull();
    expect(element.querySelector('table')?.classList.contains('visually-hidden')).toBe(false);
  });
});
