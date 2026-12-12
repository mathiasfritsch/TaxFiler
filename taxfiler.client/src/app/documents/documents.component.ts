import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { ColDef } from 'ag-grid-community';
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community';
import { AG_GRID_LOCALE_DE } from '@ag-grid-community/locale';
import { AgGridAngular } from 'ag-grid-angular';
import { Component, OnInit, OnDestroy, ChangeDetectionStrategy, signal, inject } from '@angular/core';
import { Subscription } from 'rxjs';
import {
  helixGridTheme,
  currencyFormatter,
  numberFormatter,
  numberCellStyle,
  cetDateFormatter,
} from '@gravionlabs/helix-ag-grid';

import { HxButton, HxDialogService } from '@gravionlabs/helix-ui';
import { ActionsCellRendererComponent } from '../actions-cell-renderer/actions-cell-renderer.component';
import { DocumentEditComponent } from '../document-edit/document-edit.component';
import { DocumentAddComponent } from '../document-add/document-add.component';
import { DocumentPreviewComponent } from '../document-preview/document-preview.component';
import { Document } from '../model/document';
import { SearchService } from '../search.service';
import { GlobalActionsService } from '../global-actions.service';

ModuleRegistry.registerModules([AllCommunityModule]);

@Component({
  selector: 'app-documents',
  templateUrl: './documents.component.html',
  styleUrls: ['./documents.component.css'],
  imports: [AgGridAngular, HxButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
})
export class DocumentsComponent implements OnInit, OnDestroy {
  readonly documents = signal<Document[]>([]);
  readonly yearMonth = signal<string | null>(null);
  readonly isFullView = signal(false);

  private refreshSubscription?: Subscription;

  readonly theme = helixGridTheme;
  localeText = AG_GRID_LOCALE_DE;

  readonly searchService = inject(SearchService);
  private readonly actions = inject(GlobalActionsService);

  private readonly compactColDefs: ColDef[] = [
    {
      field: 'name',
      headerName: 'Name',
      filter: true,
      minWidth: 160,
    },
    {
      headerName: 'Betrag',
      cellRenderer: (params: any) => {
        const fmt = (val: number | null) =>
          val != null ? new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(val) : '–';
        const fmtPct = (val: number | null) =>
          val != null ? `${val}%` : '–';
        const d = params.data;
        return `<div class="betrag-cell">
          <span class="betrag-row"><span class="betrag-label">Brutto</span><span class="betrag-value">${fmt(d?.total)}</span></span>
          <span class="betrag-row"><span class="betrag-label">Netto</span><span class="betrag-value">${fmt(d?.subTotal)}</span></span>
          <span class="betrag-row"><span class="betrag-label">Steuer</span><span class="betrag-value">${fmt(d?.taxAmount)} (${fmtPct(d?.taxRate)})</span></span>
          ${d?.skonto != null ? `<span class="betrag-row"><span class="betrag-label">Skonto</span><span class="betrag-value">${fmt(d?.skonto)}</span></span>` : ''}
        </div>`;
      },
      minWidth: 190,
      autoHeight: true,
      wrapText: true,
    },
    {
      field: 'invoiceDate',
      headerName: 'Rechnungsdatum',
      filter: true,
      valueFormatter: cetDateFormatter,
      minWidth: 140,
    },
    {
      field: 'invoiceNumber',
      headerName: 'Rechnungsnummer',
      minWidth: 140,
    },
    {
      headerName: 'Status',
      cellRenderer: (params: any) => {
        const parsed = params.data?.parsed;
        const unconnected = params.data?.unconnected;
        const parsedIcon = parsed
          ? `<span class="status-badge status-ok" title="Geparst"><i class="pi pi-check-circle"></i> Geparst</span>`
          : `<span class="status-badge status-warn" title="Nicht geparst"><i class="pi pi-clock"></i> Ausstehend</span>`;
        const connectedIcon = unconnected
          ? `<span class="status-badge status-warn" title="Nicht verknüpft"><i class="pi pi-link"></i> Offen</span>`
          : `<span class="status-badge status-ok" title="Verknüpft"><i class="pi pi-check-circle"></i> Verknüpft</span>`;
        return `<div class="status-cell">${parsedIcon}${connectedIcon}</div>`;
      },
      minWidth: 140,
      autoHeight: true,
      wrapText: true,
    },
    {
      headerName: 'Transaktionen',
      field: 'transactionIds',
      cellRenderer: (params: any) => {
        const ids: number[] = Array.isArray(params.value) ? params.value : [];
        const ym = params.colDef?.cellRendererParams?.yearMonth ?? '';
        if (ids.length === 0) {
          return '<span class="no-transaction">–</span>';
        }
        return ids
          .map(id => `<a href="/transactions/${ym}/${id}" class="transaction-link" title="Transaktion ${id}">${id}</a>`)
          .join(', ');
      },
      cellRendererParams: { yearMonth: null as string | null },
      minWidth: 130,
    },
    {
      headerName: 'Aktionen',
      cellRenderer: ActionsCellRendererComponent,
      cellRendererParams: {
        onEdit: (data: any) => this.openEditDialog(data),
        onParse: (data: any, comp: any) => this.parseDocument(data, comp),
        onPreview: (data: any) => this.openPreviewDialog(data),
        downloadUrl: (id: number) => `/api/documents/DownloadDocument/${id}`,
        onDelete: (data: any, comp: any) => this.deleteDocument(data, comp),
      },
      editable: false,
      minWidth: 170,
      maxWidth: 200,
    },
  ];

  private readonly fullColDefs: ColDef[] = [
    {
      field: 'name',
      headerName: 'Name',
      filter: true,
    },
    {
      field: 'total',
      headerName: 'Brutto',
      valueFormatter: currencyFormatter('EUR', 'de-DE'),
      cellStyle: numberCellStyle,
    },
    {
      field: 'subTotal',
      headerName: 'Netto',
      valueFormatter: currencyFormatter('EUR', 'de-DE'),
      cellStyle: numberCellStyle,
    },
    {
      field: 'taxAmount',
      headerName: 'Steuerbetrag',
      valueFormatter: currencyFormatter('EUR', 'de-DE'),
      cellStyle: numberCellStyle,
    },
    {
      field: 'taxRate',
      headerName: 'Steuersatz',
      valueFormatter: numberFormatter,
      cellStyle: numberCellStyle,
    },
    {
      field: 'skonto',
      headerName: 'Skonto',
      valueFormatter: currencyFormatter('EUR', 'de-DE'),
      cellStyle: numberCellStyle,
    },
    {
      field: 'invoiceDate',
      headerName: 'Rechnungsdatum',
      filter: true,
      valueFormatter: cetDateFormatter,
    },
    {
      field: 'invoiceNumber',
      headerName: 'Rechnungsnummer',
    },
    { field: 'parsed', headerName: 'Parsed', filter: true },
    { field: 'unconnected', headerName: 'Unconnected', filter: true },
    {
      field: 'transactionIds',
      headerName: 'Transaktionen',
      valueFormatter: (params: any) =>
        Array.isArray(params.value) ? params.value.join(', ') : '',
    },
    {
      headerName: 'Aktionen',
      cellRenderer: ActionsCellRendererComponent,
      cellRendererParams: {
        onEdit: (data: any) => this.openEditDialog(data),
        onParse: (data: any, comp: any) => this.parseDocument(data, comp),
        onPreview: (data: any) => this.openPreviewDialog(data),
        downloadUrl: (id: number) => `/api/documents/DownloadDocument/${id}`,
        onDelete: (data: any, comp: any) => this.deleteDocument(data, comp),
      },
      editable: false,
      minWidth: 170,
      maxWidth: 200,
    },
  ];

  get colDefs(): ColDef[] {
    return this.isFullView() ? this.fullColDefs : this.compactColDefs;
  }

  defaultColDef = {
    flex: 1,
    filter: true,
    sortable: true,
    resizable: true,
  };

  constructor(
    private dialog: HxDialogService,
    private http: HttpClient,
    private route: ActivatedRoute,
  ) {}

  ngOnInit() {
    this.refreshSubscription = this.actions.documentsRefresh$.subscribe(() =>
      this.getDocuments()
    );

    this.route.paramMap.subscribe(params => {
      this.yearMonth.set(params.get('yearMonth'));
      // Keep the transaction-link column in compact view in sync with the current yearMonth
      const transactionCol = this.compactColDefs.find(c => c.headerName === 'Transaktionen');
      if (transactionCol) {
        transactionCol.cellRendererParams = { yearMonth: this.yearMonth() };
      }
      const documentId = params.get('documentId');
      this.getDocuments();

      if (documentId) {
        this.http.get<any>(`/api/documents/getdocument/${documentId}`).subscribe({
          next: response => {
            const document = response.value || response;
            this.openEditDialog(document);
          },
          error: error => console.error('Error fetching document for modal:', error),
        });
      }
    });
  }

  ngOnDestroy(): void {
    this.refreshSubscription?.unsubscribe();
  }

  getDocuments() {
    let url = `/api/documents/getdocuments`;
    if (this.yearMonth()) {
      url += `?yearMonth=${this.yearMonth()}`;
    }
    this.http.get<Document[]>(url).subscribe(docs => this.documents.set(docs ?? []));
  }

  openEditDialog(data: any) {
    const ref = this.dialog.open(DocumentEditComponent, {
      width: '50vw',
      data,
    });
    ref.closed.subscribe(() => this.getDocuments());
  }

  openAddDialog(): void {
    const ref = this.dialog.open(DocumentAddComponent, {
      width: '50vw',
    });
    ref.closed.subscribe(added => {
      if (added) {
        this.getDocuments();
      }
    });
  }

  openPreviewDialog(data: any) {
    this.dialog.open(DocumentPreviewComponent, {
      width: '80vw',
      height: 'calc(100vh - 2rem)',
      data: { id: data.id, name: data.name },
    });
  }

  parseDocument(document: Document, component: ActionsCellRendererComponent) {
    this.http.post<any>(`/api/documents/parse/${document.id}`, {}).subscribe({
      next: () => {
        component.parseEnabled = true;
        this.getDocuments();
      },
      error: () => {
        component.parseEnabled = true;
        this.getDocuments();
        alert('There was an error parsing the document');
      },
    });
  }

  deleteDocument(document: Document, component: ActionsCellRendererComponent) {
    this.http.delete<any>(`/api/documents/deleteDocument/${document.id}`, {}).subscribe({
      next: () => {
        component.deleteEnabled = true;
        this.getDocuments();
      },
      error: () => {
        component.deleteEnabled = true;
        alert('There was an error deleting the document');
      },
    });
  }

  toggleView() {
    this.isFullView.update(v => !v);
  }
}
