import { Component, Inject, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { HttpClient } from '@angular/common/http';
import { HxInput, HxInputNumber, HxCheckbox, HxButton } from '@gravionlabs/helix-ui';
import { Document } from '../model/document';

@Component({
  selector: 'dialog-overview-example-dialog',
  templateUrl: './document-edit.component.html',
  styleUrls: ['./document-edit.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    HxInput,
    HxInputNumber,
    HxCheckbox,
    HxButton
  ]
})
export class DocumentEditComponent implements OnInit {
  documentFormGroup: FormGroup;

  constructor(
    public dialogRef: MatDialogRef<DocumentEditComponent>,
    @Inject(MAT_DIALOG_DATA) public document: Document,
    private fb: FormBuilder,
    private http: HttpClient
  ) {
    this.documentFormGroup = this.fb.group({
      name: new FormControl(document.name),
      invoiceNumber: new FormControl(document.invoiceNumber),
      total: new FormControl(document.total),
      subTotal: new FormControl(document.subTotal),
      taxAmount: new FormControl(document.taxAmount),
      taxRate: new FormControl(document.taxRate),
      skonto: new FormControl(document.skonto),
      invoiceDate: new FormControl(this.toDateInput(document.invoiceDate)),
      parsed: new FormControl(document.parsed)
    });
  }

  private toDateInput(value: Date | string | null | undefined): string {
    if (!value) {
      return '';
    }
    const d = new Date(value);
    const year = d.getFullYear();
    const month = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  onCancelClick(): void {
    this.dialogRef.close();
  }

  onSaveClick(): void {
    if (this.documentFormGroup.valid) {
      const toNumber = (value: unknown): number | null =>
        (value === '' || value === null || value === undefined) ? null : Number(value);

      const v = this.documentFormGroup.value;
      const updateDocument: Document = {
        id: this.document.id,
        name: v.name,
        total: toNumber(v.total),
        subTotal: toNumber(v.subTotal),
        taxAmount: toNumber(v.taxAmount),
        taxRate: toNumber(v.taxRate),
        skonto: toNumber(v.skonto),
        invoiceDate: v.invoiceDate,
        invoiceNumber: v.invoiceNumber,
        parsed: v.parsed,
        unconnected: false
      };

      this.http.post<Document>(`/api/documents/updatedocument`, updateDocument).subscribe({
        next: () => this.dialogRef.close(),
        error: error => console.error('There was an error!', error)
      });
    }
  }

  ngOnInit(): void {}
}
