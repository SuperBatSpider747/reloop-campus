import { Component } from 'react';
import Mascot from './Mascot';
import { Button, Card } from './UI';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(err) {
    return { hasError: true, message: err?.message || 'Unexpected render error' };
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <Card className="max-w-md w-full p-8 text-center space-y-4">
          <div className="flex justify-center">
            <Mascot mood="urgent" size={76} float />
          </div>
          <h2 className="text-xl font-extrabold text-ink">Oops, Loopie tripped!</h2>
          <p className="text-xs text-muted">{this.state.message}</p>
          <div className="flex justify-center gap-2 pt-2">
            <Button onClick={() => window.location.reload()}>Reload Page</Button>
            <Button
              variant="outline"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
            >
              Back to Hub
            </Button>
          </div>
        </Card>
      </div>
    );
  }
}
