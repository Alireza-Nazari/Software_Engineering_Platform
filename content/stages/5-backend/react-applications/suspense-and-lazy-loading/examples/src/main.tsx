import { createRoot } from 'react-dom/client';
import App from './App';
import PreloadDemo from './PreloadDemo';
import RecoverableApp from './RecoverableApp';
import ReportSwitcher from './ReportSwitcher';

const scenes: Record<string, () => React.JSX.Element> = {
  '': App,
  '?recover': RecoverableApp,
  '?preload': PreloadDemo,
  '?switch': ReportSwitcher,
};

const Scene = scenes[window.location.search] ?? App;
const container = document.getElementById('root');
if (container === null) throw new Error('Missing root element');
createRoot(container).render(<Scene />);
