import { ChangeDetectionStrategy, Component, OnInit, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AgGridAngular } from 'ag-grid-angular';
import { AllCommunityModule, ColDef, ModuleRegistry } from 'ag-grid-community';
import { AG_GRID_LOCALE_DE } from '@ag-grid-community/locale';
import { helixGridTheme } from '@gravionlabs/helix-ag-grid';
import { HxButton, HxDialogService } from '@gravionlabs/helix-ui';
import { ActionsCellRendererComponent } from '../actions-cell-renderer/actions-cell-renderer.component';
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
      headerName: 'Aktionen',
      cellRenderer: ActionsCellRendererComponent,
      cellRendererParams: {
        onEdit: (data: Category) => this.openEditDialog(data),
        onDelete: (data: Category, component: ActionsCellRendererComponent) => this.deleteCategory(data, component),
      },
      editable: false,
      minWidth: 110,
      maxWidth: 140
    }
  ];

  defaultColDef: ColDef = {
    sortable: true,
    filter: true,
    resizable: true
  };

  constructor(private readonly http: HttpClient, private readonly dialog: HxDialogService) {}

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
      data: { ...category }
    });

    ref.closed.subscribe(saved => {
      if (saved) {
        this.loadCategories();
      }
    });
  }

  deleteCategory(category: Category, component: ActionsCellRendererComponent): void {
    this.http.delete(`/api/categories/${category.id}`).subscribe({
      next: () => {
        component.deleteEnabled = true;
        this.loadCategories();
      },
      error: () => {
        component.deleteEnabled = true;
      }
    });
  }
}
