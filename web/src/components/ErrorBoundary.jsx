import { Component } from 'react';

/**
 * Se uma parte da tela der erro, mostra um aviso só nela em vez de deixar o app inteiro em branco.
 * Mudar resetKey (ex.: trocar de aba ou de mês) tenta de novo automaticamente.
 */
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Erro na tela:', error, info?.componentStack);
  }

  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    const full = this.props.full;
    return (
      <div className={full ? 'error-page' : undefined}>
        <div className="tile error-box" role="alert">
          <strong>Algo deu errado {full ? 'ao abrir o app' : 'nesta parte da tela'}.</strong>
          <p className="muted small">
            Seus dados estão salvos. Tente de novo; se continuar, recarregue a página.
            <br />
            <code>{String(this.state.error?.message || this.state.error)}</code>
          </p>
          <div className="actions">
            <button type="button" className="btn primary" onClick={() => this.setState({ error: null })}>
              Tentar de novo
            </button>
            {full && (
              <button type="button" className="btn ghost" onClick={() => window.location.reload()}>
                Recarregar
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
