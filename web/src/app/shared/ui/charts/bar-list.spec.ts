import { TestBed } from '@angular/core/testing';
import { BarList } from './bar-list';

describe('BarList', () => {
  it('sizes bars relative to the largest amount and labels each value', () => {
    TestBed.configureTestingModule({ imports: [BarList] });
    const fixture = TestBed.createComponent(BarList);
    fixture.componentRef.setInput('currency', 'EUR');
    fixture.componentRef.setInput('items', [
      { label: 'Supplier payment', amount: 2500 },
      { label: 'Rent', amount: 1500 },
    ]);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const bars = element.querySelectorAll<HTMLElement>('.row__bar');

    expect(bars[1].style.width).toBe('60%');
    expect(element.textContent).toContain('€2,500');
  });
});
