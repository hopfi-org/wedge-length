export class DomainError extends Error {
  constructor(code) {
    super(code);
    this.name = 'DomainError';
    this.code = code;
  }
}
