import { DomainError } from '../core/domain-error.js';

export function errorCodeOf(failure) {
  if (failure instanceof DomainError) return failure.code;
  console.error(failure);
  return 'storage-failed';
}
