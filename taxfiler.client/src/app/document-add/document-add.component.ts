import { Component, ChangeDetectionStrategy } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { HttpClient } from '@angular/common/http';
import { HxInput, HxInputNumber, HxCheckbox, HxButton } from '@gravionlabs/helix-ui';

@Component({
  selector: 'app-document-add',
  standalone: true,
  imports: [ReactiveFormsModule, HxInput, HxInputNumber, HxCheckbox, HxButton],
  templateUrl: './document-add.component.html',
  styleUrls: ['./document-add.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DocumentAddComponent {
  documentFormGroup = new FormGroup({
    name: new FormControl('', Validators.required),
    invoiceNumber: new FormControl(''),
    total: new FormControl(null),
    subTotal: new FormControl(null),
    taxAmount: new FormControl(null),
    taxRate: new FormControl(null),
    skonto: new FormControl(null),
    invoiceDate: new FormControl(''),
    parsed: new FormControl(false)
  });

  constructor(
    private dialogRef: MatDialogRef<DocumentAddComponent>,
    private http: HttpClient
  ) {}

  onCancelClick(): void {
    this.dialogRef.close();
  }

  onSaveClick(): void {
    if (this.documentFormGroup.invalid) {
      return;
    }

    const toNumber = (value: unknown): number | null =>
      (value === '' || value === null || value === undefined) ? null : Number(value);

    const v = this.documentFormGroup.value;
    const payload = {
      name: v.name,
      invoiceNumber: v.invoiceNumber,
      total: toNumber(v.total),
      subTotal: toNumber(v.subTotal),
      taxAmount: toNumber(v.taxAmount),
      taxRate: toNumber(v.taxRate),
      skonto: toNumber(v.skonto),
      invoiceDate: v.invoiceDate || null,
      parsed: v.parsed
    };

    this.http.post('/api/documents/adddocument', payload).subscribe({
      next: () => this.dialogRef.close(true),
      error: error => console.error('There was an error!', error)
    });
  }
}
