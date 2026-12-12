import { Component, OnInit, ChangeDetectionStrategy, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { AgGridAngular } from 'ag-grid-angular';
import { ColDef, AllCommunityModule, ModuleRegistry } from 'ag-grid-community';
import { AG_GRID_LOCALE_DE } from '@ag-grid-community/locale';
import { helixGridTheme } from '@gravionlabs/helix-ag-grid';
import { HxButton, HxDialogService } from '@gravionlabs/helix-ui';
import { ActionsCellRendererComponent } from '../actions-cell-renderer/actions-cell-renderer.component';
import { Account } from '../model/account';
import { AccountAddComponent } from '../account-add/account-add.component';
import { SearchService } from '../search.service';

ModuleRegistry.registerModules([AllCommunityModule]);

@Component({
  selector: 'app-accounts',
  standalone: true,
  imports: [AgGridAngular, HxButton],
  templateUrl: './accounts.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./accounts.component.css']
})
export class AccountsComponent implements OnInit {
  readonly accounts = signal<Account[]>([]);
  readonly yearMonth = signal('');

  readonly theme = helixGridTheme;
  localeText = AG_GRID_LOCALE_DE;

  readonly searchService = inject(SearchService);

  colDefs: ColDef[] = [
    { field: 'id', headerName: 'ID', width: 80 },
    { field: 'name', headerName: 'Name', flex: 1 },
    {
      headerName: 'Aktionen',
      cellRenderer: ActionsCellRendererComponent,
      cellRendererParams: {
        onEdit: (data: Account) => this.openEditDialog(data),
        onDelete: (data: Account, component: ActionsCellRendererComponent) => this.deleteAccount(data, component),
      },
      editable: false,
      minWidth: 110,
      maxWidth: 140
    }
  ];

  defaultColDef: ColDef = {
    flex: 1,
    sortable: true,
    filter: true,
    resizable: true
  };

  constructor(
    private http: HttpClient,
    private route: ActivatedRoute,
    private dialog: HxDialogService
  ) {}

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      this.yearMonth.set(params.get('yearMonth') || '');
    });
    this.getAccounts();
  }

  getAccounts(): void {
    this.http.get<Account[]>('/api/accounts/getaccounts').subscribe(accounts => this.accounts.set(accounts ?? []));
  }

  openAddDialog(): void {
    const ref = this.dialog.open(AccountAddComponent, { width: '400px' });
    ref.closed.subscribe(added => {
      if (added) {
        this.getAccounts();
      }
    });
  }

  openEditDialog(account: Account): void {
    const ref = this.dialog.open(AccountAddComponent, {
      width: '400px',
      data: { account }
    });
    ref.closed.subscribe(saved => {
      if (saved) {
        this.getAccounts();
      }
    });
  }

  deleteAccount(account: Account, component: ActionsCellRendererComponent): void {
    this.http.delete(`/api/accounts/deleteaccount/${account.id}`).subscribe({
      next: () => {
        component.deleteEnabled = true;
        this.getAccounts();
      },
      error: () => {
        component.deleteEnabled = true;
      }
    });
  }
}
