import { Component, ChangeDetectionStrategy, signal, OnInit } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { HttpClient } from '@angular/common/http';
import { HxInput, HxInputNumber, HxCheckbox, HxSelect, HxButton } from '@gravionlabs/helix-ui';
import { Account } from '../model/account';
import { Category } from '../model/category';

@Component({
  selector: 'app-transaction-add',
  standalone: true,
  imports: [ReactiveFormsModule, HxInput, HxInputNumber, HxCheckbox, HxSelect, HxButton],
  templateUrl: './transaction-add.component.html',
  styleUrls: ['./transaction-add.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TransactionAddComponent implements OnInit {
  readonly accounts = signal<Account[]>([]);
  readonly categories = signal<Category[]>([]);

  transactionFormGroup = new FormGroup({
    transactionNote: new FormControl(''),
    grossAmount: new FormControl(null),
    netAmount: new FormControl(null),
    taxAmount: new FormControl(null),
    senderReceiver: new FormControl(''),
    transactionDateTime: new FormControl(this.today()),
    isSalesTaxRelevant: new FormControl(false),
    isIncomeTaxRelevant: new FormControl(false),
    isOutgoing: new FormControl(false),
    accountId: new FormControl<number | null>(null, Validators.required),
    categoryId: new FormControl<number | null>(null)
  });

  constructor(
    private dialogRef: MatDialogRef<TransactionAddComponent>,
    private http: HttpClient
  ) {}

  ngOnInit(): void {
    this.getAccounts();
    this.getCategories();
  }

  private today(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const day = now.getDate().toString().padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  getAccounts(): void {
    this.http.get<Account[]>('/api/accounts/getaccounts').subscribe(accounts => this.accounts.set(accounts ?? []));
  }

  getCategories(): void {
    this.http.get<Category[]>('/api/categories').subscribe(categories => this.categories.set(categories ?? []));
  }

  onCancelClick(): void {
    this.dialogRef.close();
  }

  onSaveClick(): void {
    if (this.transactionFormGroup.invalid) {
      return;
    }

    const toNumber = (value: unknown): number | null =>
      (value === '' || value === null || value === undefined) ? null : Number(value);

    const v = this.transactionFormGroup.value;
    const payload = {
      accountId: v.accountId,
      grossAmount: toNumber(v.grossAmount) ?? 0,
      netAmount: toNumber(v.netAmount),
      taxAmount: toNumber(v.taxAmount),
      counterparty: v.senderReceiver ?? '',
      senderReceiver: v.senderReceiver ?? '',
      transactionNote: v.transactionNote ?? '',
      transactionReference: '',
      transactionDateTime: v.transactionDateTime,
      isOutgoing: v.isOutgoing,
      isIncomeTaxRelevant: v.isIncomeTaxRelevant,
      isSalesTaxRelevant: v.isSalesTaxRelevant,
      categoryId: v.categoryId
    };

    this.http.post('/api/transactions/addtransaction', payload).subscribe({
      next: () => this.dialogRef.close(true),
      error: error => console.error('There was an error!', error)
    });
  }
}
