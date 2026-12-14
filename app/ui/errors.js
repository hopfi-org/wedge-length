import { DomainError } from '../core/domain-error.js';
import { element } from './dom.js';

export function errorCodeOf(failure) {
  if (failure instanceof DomainError) return failure.code;
  console.error(failure);
  return 'storage-failed';
}

export function errorAlert(texts, code) {
  return code ? [element('p', { role: 'alert', className: 'warning' }, texts.errors[code])] : [];
}
