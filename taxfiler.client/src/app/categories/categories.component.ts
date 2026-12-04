import { ChangeDetectionStrategy, Component, OnInit, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AgGridAngular } from 'ag-grid-angular';
import { AllCommunityModule, CellClickedEvent, ColDef, ModuleRegistry } from 'ag-grid-community';
import { AG_GRID_LOCALE_DE } from '@ag-grid-community/locale';
import { helixGridTheme } from '@gravionlabs/helix-ag-grid';
import { HxButton } from '@gravionlabs/helix-ui';
import { MatDialog } from '@angular/material/dialog';
import { ButtonCellRendererComponent } from '../button-cell-renderer/button-cell-renderer.component';
import { Category } from '../model/category';
import { CategoryEditComponent } from '../category-edit/category-edit.component';
import { SearchService } from '../search.service';

ModuleRegistry.registerModules([AllCommunityModule]);

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [AgGridAngular, HxButton],
  templateUrl: './categories.component.html',
  styleUrls: ['./categories.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CategoriesComponent implements OnInit {
  readonly categories = signal<Category[]>([]);
  readonly theme = helixGridTheme;
  readonly localeText = AG_GRID_LOCALE_DE;
  readonly searchService = inject(SearchService);

  colDefs: ColDef[] = [
    { field: 'id', headerName: 'ID', width: 80 },
    { field: 'name', headerName: 'Name', flex: 1 },
    {
      headerName: 'Bearbeiten',
      cellRenderer: ButtonCellRendererComponent,
      cellRendererParams: {
        onClickCallback: (data: Category) => this.openEditDialog(data),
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
        onClickCallback: (data: Category, button: any) => this.deleteCategory(data, button),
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

  constructor(private readonly http: HttpClient, private readonly dialog: MatDialog) {}

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.http.get<Category[]>('/api/categories').subscribe(data => this.categories.set(data ?? []));
  }

  openAddDialog(): void {
    this.openEditDialog({ id: 0, name: '' });
  }

  openEditDialog(category: Category): void {
    const ref = this.dialog.open(CategoryEditComponent, {
      width: '500px',
      maxWidth: '90vw',
      data: { ...category }
    });

    ref.afterClosed().subscribe(saved => {
      if (saved) {
        this.loadCategories();
      }
    });
  }

  deleteCategory(category: Category, button: any): void {
    this.http.delete(`/api/categories/${category.id}`).subscribe({
      next: () => {
        button.enabled = true;
        this.loadCategories();
      },
      error: () => {
        button.enabled = true;
      }
    });
  }
}
