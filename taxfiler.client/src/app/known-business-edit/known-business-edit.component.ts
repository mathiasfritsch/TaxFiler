import { Component, Inject, ChangeDetectionStrategy, signal } from '@angular/core';
import { FormArray, FormBuilder, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { HttpClient } from '@angular/common/http';
import { HxInput, HxButton, HxSelect } from '@gravionlabs/helix-ui';
import { CommonModule } from '@angular/common';
import { KnownBusiness, OPERATION_TYPE_LABELS } from '../model/known-business';

@Component({
  selector: 'app-known-business-edit',
  templateUrl: './known-business-edit.component.html',
  styleUrls: ['./known-business-edit.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    CommonModule,
    HxInput,
    HxButton,
    HxSelect
  ]
})
export class KnownBusinessEditComponent {
  readonly isNew: boolean;
  readonly isSaving = signal(false);

  readonly operationTypeOptions = Object.entries(OPERATION_TYPE_LABELS).map(([value, label]) => ({
    value,
    label
  }));

  formGroup: FormGroup;

  constructor(
    public dialogRef: MatDialogRef<KnownBusinessEditComponent>,
    @Inject(MAT_DIALOG_DATA) public business: KnownBusiness,
    private fb: FormBuilder,
    private http: HttpClient
  ) {
    this.isNew = business.id === 0;
    this.formGroup = this.fb.group({
      name: new FormControl(business.name),
      transactionSenderFilter: new FormControl(business.transactionSenderFilter ?? ''),
      transactionCommentFilter: new FormControl(business.transactionCommentFilter ?? ''),
      documentNameFilter: new FormControl(business.documentNameFilter ?? ''),
      operations: this.fb.array(
        (business.operations ?? []).map(op => this.fb.group({ operationType: new FormControl(op.operationType) }))
      )
    });
  }

  get operationsArray(): FormArray {
    return this.formGroup.get('operations') as FormArray;
  }

  addOperation(): void {
    this.operationsArray.push(this.fb.group({ operationType: new FormControl('SetIncomeTaxRelevant') }));
  }

  removeOperation(index: number): void {
    this.operationsArray.removeAt(index);
  }

  onCancelClick(): void {
    this.dialogRef.close();
  }

  onSaveClick(): void {
    if (!this.formGroup.valid || this.isSaving()) {
      return;
    }
    this.isSaving.set(true);

    const v = this.formGroup.value;
    const payload: KnownBusiness = {
      id: this.business.id,
      name: v.name,
      transactionSenderFilter: v.transactionSenderFilter || null,
      transactionCommentFilter: v.transactionCommentFilter || null,
      documentNameFilter: v.documentNameFilter || null,
      operations: (v.operations ?? []).map((op: any) => ({ id: 0, operationType: op.operationType }))
    };

    const complete = () => this.dialogRef.close(true);
    const handleError = (err: unknown) => {
      console.error('Error saving known business:', err);
      this.isSaving.set(false);
    };

    if (this.isNew) {
      this.http.post<KnownBusiness>('/api/knownbusinesses', payload).subscribe({
        next: () => complete(),
        error: handleError
      });
    } else {
      this.http.put<void>(`/api/knownbusinesses/${this.business.id}`, payload).subscribe({
        next: () => complete(),
        error: handleError
      });
    }
  }
}
