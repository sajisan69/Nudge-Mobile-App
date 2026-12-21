import { Component, type ReactNode } from 'react';
import { rawUserData, saveBackup } from '../lib/backup';

/**
 * Last line of defence: if any screen crashes, show a way out instead of a blank page.
 * Export works straight from storage, so the user's data can be saved even if the app can't run.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null; saved: string }> {
  state = { error: null as Error | null, saved: '' };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error('Nüdge crashed:', error); }

  private exportData = async () => {
    const d = rawUserData();
    if (!d) { this.setState({ saved: 'Nothing to export: no data found for this account.' }); return; }
    try {
      await saveBackup(d, `nudge-backup-rescue-${new Date().toISOString().slice(0, 10)}.json`);
      this.setState({ saved: 'Backup ready. Keep it somewhere safe.' });
    } catch { this.setState({ saved: 'Could not save the backup.' }); }
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="crash">
        <h1>Something went wrong</h1>
        <p>Nüdge hit an unexpected problem. Your data is still saved on this phone.</p>
        <div className="crash-actions">
          <button className="btn primary" onClick={() => location.reload()}>Reload</button>
          <button className="btn" onClick={this.exportData}>Export my data</button>
          <button className="btn ghost" onClick={() => { location.href = '/'; }}>Go to Today</button>
        </div>
        {this.state.saved && <p className="small">{this.state.saved}</p>}
        <details><summary className="tiny">Details</summary><pre className="tiny">{String(this.state.error?.message ?? this.state.error).slice(0, 500)}</pre></details>
      </div>
    );
  }
}
