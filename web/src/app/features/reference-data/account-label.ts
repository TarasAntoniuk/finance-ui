import { BankAccount } from '../../core/api/models';

export function accountLabel(account: BankAccount): string {
  const name = account.accountName ? ` · ${account.accountName}` : '';
  return `${account.accountNumber}${name}`;
}
