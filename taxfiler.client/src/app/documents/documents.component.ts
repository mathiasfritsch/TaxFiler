import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { ColDef } from 'ag-grid-community';
import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community';
import { AG_GRID_LOCALE_DE } from '@ag-grid-community/locale';
import { AgGridAngular } from 'ag-grid-angular';
import { Component, OnInit, ChangeDetectionStrategy, signal, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import {
  helixGridTheme,
  currencyFormatter,
  numberFormatter,
  numberCellStyle,
  cetDateFormatter,
} from '@gravionlabs/helix-ag-grid';

import { HxButton } from '@gravionlabs/helix-ui';
import { ButtonCellRendererComponent } from '../button-cell-renderer/button-cell-renderer.component';
import { ActionsCellRendererComponent } from '../actions-cell-renderer/actions-cell-renderer.component';
import { DocumentEditComponent } from '../document-edit/document-edit.component';
import { DocumentAddComponent } from '../document-add/document-add.component';
import { DocumentPreviewComponent } from '../document-preview/document-preview.component';
import { Document } from '../model/document';
import { SearchService } from '../search.service';

ModuleRegistry.registerModules([AllCommunityModule]);

@Component({
  selector: 'app-documents',
  templateUrl: './documents.component.html',
  styleUrls: ['./documents.component.css'],
  imports: [AgGridAngular, HxButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
})
export class DocumentsComponent implements OnInit {
  readonly documents = signal<Document[]>([]);
  readonly yearMonth = signal<string | null>(null);
  readonly isParsingAll = signal(false);
  readonly isFullView = signal(false);

  readonly theme = helixGridTheme;
  localeText = AG_GRID_LOCALE_DE;

  readonly searchService = inject(SearchService);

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
      headerName: 'Edit',
      cellRenderer: ButtonCellRendererComponent,
      cellRendererParams: {
        onClickCallback: (data: any) => this.openEditDialog(data),
        buttonText: 'Edit',
        enabled: true,
      },
      editable: false,
      maxWidth: 120,
    },
    {
      headerName: 'Parse',
      cellRenderer: ButtonCellRendererComponent,
      cellRendererParams: {
        onClickCallback: (data: any, button: any) => this.parseDocument(data, button),
        buttonText: 'Parse',
        enabled: true,
      },
      editable: false,
      maxWidth: 120,
    },
    {
      headerName: 'Preview',
      cellRenderer: ButtonCellRendererComponent,
      cellRendererParams: {
        onClickCallback: (data: any) => this.openPreviewDialog(data),
        buttonText: 'Preview',
        enabled: true,
      },
      editable: false,
      maxWidth: 120,
    },
    {
      headerName: 'Download',
      field: 'id',
      cellRenderer: (params: any) => {
        const link = document.createElement('a');
        link.href = `/api/documents/DownloadDocument/${params.value}`;
        link.textContent = 'Download';
        link.target = '_blank';
        return link;
      },
      editable: false,
      maxWidth: 120,
    },
    {
      headerName: 'Delete',
      cellRenderer: ButtonCellRendererComponent,
      cellRendererParams: {
        onClickCallback: (data: any, button: any) => this.deleteDocument(data, button),
        buttonText: 'Delete',
        enabled: true,
      },
      editable: false,
      maxWidth: 120,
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
    private dialog: MatDialog,
    private http: HttpClient,
    private route: ActivatedRoute,
    private router: Router,
  ) {}

  ngOnInit() {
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
      maxWidth: '90vw',
      data,
    });
    ref.afterClosed().subscribe(() => this.getDocuments());
  }

  openAddDialog(): void {
    const ref = this.dialog.open(DocumentAddComponent, {
      width: '50vw',
      maxWidth: '90vw',
    });
    ref.afterClosed().subscribe(added => {
      if (added) {
        this.getDocuments();
      }
    });
  }

  openPreviewDialog(data: any) {
    this.dialog.open(DocumentPreviewComponent, {
      width: '80vw',
      maxWidth: '95vw',
      height: '90vh',
      data: { id: data.id, name: data.name },
    });
  }

  parseDocument(document: Document, button: ButtonCellRendererComponent) {
    button.enabled = false;
    this.http.post<any>(`/api/documents/parse/${document.id}`, {}).subscribe({
      next: () => {
        button.enabled = true;
        this.getDocuments();
      },
      error: () => {
        button.enabled = true;
        this.getDocuments();
        alert('There was an error parsing the document');
      },
    });
  }

  synchronize() {
    this.http.post(`/api/documents/syncfiles/${this.yearMonth()}`, {}).subscribe({
      next: () => this.getDocuments(),
      error: error => console.error('There was an error!', error),
    });
  }

  parseAll() {
    const yearMonth = this.yearMonth();
    if (!yearMonth || this.isParsingAll()) {
      return;
    }

    this.isParsingAll.set(true);
    this.http.post(`/api/documents/parseall/${yearMonth}`, {}).subscribe({
      next: () => {
        this.isParsingAll.set(false);
        this.getDocuments();
      },
      error: () => {
        this.isParsingAll.set(false);
        this.getDocuments();
        alert('There was an error parsing the documents');
      },
    });
  }

  deleteDocument(document: Document, button: any) {
    button.enabled = false;
    this.http.delete<any>(`/api/documents/deleteDocument/${document.id}`, {}).subscribe({
      next: () => {
        button.enabled = true;
        this.getDocuments();
      },
      error: () => {
        button.enabled = true;
        alert('There was an error deleting the document');
      },
    });
  }

  switchMonth(offset: number) {
    const current = this.yearMonth();
    if (!current) {
      return;
    }
    const [year, month] = current.split('-').map(Number);
    const date = new Date(year, month - 1 + offset, 1);
    const newYearMonth = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
    this.router.navigate([`/documents/${newYearMonth}`]).then();
  }

  toggleView() {
    this.isFullView.update(v => !v);
  }
}
