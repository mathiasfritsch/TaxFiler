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
import { DocumentEditComponent } from '../document-edit/document-edit.component';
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

  readonly theme = helixGridTheme;
  localeText = AG_GRID_LOCALE_DE;

  readonly searchService = inject(SearchService);

  colDefs: ColDef[] = [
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
}
