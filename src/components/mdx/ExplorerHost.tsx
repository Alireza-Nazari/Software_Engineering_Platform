/**
 * Client host for registry explorers: code-splits each explorer with a lazy import.meta.glob
 * and mounts the one named by `id`. Rendered by Explorer.astro (MDX) and the /lab pages.
 * Owner: foundation.
 */
import { Component, Suspense, lazy, useMemo, type ComponentType, type ReactNode } from 'react';
import type { ExplorerModule, ExplorerProps } from '../../contracts/explorer';

const loaders = import.meta.glob<ExplorerModule>('../explorers/*/index.tsx');

function loaderFor(id: string) {
  return loaders[`../explorers/${id}/index.tsx`];
}

class Boundary extends Component<{ children: ReactNode; id: string }, { error: Error | null }> {
  override state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  override render() {
    if (this.state.error) {
      return (
        <div className="explorer-message" role="alert">
          <p className="font-medium text-fg">This explorer stopped working.</p>
          <p className="hint">
            {this.props.id}: {this.state.error.message}
          </p>
          <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={() => this.setState({ error: null })}>
            Reload explorer
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export interface ExplorerHostProps {
  id: string;
  initial: Record<string, unknown>;
  standalone?: boolean;
  height?: number;
}

export default function ExplorerHost({ id, initial, standalone = false, height = 420 }: ExplorerHostProps) {
  const Lazy = useMemo(() => {
    const load = loaderFor(id);
    return load ? lazy(async () => ({ default: (await load()).default as ComponentType<ExplorerProps> })) : null;
  }, [id]);

  if (!Lazy) {
    return (
      <div className="explorer-message" role="note">
        <p className="font-medium text-fg">Explorer “{id}” is not available yet.</p>
        <p className="hint">It is planned for the Visual Lab and will appear here once it ships.</p>
      </div>
    );
  }
  return (
    <Boundary id={id}>
      <Suspense
        fallback={
          <div className="explorer-loading" style={{ minHeight: height }} aria-busy="true" aria-label="Loading explorer">
            <div className="skeleton h-4 w-1/3" />
            <div className="skeleton h-full w-full" />
          </div>
        }
      >
        <Lazy initial={initial} standalone={standalone} />
      </Suspense>
    </Boundary>
  );
}
