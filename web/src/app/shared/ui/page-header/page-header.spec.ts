import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Viewport } from '../../../core/layout/viewport';
import { PageHeader } from './page-header';

function render(isHandset: boolean, createLabel: string): HTMLElement {
  TestBed.configureTestingModule({
    imports: [PageHeader],
    providers: [{ provide: Viewport, useValue: { isHandset: signal(isHandset) } }],
  });
  const fixture = TestBed.createComponent(PageHeader);
  fixture.componentRef.setInput('title', 'Counterparties');
  fixture.componentRef.setInput('createLabel', createLabel);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('PageHeader', () => {
  it('shows a labelled button on wide screens', () => {
    const element = render(false, 'New counterparty');

    expect(element.querySelector('h1')?.textContent).toBe('Counterparties');
    expect(element.querySelector('button')?.textContent).toContain('New counterparty');
    expect(element.querySelector('.fab')).toBeNull();
  });

  it('shows a floating button on phones', () => {
    expect(render(true, 'New counterparty').querySelector('.fab')).not.toBeNull();
  });

  it('hides the action without a label', () => {
    expect(render(false, '').querySelector('button')).toBeNull();
  });
});
