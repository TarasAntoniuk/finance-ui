import { Component, computed, inject, input, model } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { AuthService } from '../../core/auth/auth.service';
import { TranslatePipe } from '../../core/i18n/translate';
import { ReferenceDataApi } from '../reference-data/reference-data.api';
import { OrganizationFilter } from '../reports/organization-filter';
import { STOCK_DIMENSIONS, nextGroupBy } from './stock-columns';
import { StockDimension, StockQuery } from './stock.api';

/** mat-select cannot show `null` as selected, so "all" has its own value. */
const ALL = -1;

/**
 * Organization (administrators only: the reports cover one organization), warehouse, item and the
 * dimensions to group by.
 */
@Component({
  selector: 'app-stock-filters',
  imports: [MatChipsModule, MatFormFieldModule, MatSelectModule, OrganizationFilter, TranslatePipe],
  template: `
    <div class="toolbar-row">
      <ng-content />
      @if (isAdmin()) {
        <app-organization-filter
          [allowAll]="false"
          [organizationId]="query().organizationId"
          (organizationIdChange)="chooseOrganization($event)"
        />
      }
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'inventory.warehouse' | translate }}</mat-label>
        <mat-select
          [value]="query().warehouseId ?? all"
          (valueChange)="update({ warehouseId: chosen($event) })"
        >
          <mat-option [value]="all">{{ 'inventory.allWarehouses' | translate }}</mat-option>
          @for (warehouse of warehouses(); track warehouse.id) {
            <mat-option [value]="warehouse.id"
              >{{ warehouse.code }} · {{ warehouse.name }}</mat-option
            >
          }
        </mat-select>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'inventory.item' | translate }}</mat-label>
        <mat-select
          [value]="query().itemId ?? all"
          (valueChange)="update({ itemId: chosen($event) })"
        >
          <mat-option [value]="all">{{ 'inventory.allItems' | translate }}</mat-option>
          @for (item of goods(); track item.id) {
            <mat-option [value]="item.id">{{ item.code }} · {{ item.name }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
    </div>
    @if (groupable()) {
      <div class="group-by">
        <span class="group-by__label" aria-hidden="true">{{
          'inventory.groupBy' | translate
        }}</span>
        <mat-chip-listbox
          multiple
          [attr.aria-label]="'inventory.groupBy' | translate"
          [value]="query().groupBy"
          (change)="chooseGroupBy($event.value)"
        >
          @for (dimension of dimensions; track dimension.value) {
            <mat-chip-option [value]="dimension.value">{{ dimension.label }}</mat-chip-option>
          }
        </mat-chip-listbox>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
      margin-bottom: 8px;
    }
    .group-by {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
    }
    .group-by__label {
      margin-right: 8px;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-label-large);
    }
  `,
})
export class StockFilters {
  readonly query = model.required<StockQuery>();
  /** False for views that are always by warehouse and item. */
  readonly groupable = input(true);

  private readonly referenceData = inject(ReferenceDataApi);

  protected readonly all = ALL;
  protected readonly dimensions = STOCK_DIMENSIONS;
  protected readonly isAdmin = inject(AuthService).isAdmin;

  private readonly allWarehouses = toSignal(this.referenceData.warehouses(), { initialValue: [] });
  /** Administrators see every organization's warehouses; only the chosen one's apply. */
  protected readonly warehouses = computed(() => {
    const organizationId = this.query().organizationId;
    return this.allWarehouses().filter(
      (warehouse) =>
        !this.isAdmin() || organizationId === null || warehouse.organizationId === organizationId,
    );
  });
  private readonly items = toSignal(this.referenceData.items(), { initialValue: [] });
  protected readonly goods = computed(() => this.items().filter((item) => item.type === 'GOODS'));

  protected chosen(value: number): number | null {
    return value === ALL ? null : value;
  }

  protected update(change: Partial<StockQuery>): void {
    this.query.update((query) => ({ ...query, ...change }));
  }

  /** A warehouse belongs to one organization, so it is cleared with a new organization. */
  protected chooseOrganization(organizationId: number | null): void {
    this.update({ organizationId, warehouseId: null });
  }

  /** Always a new list, so the chips are set again even when a change is refused. */
  protected chooseGroupBy(chosen: readonly StockDimension[]): void {
    this.update({ groupBy: [...nextGroupBy(this.query().groupBy, chosen)] });
  }
}
