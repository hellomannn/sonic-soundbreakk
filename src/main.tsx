import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {installAssetLoadWarningListener} from './utils/assetLoadMonitor';

installAssetLoadWarningListener();

createRoot(document.getElementById('root')!).render(<App />);
