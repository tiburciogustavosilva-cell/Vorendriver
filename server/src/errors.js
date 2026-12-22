export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details; // dados extras para o app (ex.: id do registro que já existe)
  }
}

// Repassa erros de funções async para o handler de erros do Express
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
