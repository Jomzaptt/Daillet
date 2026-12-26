import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/inter';
import './index.css';
import App from './App.tsx';
import { initializeDb } from './lib/db';
import i18n from './i18n';

initializeDb()
  .then(() => {
    ReactDOM.createRoot(document.getElementById('root')!).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
    document.body.innerHTML = `<div style="padding:2rem;text-align:center">
      <h2>${i18n.t('db_init_error_title')}</h2>
      <p>${i18n.t('db_init_error_message')}</p>
    </div>`;
  });
