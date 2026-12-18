import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { ColDef, CellClickedEvent, CellContextMenuEvent, GetRowIdParams } from 'ag-grid-community';
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community';
import { combineLatest, Subscription } from 'rxjs';

import { AgGridAngular } from 'ag-grid-angular';
import { AG_GRID_LOCALE_DE } from '@ag-grid-community/locale';
import { CurrencyPipe } from '@angular/common';
import {
  helixGridTheme,
  currencyFormatter,
  numberCellStyle,
} from '@gravionlabs/helix-ag-grid';

import { HxButton, HxDialogService } from '@gravionlabs/helix-ui';
import { ActionsCellRendererComponent } from '../actions-cell-renderer/actions-cell-renderer.component';
import { TransactionEditComponent } from '../transaction-edit/transaction-edit.component';
import { TransactionAddComponent } from '../transaction-add/transaction-add.component';
import { AssignmentDetailsDialogComponent } from '../assignment-details-dialog/assignment-details-dialog.component';
import { Transaction } from '../model/transaction';
import { SearchService } from '../search.service';
import { GlobalActionsService } from '../global-actions.service';

ModuleRegistry.registerModules([AllCommunityModule]);

@Component({
  selector: 'app-transactions',
  templateUrl: './transactions.component.html',
  styleUrls: ['./transactions.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'closeContextMenu()',
    '(document:contextmenu)': 'closeContextMenu()',
    '(document:keydown.escape)': 'closeContextMenu()',
    '(window:resize)': 'closeContextMenu()',
  },
  imports: [
    AgGridAngular,
    HxButton,
    CurrencyPipe,
  ]
})
export class TransactionsComponent implements OnInit, OnDestroy {
  readonly transactions = signal<any[]>([]);
  readonly yearMonth = signal<string | null>(null);
  readonly accountId = signal<number | null>(null);
  readonly isFullView = signal(false);
  readonly contextMenu = signal<{ x: number; y: number; transaction: any } | null>(null);

  private refreshSubscription?: Subscription;

  readonly incomingSum = computed(() => {
    const rows = this.transactions().filter(t => t.isIncomeTaxRelevant && !t.isOutgoing);
    return {
      netAmount: rows.reduce((s, t) => s + (t.netAmount ?? 0), 0),
      grossAmount: rows.reduce((s, t) => s + (t.grossAmount ?? 0), 0),
      taxAmount: rows.reduce((s, t) => s + (t.taxAmount ?? 0), 0),
    };
  });

  readonly outgoingSum = computed(() => {
    const rows = this.transactions().filter(t => t.isIncomeTaxRelevant && t.isOutgoing);
    return {
      netAmount: rows.reduce((s, t) => s + (t.netAmount ?? 0), 0),
      grossAmount: rows.reduce((s, t) => s + (t.grossAmount ?? 0), 0),
      taxAmount: rows.reduce((s, t) => s + (t.taxAmount ?? 0), 0),
    };
  });

  readonly theme = helixGridTheme;
  readonly getRowId = (params: GetRowIdParams) => String(params.data.id);
  localeText = AG_GRID_LOCALE_DE;

  readonly searchService = inject(SearchService);
  private readonly actions = inject(GlobalActionsService);

  amountCellStyle = (params: any) => {
    const base = typeof numberCellStyle === 'function'
      ? (numberCellStyle as (p: any) => any)(params)
      : numberCellStyle;

    if (params.data?.isOutgoing === true) {
      return { ...(base ?? {}), color: 'var(--h-red-700)' };
    }
    if (params.data?.isOutgoing === false) {
      return { ...(base ?? {}), color: 'var(--h-green-700)' };
    }

    if (params.value > 0) {
      return { ...(base ?? {}), color: 'var(--h-green-700)' };
    }
    if (params.value < 0) {
      return { ...(base ?? {}), color: 'var(--h-red-700)' };
    }
    return base ?? null;
  };

