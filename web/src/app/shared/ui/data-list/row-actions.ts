import { Directive, TemplateRef, inject } from '@angular/core';

export interface RowActionsContext<T> {
  readonly $implicit: T;
}

/** Marks the template rendered as the actions cell of each row: `<ng-template appRowActions let-row>`. */
@Directive({ selector: 'ng-template[appRowActions]' })
export class RowActions<T> {
  readonly template = inject<TemplateRef<RowActionsContext<T>>>(TemplateRef);
}
