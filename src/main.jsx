import Entrevista from './platform/rh/Entrevista';
import Comunicar from './platform/seguranca/Comunicar';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './platform/Auth';
import App from './platform/App';
import TratativaOperacao from './platform/TratativaOperacao';
import './platform/styles.css';
createRoot(document.getElementById('root')).render(
  <React.StrictMode><BrowserRouter><Routes>
    <Route path="/entrevista-desligamento" element={<Entrevista/>}/>
    <Route path="/tratativa-operacao" element={<TratativaOperacao/>}/>
    <Route path="/comunicar-acidente" element={<Comunicar/>}/>
    <Route path="/acompanhar-acidente" element={<Comunicar/>}/>
    <Route path="*" element={<AuthProvider><App/></AuthProvider>}/>
  </Routes></BrowserRouter></React.StrictMode>
);
