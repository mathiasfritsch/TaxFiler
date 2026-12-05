import { Component, OnInit, ChangeDetectionStrategy, signal, computed, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { ColDef, CellValueChangedEvent, CellClickedEvent } from 'ag-grid-community';
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community';
import { combineLatest, firstValueFrom, forkJoin } from 'rxjs';

import { AgGridAngular } from 'ag-grid-angular';
import { MatDialog } from '@angular/material/dialog';
import { AG_GRID_LOCALE_DE } from '@ag-grid-community/locale';
import { CurrencyPipe } from '@angular/common';
import {
  helixGridTheme,
  currencyFormatter,
  numberCellStyle,
} from '@gravionlabs/helix-ag-grid';

import { HxButton } from '@gravionlabs/helix-ui';
import { ActionsCellRendererComponent } from '../actions-cell-renderer/actions-cell-renderer.component';
import { TransactionEditComponent } from '../transaction-edit/transaction-edit.component';
import { Transaction } from '../model/transaction';
import { AutoAssignResult } from '../model/auto-assign-result';
import { AutoAssignResultDialogComponent } from '../auto-assign-result-dialog/auto-assign-result-dialog.component';
import { SearchService } from '../search.service';

ModuleRegistry.registerModules([AllCommunityModule]);

@Component({
  selector: 'app-transactions',
  templateUrl: './transactions.component.html',
  styleUrls: ['./transactions.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AgGridAngular,
    HxButton,
    CurrencyPipe,
  ]
})
export class TransactionsComponent implements OnInit {
  readonly transactions = signal<any[]>([]);
  readonly yearMonth = signal<string | null>(null);
  readonly accountId = signal<number | null>(null);
  readonly isAutoAssigning = signal(false);
  readonly isFullView = signal(false);
  readonly selectedTransactions = signal<any[]>([]);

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
  localeText = AG_GRID_LOCALE_DE;

  readonly searchService = inject(SearchService);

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
      headerCheckboxSelection: true,
      checkboxSelection: true,
      headerName: '',
      maxWidth: 50,
      minWidth: 50,
      sortable: false,
      filter: false,
      resizable: false,
      suppressHeaderMenuButton: true,
    },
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
      headerCheckboxSelection: true,
      checkboxSelection: true,
      headerName: '',
      maxWidth: 50,
      minWidth: 50,
      sortable: false,
      filter: false,
      resizable: false,
      suppressHeaderMenuButton: true,
    },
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
      field: 'isSalesTaxRelevant',
      headerName: 'Umsatzsteuerrelevant',
      editable: true,
      cellEditor: 'agCheckboxCellEditor',
    },
    {
      field: 'isIncomeTaxRelevant',
      headerName: 'Einkommenssteuerrelevant',
      editable: true,
      cellEditor: 'agCheckboxCellEditor',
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
    private router: Router,
    private dialog: MatDialog
  ) {}

  ngOnInit() {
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
      maxWidth: '90vw',
      data
    });
    ref.afterClosed().subscribe(() => this.getTransactions(this.yearMonth()));
  }

  switchMonth(offset: number) {
    const current = this.yearMonth();
    if (!current) {
      return;
    }
    const [year, month] = current.split('-').map(Number);
    const date = new Date(year, month - 1 + offset, 1);
    const newYearMonth = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
    const queryParams = this.accountId() ? { accountId: this.accountId() } : {};
    this.router.navigate([`/transactions/${newYearMonth}`], { queryParams }).then();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      const formData = new FormData();
      formData.append('file', file);

      const headers = new HttpHeaders();
      headers.append('Content-Type', 'multipart/form-data');

      this.http.post('/api/transactions/upload?', formData, { headers }).subscribe({
        next: () => this.getTransactions(this.yearMonth()),
        error: error => console.error('There was an error!', error)
      });
    }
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

  downloadReport() {
    let url = `/api/transactions/downloadExcel?yearMonth=${this.yearMonth()}`;
    if (this.accountId()) {
      url += `&accountId=${this.accountId()}`;
    }
    window.location.href = url;
  }

  onCellValueChanged(event: CellValueChangedEvent) {
    const transaction = event.data;
    this.http.post('/api/transactions/updateTransaction', { ...transaction }).subscribe({
      next: () => console.log('Transaction updated successfully'),
      error: () => this.getTransactions(this.yearMonth())
    });
  }

  onSelectionChanged(event: any) {
    this.selectedTransactions.set(event.api.getSelectedRows());
  }

  setSelectedTaxRelevance(field: 'isSalesTaxRelevant' | 'isIncomeTaxRelevant') {
    const selected = this.selectedTransactions();
    if (selected.length === 0) {
      return;
    }
    const updates = selected.map(row => {
      const updated = { ...row, [field]: true };
      return this.http.post('/api/transactions/updateTransaction', updated);
    });
    forkJoin(updates).subscribe({
      next: () => this.getTransactions(this.yearMonth()),
      error: () => this.getTransactions(this.yearMonth()),
    });
  }

  toggleView() {
    this.isFullView.update(v => !v);
  }

  async autoAssignDocuments(): Promise<void> {
    if (this.isAutoAssigning()) {
      return;
    }
    this.isAutoAssigning.set(true);
    try {
      const url = `/api/transactions/auto-assign?yearMonth=${this.yearMonth()}`;
      const result = await firstValueFrom(this.http.post<AutoAssignResult>(url, {}));
      if (result) {
        this.dialog.open(AutoAssignResultDialogComponent, { width: '500px', data: result });
      }
      this.getTransactions(this.yearMonth());
    } catch (error) {
      console.error('Error during auto-assignment:', error);
      alert('An error occurred during auto-assignment. Please try again.');
    } finally {
      this.isAutoAssigning.set(false);
    }
  }
}
