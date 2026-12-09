import { Component, computed, inject, input, model } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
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
 * Organization (administrators only: the reports cover one organization), warehouse, item,
 * supplier, the lot a report was opened for and the dimensions to group by.
 */
@Component({
  selector: 'app-stock-filters',
  imports: [
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatSelectModule,
    OrganizationFilter,
    TranslatePipe,
  ],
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
      @if (bySupplier()) {
        <mat-form-field appearance="outline" subscriptSizing="dynamic">
          <mat-label>{{ 'inventory.supplier' | translate }}</mat-label>
          <mat-select
            [value]="query().supplierId ?? all"
            (valueChange)="update({ supplierId: chosen($event) })"
          >
            <mat-option [value]="all">{{ 'inventory.allSuppliers' | translate }}</mat-option>
            @for (supplier of suppliers(); track supplier.id) {
              <mat-option [value]="supplier.id">{{ supplier.name }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      }
      @if (query().lotId !== null) {
        <mat-chip-set>
          <mat-chip (removed)="update({ lotId: null })">
            {{ 'inventory.lot' | translate }}: {{ lotLabel() ?? '#' + query().lotId }}
            <button matChipRemove [attr.aria-label]="'inventory.allLots' | translate">
              <mat-icon>cancel</mat-icon>
            </button>
          </mat-chip>
        </mat-chip-set>
      }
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
  /** False for views that cannot be narrowed to a supplier's lots. */
  readonly bySupplier = input(true);
  /** Names the chosen lot; without it the lot shows by its id. */
  readonly lotLabel = input<string | null>(null);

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
  private readonly counterparties = toSignal(this.referenceData.counterparties(), {
    initialValue: [],
  });
  protected readonly suppliers = computed(() =>
    this.counterparties().filter((counterparty) => counterparty.type !== 'CUSTOMER'),
  );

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
