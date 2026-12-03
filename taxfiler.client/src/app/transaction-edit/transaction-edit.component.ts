import { Component, Inject, OnInit, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { HttpClient } from '@angular/common/http';
import { HxInput, HxInputNumber, HxCheckbox, HxSelect, HxButton } from '@gravionlabs/helix-ui';
import { Document } from '../model/document';
import { Transaction, TransactionDocumentLink } from '../model/transaction';
import { Account } from '../model/account';
import { Category } from '../model/category';

interface LinkedDocument {
  documentId: number;
  name: string;
  sequence: number;
}

@Component({
  selector: 'app-transaction-edit',
  imports: [
    ReactiveFormsModule,
    HxInput,
    HxInputNumber,
    HxCheckbox,
    HxSelect,
    HxButton
  ],
  templateUrl: './transaction-edit.component.html',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './transaction-edit.component.css'
})
export class TransactionEditComponent implements OnInit {
  transactionFormGroup: FormGroup;
  documentSearchControl = new FormControl<Document | null>(null);

  readonly accounts = signal<Account[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly linkedDocuments = signal<LinkedDocument[]>([]);
  readonly allDocuments = signal<Document[]>([]);
  readonly availableDocuments = computed(() => {
    const linkedIds = new Set(this.linkedDocuments().map(d => d.documentId));
    return this.allDocuments().filter(d => !linkedIds.has(d.id));
  });

  constructor(
    public dialogRef: MatDialogRef<TransactionEditComponent>,
    @Inject(MAT_DIALOG_DATA) public transaction: Transaction,
    private fb: FormBuilder,
    private http: HttpClient
  ) {
    this.transactionFormGroup = this.fb.group({
      transactionNote: new FormControl(transaction.transactionNote),
      netAmount: new FormControl(transaction.netAmount),
      grossAmount: new FormControl(transaction.grossAmount),
      senderReceiver: new FormControl(transaction.senderReceiver),
      taxAmount: new FormControl(transaction.taxAmount),
      transactionDateTime: new FormControl(transaction.transactionDateTime),
      isSalesTaxRelevant: new FormControl(transaction.isSalesTaxRelevant),
      isIncomeTaxRelevant: new FormControl(transaction.isIncomeTaxRelevant),
      accountId: new FormControl(transaction.accountId),
      categoryId: new FormControl(transaction.categoryId)
    });

    this.documentSearchControl.valueChanges.subscribe(doc => {
      if (doc) {
        this.onDocumentSelected(doc);
      }
    });
  }

  onCancelClick(): void {
    this.dialogRef.close();
  }

  onSaveClick(): void {
    const v = this.transactionFormGroup.value;
    const updatedTransaction = {
      ...this.transaction,
      transactionNote: v.transactionNote,
      netAmount: v.netAmount,
      grossAmount: v.grossAmount,
      senderReceiver: v.senderReceiver,
      taxAmount: v.taxAmount,
      transactionDateTime: v.transactionDateTime,
      isSalesTaxRelevant: v.isSalesTaxRelevant,
      isIncomeTaxRelevant: v.isIncomeTaxRelevant,
      accountId: v.accountId,
      categoryId: v.categoryId
    };

    this.http.post('/api/transactions/updatetransaction', updatedTransaction).subscribe({
      next: () => this.dialogRef.close(updatedTransaction),
      error: error => console.error('There was an error!', error)
    });
  }

  ngOnInit(): void {
    this.getLinkedDocuments();
    this.getAllDocuments();
    this.getAccounts();
    this.getCategories();
  }

  getAllDocuments() {
    this.http.get<Document[]>(`/api/documents/getdocuments`).subscribe({
      next: documents => this.allDocuments.set(documents ?? []),
      error: error => console.error('There was an error fetching documents!', error)
    });
  }

  getLinkedDocuments() {
    this.http.get<TransactionDocumentLink[]>(`/api/transactions/${this.transaction.id}/documents`).subscribe({
      next: links => this.linkedDocuments.set(
        links.map(link => ({
          documentId: link.documentId,
          name: link.document?.name ?? `Document ${link.documentId}`,
          sequence: link.sequence
        }))
      ),
      error: error => console.error('There was an error fetching linked documents!', error)
    });
  }

  getAccounts() {
    this.http.get<Account[]>(`/api/accounts/getaccounts`).subscribe({
      next: accounts => this.accounts.set(accounts ?? []),
      error: error => console.error('There was an error fetching accounts!', error)
    });
  }

  getCategories() {
    this.http.get<Category[]>(`/api/categories`).subscribe({
      next: categories => this.categories.set(categories ?? []),
      error: error => console.error('There was an error fetching categories!', error)
    });
  }

  onDocumentSelected(document: Document) {
    if (!document || !document.id) {
      return;
    }
    this.http.post(`/api/transactions/${this.transaction.id}/documents`, { documentId: document.id }).subscribe({
      next: () => {
        this.documentSearchControl.setValue(null);
        this.getLinkedDocuments();
      },
      error: error => console.error('There was an error linking the document!', error)
    });
  }

  removeDocument(documentId: number) {
    this.http.delete(`/api/transactions/${this.transaction.id}/documents/${documentId}`).subscribe({
      next: () => this.getLinkedDocuments(),
      error: error => console.error('There was an error removing the document!', error)
    });
  }
}
