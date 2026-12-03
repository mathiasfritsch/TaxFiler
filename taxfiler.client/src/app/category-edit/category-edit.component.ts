import { ChangeDetectionStrategy, Component, Inject, signal } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { HttpClient } from '@angular/common/http';
import { HxButton, HxInput } from '@gravionlabs/helix-ui';
import { Category } from '../model/category';

@Component({
  selector: 'app-category-edit',
  standalone: true,
  imports: [ReactiveFormsModule, HxInput, HxButton],
  templateUrl: './category-edit.component.html',
  styleUrl: './category-edit.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CategoryEditComponent {
  readonly isNew: boolean;
  readonly isSaving = signal(false);
  readonly formGroup: FormGroup;

  constructor(
    public dialogRef: MatDialogRef<CategoryEditComponent>,
    @Inject(MAT_DIALOG_DATA) public category: Category,
    private readonly fb: FormBuilder,
    private readonly http: HttpClient
  ) {
    this.isNew = category.id === 0;
    this.formGroup = this.fb.group({
      name: new FormControl(category.name)
    });
  }

  onCancelClick(): void {
    this.dialogRef.close();
  }

  onSaveClick(): void {
    if (!this.formGroup.valid || this.isSaving()) {
      return;
    }

    this.isSaving.set(true);
    const payload: Category = {
      id: this.category.id,
      name: this.formGroup.value.name
    };

    const complete = () => this.dialogRef.close(true);
    const handleError = (err: unknown) => {
      console.error('Error saving category:', err);
      this.isSaving.set(false);
    };

    if (this.isNew) {
      this.http.post<Category>('/api/categories', payload).subscribe({
        next: () => complete(),
        error: handleError
      });
    } else {
      this.http.put<void>(`/api/categories/${this.category.id}`, payload).subscribe({
        next: () => complete(),
        error: handleError
      });
    }
  }
}
