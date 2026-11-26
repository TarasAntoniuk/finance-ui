import { MatDialogConfig } from '@angular/material/dialog';

const FORM_DIALOG_WIDTH = '720px';
const FULL_WIDTH = '100vw';
const FULL_HEIGHT = '100dvh';

/** Full screen on phones, a centred card on wider screens; focus stays off inputs so no keyboard pops up. */
export function formDialogSize(isHandset: boolean): MatDialogConfig {
  const size: MatDialogConfig = isHandset
    ? {
        width: FULL_WIDTH,
        maxWidth: FULL_WIDTH,
        height: FULL_HEIGHT,
        maxHeight: FULL_HEIGHT,
        panelClass: 'dialog--fullscreen',
      }
    : { width: FORM_DIALOG_WIDTH, maxWidth: '95vw' };
  return { ...size, autoFocus: 'dialog' };
}