  private readonly compactColDefs: ColDef[] = [
    {
      field: 'transactionDateTime',
      headerName: 'Datum',
      valueFormatter: params => params.value
        ? new Date(`${params.value}T00:00:00`).toLocaleDateString('de-DE')
        : '',
      maxWidth: 110,
    },
    {
      headerName: 'Betrag',
      cellRenderer: (params: any) => {
        const fmt = (val: number | null) =>
          val != null
            ? new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(val)
            : '–';
        const d = params.data;
        const color = d?.isOutgoing ? 'var(--h-red-700)' : 'var(--h-green-700)';
        return `<div class="betrag-cell" style="color:${color}">
          <span class="betrag-row"><span class="betrag-label">Brutto</span><span class="betrag-value">${fmt(d?.grossAmount)}</span></span>
          <span class="betrag-row"><span class="betrag-label">Netto</span><span class="betrag-value">${fmt(d?.netAmount)}</span></span>
          <span class="betrag-row"><span class="betrag-label">Steuer</span><span class="betrag-value">${fmt(d?.taxAmount)}</span></span>
        </div>`;
      },
      minWidth: 160,
      autoHeight: true,
    },
    {
      field: 'senderReceiver',
      headerName: 'Sender/Empfänger',
    },
    {
      field: 'transactionNote',
      headerName: 'Kommentar',
    },
    {
      field: 'categoryName',
      headerName: 'Kategorie',
    },
    {
      field: 'documentNames',
      headerName: 'Dokument',
      valueFormatter: (params: any) =>
        Array.isArray(params.value) ? params.value.join(', ') : (params.value ?? ''),
    },
    {
      headerName: 'Status',
      cellRenderer: (params: any) => {
        const taxMismatch = params.data?.isTaxMismatch;
        const salesTax = params.data?.isSalesTaxRelevant;
        const incomeTax = params.data?.isIncomeTaxRelevant;
        let badges = '';
        if (taxMismatch) {
          badges += `<span class="status-badge status-warn" title="Steuerfehler">⚠️ Steuerfehler</span>`;
        }
        if (salesTax) {
          badges += `<span class="status-badge status-ok" title="Umsatzsteuerrelevant">USt</span>`;
        }
        if (incomeTax) {
          badges += `<span class="status-badge status-ok" title="Einkommenssteuerrelevant">ESt</span>`;
        }
        return `<div class="status-cell">${badges || '–'}</div>`;
      },
      minWidth: 100,
      maxWidth: 140,
      autoHeight: true,
      onCellClicked: (params: CellClickedEvent) => {
        if (params.data?.isTaxMismatch === true) {
          const updatedTransaction = { ...params.data, isTaxMismatchConfirmed: true };
          this.http.post('/api/transactions/updateTransaction', updatedTransaction).subscribe({
            next: () => this.getTransactions(this.yearMonth()),
            error: () => this.getTransactions(this.yearMonth()),
          });
        }
      },
    },
    {
      headerName: 'Aktionen',
      cellRenderer: ActionsCellRendererComponent,
      cellRendererParams: {
        onEdit: (data: any) => this.openEditDialog(data),
        onDelete: (data: any, component: ActionsCellRendererComponent) => this.deleteTransaction(data, component),
      },
      editable: false,
      minWidth: 110,
      maxWidth: 140,
    },
  ];

  private readonly fullColDefs: ColDef[] = [
    {
      field: 'netAmount',
      headerName: 'Netto',
      valueFormatter: currencyFormatter('EUR', 'de-DE'),
      cellStyle: (params: any) => this.amountCellStyle(params),
    },
    {
      field: 'grossAmount',
      headerName: 'Brutto',
      valueFormatter: currencyFormatter('EUR', 'de-DE'),
      cellStyle: (params: any) => this.amountCellStyle(params),
    },
    {
      field: 'senderReceiver',
      headerName: 'Sender/Empfänger',
    },
    {
      field: 'transactionNote',
      headerName: 'Kommentar',
    },
    {
      field: 'accountName',
      headerName: 'Konto',
    },
    {
      field: 'categoryName',
      headerName: 'Kategorie',
    },
    {
      field: 'documentNames',
      headerName: 'Dokument',
      valueFormatter: (params: any) =>
        Array.isArray(params.value) ? params.value.join(', ') : (params.value ?? ''),
    },
    {
      field: 'taxAmount',
      headerName: 'Steuer',
      valueFormatter: currencyFormatter('EUR', 'de-DE'),
      cellStyle: (params: any) => this.amountCellStyle(params),
    },
    {
      field: 'isTaxMismatch',
      headerName: 'Steuerfehler',
      cellRenderer: (params: any) => (params.value === true ? '⚠️' : ''),
      cellStyle: (params: any) => {
        if (params.value === true) {
          return {
            backgroundColor: 'var(--h-red-100)',
            color: 'var(--h-red-700)',
            textAlign: 'center',
            fontSize: '20px',
            cursor: 'pointer'
          };
        }
        return null;
      },
      onCellClicked: (params: CellClickedEvent) => {
        if (params.value === true) {
          const updatedTransaction = {
            ...params.data,
            isTaxMismatchConfirmed: true
          };
          this.http.post('/api/transactions/updateTransaction', updatedTransaction).subscribe({
            next: () => this.getTransactions(this.yearMonth()),
            error: () => this.getTransactions(this.yearMonth())
          });
        }
      },
      maxWidth: 120
    },
    {
      field: 'transactionDateTime',
      headerName: 'Datum',
      valueFormatter: params => params.value
        ? new Date(`${params.value}T00:00:00`).toLocaleDateString('de-DE')
        : '',
    },
    {
      headerName: 'Aktionen',
      cellRenderer: ActionsCellRendererComponent,
      cellRendererParams: {
        onEdit: (data: any) => this.openEditDialog(data),
        onDelete: (data: any, component: ActionsCellRendererComponent) => this.deleteTransaction(data, component),
      },
      editable: false,
      minWidth: 110,
      maxWidth: 140
    }
  ];

