import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { ActionRunner } from '../../core/errors/action-runner';
import { FileSaver } from '../../shared/download/file-saver';
import { CsvExportButton } from './csv-export-button';

describe('CsvExportButton', () => {
  const save = vi.fn();
  const report = vi.fn();

  function click(file: () => Observable<Blob>) {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      imports: [CsvExportButton],
      providers: [
        { provide: FileSaver, useValue: { save } },
        { provide: ActionRunner, useValue: { report } },
      ],
    });
    const fixture = TestBed.createComponent(CsvExportButton);
    fixture.componentRef.setInput('file', file);
    fixture.componentRef.setInput('fileName', 'stock.csv');
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector('button');
    expect(button?.textContent).toContain('CSV');
    button?.click();
  }

  it('saves the downloaded file under its name', () => {
    const content = new Blob(['a']);

    click(() => of(content));

    expect(save).toHaveBeenCalledWith(content, 'stock.csv');
    expect(report).not.toHaveBeenCalled();
  });

  it('reports a failed download', () => {
    const error = new Error('offline');

    click(() => throwError(() => error));

    expect(save).not.toHaveBeenCalled();
    expect(report).toHaveBeenCalledWith(error);
  });
});
