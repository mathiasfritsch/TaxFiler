import { Component, OnInit, ChangeDetectionStrategy, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AgGridAngular } from 'ag-grid-angular';
import { ColDef, AllCommunityModule, ModuleRegistry, CellClickedEvent } from 'ag-grid-community';
import { AG_GRID_LOCALE_DE } from '@ag-grid-community/locale';
import { helixGridTheme } from '@gravionlabs/helix-ag-grid';
import { MatDialog } from '@angular/material/dialog';
import { HxButton } from '@gravionlabs/helix-ui';
import { ButtonCellRendererComponent } from '../button-cell-renderer/button-cell-renderer.component';
import { KnownBusiness, OPERATION_TYPE_LABELS } from '../model/known-business';
import { KnownBusinessEditComponent } from '../known-business-edit/known-business-edit.component';
import { SearchService } from '../search.service';

ModuleRegistry.registerModules([AllCommunityModule]);

@Component({
  selector: 'app-known-businesses',
  standalone: true,
  imports: [AgGridAngular, HxButton],
  templateUrl: './known-businesses.component.html',
  styleUrls: ['./known-businesses.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class KnownBusinessesComponent implements OnInit {
  readonly businesses = signal<KnownBusiness[]>([]);
  readonly theme = helixGridTheme;
  readonly localeText = AG_GRID_LOCALE_DE;
  readonly searchService = inject(SearchService);

  colDefs: ColDef[] = [
    { field: 'id', headerName: 'ID', width: 80 },
    { field: 'name', headerName: 'Name', flex: 1 },
    {
      field: 'transactionSenderFilter',
      headerName: 'Sender (enthält)',
      flex: 1,
      valueFormatter: (p: any) => p.value ?? ''
    },
    {
      field: 'transactionCommentFilter',
      headerName: 'Kommentar (enthält)',
      flex: 1,
      valueFormatter: (p: any) => p.value ?? ''
    },
    {
      field: 'documentNameFilter',
      headerName: 'Dokumentname (enthält)',
      flex: 1,
      valueFormatter: (p: any) => p.value ?? ''
    },
    {
      field: 'operations',
      headerName: 'Aktionen',
      flex: 2,
      valueFormatter: (p: any) =>
        Array.isArray(p.value)
          ? p.value.map((op: any) => OPERATION_TYPE_LABELS[op.operationType] ?? op.operationType).join(', ')
          : ''
    },
    {
      headerName: 'Bearbeiten',
      cellRenderer: ButtonCellRendererComponent,
      cellRendererParams: {
        onClickCallback: (data: KnownBusiness) => this.openEditDialog(data),
        buttonText: 'Edit',
        enabled: true,
        dataId: 'button-edit'
      },
      editable: false,
      maxWidth: 120
    },
    {
      headerName: 'Löschen',
      cellRenderer: ButtonCellRendererComponent,
      cellRendererParams: {
        onClickCallback: (data: KnownBusiness, button: any) => this.deleteBusiness(data, button),
        buttonText: 'Delete',
        enabled: true,
        dataId: 'button-delete'
      },
      editable: false,
      maxWidth: 120
    }
  ];

  defaultColDef: ColDef = {
    sortable: true,
    filter: true,
    resizable: true
  };

  constructor(private http: HttpClient, private dialog: MatDialog) {}

  ngOnInit(): void {
    this.loadBusinesses();
  }

  loadBusinesses(): void {
    this.http.get<KnownBusiness[]>('/api/knownbusinesses').subscribe(data => this.businesses.set(data ?? []));
  }

  openAddDialog(): void {
    const empty: KnownBusiness = {
      id: 0,
      name: '',
      transactionSenderFilter: null,
      transactionCommentFilter: null,
      documentNameFilter: null,
      operations: []
    };
    this.openEditDialog(empty);
  }

  openEditDialog(business: KnownBusiness): void {
    const ref = this.dialog.open(KnownBusinessEditComponent, {
      width: '600px',
      maxWidth: '90vw',
      data: { ...business, operations: business.operations ? [...business.operations] : [] }
    });
    ref.afterClosed().subscribe(saved => {
      if (saved) {
        this.loadBusinesses();
      }
    });
  }

  deleteBusiness(business: KnownBusiness, button: any): void {
    this.http.delete(`/api/knownbusinesses/${business.id}`).subscribe({
      next: () => {
        button.enabled = true;
        this.loadBusinesses();
      },
      error: () => {
        button.enabled = true;
      }
    });
  }
}
