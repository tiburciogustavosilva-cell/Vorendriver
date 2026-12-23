// Cliente da API do Asaas (https://docs.asaas.com). A chave fica SOMENTE no servidor.
import { HttpError } from './errors.js';

const KEY = process.env.ASAAS_API_KEY?.trim();
export const asaasEnabled = Boolean(KEY);
export const asaasEnv = process.env.ASAAS_ENV === 'production' ? 'production' : 'sandbox';
const BASE_URL = asaasEnv === 'production' ? 'https://api.asaas.com/v3' : 'https://api-sandbox.asaas.com/v3';

if (KEY) {
  // Chaves de produção têm "_prod_" e as de sandbox "_hmlg_": avisa se o ambiente não bate com a chave
  if ((KEY.includes('_prod_') && asaasEnv === 'sandbox') || (KEY.includes('_hmlg_') && asaasEnv === 'production'))
    console.warn(`ASAAS_API_KEY não parece ser do ambiente "${asaasEnv}". Confira ASAAS_ENV em server/.env.`);
  console.log(`Asaas: ambiente ${asaasEnv}.`);
}

/** Chama a API do Asaas. Erros de validação (CPF inválido etc.) voltam como 400 com a mensagem do Asaas. */
export async function asaas(method, path, body) {
  let res;
  try {
    res = await fetch(BASE_URL + path, {
      method,
      headers: {
        access_token: KEY,
        'Content-Type': 'application/json',
        'User-Agent': 'voren-driver-api', // o Asaas exige User-Agent nas contas novas
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15000),
    });
  } catch (err) {
    console.error(`Asaas ${method} ${path}: ${err.name} ${err.cause?.code || err.message}`);
    throw new HttpError(502, 'Não foi possível falar com o sistema de pagamento agora. Tente de novo em instantes.');
  }
  const data = await res.json().catch(() => null);
  if (res.ok) return data;

  const description = data?.errors?.map((e) => e.description).join(' ');
  if (res.status === 400 && description) {
    const err = new HttpError(400, description);
    err.asaasStatus = 400;
    throw err;
  }
  console.error(`Asaas ${method} ${path}: HTTP ${res.status}`, description || '');
  const err = new HttpError(502, 'O pagamento não pôde ser processado agora. Tente de novo em instantes.');
  err.asaasStatus = res.status;
  throw err;
}