  get colDefs(): ColDef[] {
    return this.isFullView() ? this.fullColDefs : this.compactColDefs;
  }

  defaultColDef = {
    flex: 1,
    filter: true,
    sortable: true,
    resizable: true
  };

  constructor(
    private http: HttpClient,
    private route: ActivatedRoute,
    private dialog: HxDialogService
  ) {}

  ngOnInit() {
    this.refreshSubscription = this.actions.transactionsRefresh$.subscribe(() =>
      this.getTransactions(this.yearMonth())
    );

    combineLatest([this.route.paramMap, this.route.queryParams]).subscribe(([params, queryParams]) => {
      const yearMonth = params.get('yearMonth');
      const transactionId = params.get('transactionId');
      const accountId = queryParams['accountId'] ? parseInt(queryParams['accountId'], 10) : null;
      this.yearMonth.set(yearMonth);
      this.accountId.set(accountId);
      if (yearMonth) {
        this.getTransactions(yearMonth);
      }
      if (transactionId) {
        this.http.get<any>(`/api/transactions/GetTransaction/${transactionId}`).subscribe({
          next: response => this.openEditDialog(response),
          error: error => console.error('Error fetching transaction for modal:', error),
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.refreshSubscription?.unsubscribe();
  }

  getTransactions(yearMonth: string | null) {
    if (!yearMonth) {
      return;
    }
    let url = `/api/transactions/gettransactions?yearMonth=${yearMonth}`;
    if (this.accountId()) {
      url += `&accountId=${this.accountId()}`;
    }
    this.http.get<any[]>(url).subscribe(rows => this.transactions.set(rows ?? []));
  }

  openEditDialog(data: any) {
    const ref = this.dialog.open(TransactionEditComponent, {
      width: '50vw',
      data
    });
    ref.closed.subscribe(() => this.getTransactions(this.yearMonth()));
  }

  openAddDialog(): void {
    const ref = this.dialog.open(TransactionAddComponent, {
      width: '50vw',
    });
    ref.closed.subscribe(added => {
      if (added) {
        this.getTransactions(this.yearMonth());
      }
    });
  }

  deleteTransaction(transaction: Transaction, component: ActionsCellRendererComponent) {
    this.http.delete(`/api/transactions/deleteTransaction/${transaction.id}`).subscribe({
      next: () => {
        component.deleteEnabled = true;
        this.getTransactions(this.yearMonth());
      },
      error: () => {
        component.deleteEnabled = true;
      }
    });
  }

  toggleView() {
    this.isFullView.update(v => !v);
  }

  onCellContextMenu(event: CellContextMenuEvent): void {
    // AG Grid delivers this event asynchronously, so the browser's own menu is
    // suppressed via [preventDefaultOnContextMenu] on the grid, not here.
    const transaction = event.data;
    if (!transaction) {
      return;
    }

    const mouseEvent = event.event;
    const { x, y } = this.contextMenuPosition(mouseEvent);
    this.contextMenu.set({ x, y, transaction });
  }

  private contextMenuPosition(event: Event | null | undefined): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (event instanceof MouseEvent) {
      x = event.clientX;
      y = event.clientY;
    } else if (typeof TouchEvent !== 'undefined' && event instanceof TouchEvent && event.touches.length > 0) {
      x = event.touches[0].clientX;
      y = event.touches[0].clientY;
    }
    // Keep the menu inside the viewport near the right/bottom edge.
    const menuWidth = 200;
    const menuHeight = 130;
    return {
      x: Math.max(0, Math.min(x, window.innerWidth - menuWidth)),
      y: Math.max(0, Math.min(y, window.innerHeight - menuHeight)),
    };
  }

  closeContextMenu(): void {
    this.contextMenu.set(null);
  }

  openAssignmentDetails(transaction: any): void {
    this.closeContextMenu();
    this.dialog.open(AssignmentDetailsDialogComponent, { width: '60vw', data: transaction });
  }

  setTaxRelevance(transaction: any, field: 'isSalesTaxRelevant' | 'isIncomeTaxRelevant', value: boolean): void {
    this.closeContextMenu();
    const updated = { ...transaction, [field]: value };
    this.http.post('/api/transactions/updateTransaction', updated).subscribe({
      // Replace only the changed row; with getRowId the grid updates it in place.
      next: () => this.transactions.update(rows => rows.map(r => r.id === updated.id ? updated : r)),
      error: () => this.getTransactions(this.yearMonth()),
    });
  }
}
