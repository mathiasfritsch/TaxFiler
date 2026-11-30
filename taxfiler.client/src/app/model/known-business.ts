export interface KnownBusinessOperation {
  id: number;
  operationType: string;
}

export interface KnownBusiness {
  id: number;
  name: string;
  transactionSenderFilter: string | null;
  transactionCommentFilter: string | null;
  documentNameFilter: string | null;
  operations: KnownBusinessOperation[];
}

export const OPERATION_TYPE_LABELS: Record<string, string> = {
  SetIncomeTaxRelevant: 'Einkommenssteuerrelevant setzen',
  SetSalesTaxRelevant: 'Umsatzsteuerrelevant setzen',
};
