// Usado só na compilação (web/scripts/prerender.mjs): gera o HTML do site para o Google ler sem JavaScript.
import { renderToString } from 'react-dom/server';
import Landing, { FAQ, PRICE, TRIAL_DAYS } from './Landing.jsx';

export const render = () => renderToString(<Landing />);
export { FAQ, PRICE, TRIAL_DAYS };
