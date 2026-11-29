import { Component, OnInit, ChangeDetectionStrategy, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { AgGridAngular } from 'ag-grid-angular';
import { ColDef, AllCommunityModule, ModuleRegistry } from 'ag-grid-community';
import { AG_GRID_LOCALE_DE } from '@ag-grid-community/locale';
import { helixGridTheme } from '@gravionlabs/helix-ag-grid';
import { Account } from '../model/account';

ModuleRegistry.registerModules([AllCommunityModule]);

@Component({
  selector: 'app-accounts',
  standalone: true,
  imports: [AgGridAngular],
  templateUrl: './accounts.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['./accounts.component.css']
})
export class AccountsComponent implements OnInit {
  readonly accounts = signal<Account[]>([]);
  readonly yearMonth = signal('');

  readonly theme = helixGridTheme;
  localeText = AG_GRID_LOCALE_DE;

  colDefs: ColDef[] = [
    { field: 'id', headerName: 'ID', width: 80 },
    { field: 'name', headerName: 'Name', flex: 1 }
  ];

  defaultColDef: ColDef = {
    flex: 1,
    sortable: true,
    filter: true,
    resizable: true
  };

  constructor(
    private http: HttpClient,
    private route: ActivatedRoute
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
}
