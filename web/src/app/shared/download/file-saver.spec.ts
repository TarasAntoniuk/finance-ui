import { TestBed } from '@angular/core/testing';
import { FileSaver } from './file-saver';

describe('FileSaver', () => {
  it('clicks a temporary link to the file and frees it afterwards', () => {
    const createObjectURL = vi.fn(() => 'blob:report');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    const content = new Blob(['a,b'], { type: 'text/csv' });

    TestBed.inject(FileSaver).save(content, 'report.csv');

    const link = click.mock.contexts[0] as HTMLAnchorElement;
    expect(createObjectURL).toHaveBeenCalledWith(content);
    expect(link.download).toBe('report.csv');
    expect(link.getAttribute('href')).toBe('blob:report');
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:report');
    vi.unstubAllGlobals();
    click.mockRestore();
  });
});
