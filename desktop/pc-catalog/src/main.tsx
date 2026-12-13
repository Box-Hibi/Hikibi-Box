import {AuthProvider} from './auth/AuthProvider';
import '@fontsource-variable/sora/index.css';
import './Modules/UI/desktop/reference.css';
import './Modules/UI/desktop/app.css';
import {createRoot} from 'react-dom/client';
import Desktop from './Modules/UI/desktop/Desktop';
createRoot(document.getElementById('root')!).render(<AuthProvider><Desktop/></AuthProvider>);
