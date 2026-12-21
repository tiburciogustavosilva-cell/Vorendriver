(() => {
  'use strict';

  // ---------------------------------------------------------------
  //  Utilidades
  // ---------------------------------------------------------------
  const CATEGORIES = [
    { name: 'Alimentação', icon: '🍽️' },
    { name: 'Mercado', icon: '🛒' },
    { name: 'Combustível', icon: '⛽' },
    { name: 'Transporte', icon: '🚗' },
    { name: 'Moradia', icon: '🏠' },
    { name: 'Contas', icon: '💡' },
    { name: 'Saúde', icon: '💊' },
    { name: 'Educação', icon: '📚' },
    { name: 'Lazer', icon: '🎉' },
    { name: 'Assinaturas', icon: '📺' },
    { name: 'Compras', icon: '🛍️' },
    { name: 'Outros', icon: '📦' },
  ];
  const INCOME_CATEGORIES = [
    { name: 'Uber', icon: '🚘' },
    { name: 'Salário', icon: '💼' },
    { name: 'Freelance', icon: '🧑‍💻' },
    { name: 'Vendas', icon: '🏷️' },
    { name: 'Investimentos', icon: '📈' },
    { name: 'Reembolso', icon: '↩️' },
    { name: 'Presente', icon: '🎁' },
    { name: 'Outros ganhos', icon: '💵' },
  ];
  const catIcon = (name) =>
    ([...CATEGORIES, ...INCOME_CATEGORIES].find((c) => c.name === name) || { icon: '📦' }).icon;

  const $ = (id) => document.getElementById(id);
  const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const fmt = (v) => brl.format(Number(v) || 0);
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = (n) => String(n).padStart(2, '0');
  const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseISODate = (s) => {
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  const sum = (arr) => arr.reduce((acc, e) => acc + Number(e.amount), 0);

  let toastTimer;
  function toast(text, type = '') {
    const el = $('toast');
    el.textContent = text;
    el.className = `toast show ${type}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.className = 'toast'), 3000);
  }

  // ---------------------------------------------------------------
  //  Configuração do Supabase
  // ---------------------------------------------------------------
  const cfg = window.APP_CONFIG || {};
  const configured =
    cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_URL.includes('SEU-PROJETO') && !cfg.SUPABASE_ANON_KEY.includes('SUA-CHAVE');

  if (!configured || !window.supabase) {
    $('config-warning').classList.remove('hidden');
    return;
  }

  const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

  const now = new Date();
  const state = {
    user: null,
    year: now.getFullYear(),
    month: now.getMonth(), // 0-11
    fixed: [],
    daily: [],
    income: [],
    fixedIncome: [],
    tab: 'uber',
    signup: false,
  };

  const isCurrentMonth = () => {
    const t = new Date();
    return t.getFullYear() === state.year && t.getMonth() === state.month;
  };
  const monthRange = () => ({
    start: toISODate(new Date(state.year, state.month, 1)),
    end: toISODate(new Date(state.year, state.month + 1, 1)),
  });
  const daysInMonth = () => new Date(state.year, state.month + 1, 0).getDate();

  // ---------------------------------------------------------------
  //  Autenticação
  // ---------------------------------------------------------------
  function authMsg(text, type = '') {
    const el = $('auth-msg');
    el.textContent = text;
    el.className = `msg ${type}`;
  }

  function translateAuthError(err) {
    const m = err?.message || '';
    if (/invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
    if (/email not confirmed/i.test(m)) return 'Confirme seu e-mail (veja sua caixa de entrada) antes de entrar.';
    if (/already registered/i.test(m)) return 'Este e-mail já está cadastrado. Faça login.';
    if (/password should be at least/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
    if (/rate limit/i.test(m)) return 'Muitas tentativas. Aguarde um pouco e tente novamente.';
    return m || 'Erro inesperado. Tente novamente.';
  }

  $('auth-toggle').addEventListener('click', (e) => {
    e.preventDefault();
    state.signup = !state.signup;
    $('auth-submit').textContent = state.signup ? 'Criar conta' : 'Entrar';
    $('auth-subtitle').textContent = state.signup ? 'Crie sua conta para começar' : 'Entre para acessar seus gastos';
    $('auth-toggle-text').textContent = state.signup ? 'Já tem conta?' : 'Não tem conta?';
    $('auth-toggle').textContent = state.signup ? 'Entrar' : 'Criar conta';
    $('auth-password').autocomplete = state.signup ? 'new-password' : 'current-password';
    authMsg('');
  });

  $('auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('auth-email').value.trim();
    const password = $('auth-password').value;
    const btn = $('auth-submit');
    btn.disabled = true;
    authMsg('');
    try {
      if (state.signup) {
        // Cria o usuário já confirmado direto no Authentication (sem e-mail)
        const { error: createError } = await sb.rpc('create_user_no_email', { p_email: email, p_password: password });
        if (createError) {
          if (/could not find the function/i.test(createError.message))
            throw new Error('Função de cadastro não encontrada. Rode o arquivo supabase/schema.sql no Supabase.');
          throw createError;
        }
      }
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } catch (err) {
      authMsg(translateAuthError(err), 'error');
    } finally {
      btn.disabled = false;
    }
  });

  $('logout').addEventListener('click', () => sb.auth.signOut());

  sb.auth.onAuthStateChange((event, session) => {
    const user = session?.user || null;
    // Ignora renovações de token do mesmo usuário
    if (event !== 'INITIAL_SESSION' && user?.id === state.user?.id) return;
    state.user = user;
    // setTimeout evita chamar o Supabase de dentro do callback de auth
    setTimeout(() => (user ? showApp() : showAuth()), 0);
  });

  function showAuth() {
    $('app').classList.add('hidden');
    $('auth-screen').classList.remove('hidden');
    $('auth-password').value = '';
    state.fixed = [];
    state.daily = [];
    state.income = [];
    state.fixedIncome = [];
  }

  function showApp() {
    $('auth-screen').classList.add('hidden');
    $('app').classList.remove('hidden');
    $('user-email').textContent = state.user.email;
    resetDailyForm();
    resetFixedForm();
    resetIncomeForm();
    resetFixedIncomeForm();
    resetUberForm();
    loadAll();
  }

  // ---------------------------------------------------------------
  //  Dados
  // ---------------------------------------------------------------
  async function loadAll() {
    renderMonthLabel();
    const { start, end } = monthRange();
    const [fixedRes, dailyRes, incomeRes, fixedIncomeRes] = await Promise.all([
      sb.from('fixed_expenses').select('*').order('due_day', { ascending: true, nullsFirst: false }).order('created_at'),
      sb
        .from('daily_expenses')
        .select('*')
        .gte('spent_on', start)
        .lt('spent_on', end)
        .order('spent_on', { ascending: false })
        .order('created_at', { ascending: false }),
      sb
        .from('incomes')
        .select('*')
        .gte('received_on', start)
        .lt('received_on', end)
        .order('received_on', { ascending: false })
        .order('created_at', { ascending: false }),
      sb.from('fixed_incomes').select('*').order('receive_day', { ascending: true, nullsFirst: false }).order('created_at'),
    ]);

    const error = fixedRes.error || dailyRes.error || incomeRes.error || fixedIncomeRes.error;
    if (error) {
      console.error(error);
      toast(
        /relation .* does not exist|Could not find the table/i.test(error.message)
          ? 'Tabelas não encontradas. Rode o arquivo supabase/schema.sql no Supabase.'
          : 'Erro ao carregar dados: ' + error.message,
        'error'
      );
      return;
    }
    state.fixed = fixedRes.data;
    state.daily = dailyRes.data;
    state.income = incomeRes.data;
    state.fixedIncome = fixedIncomeRes.data;
    render();
  }

  // ---------------------------------------------------------------
  //  Renderização
  // ---------------------------------------------------------------
  function render() {
    renderMonthLabel();
    renderSummary();
    renderDaily();
    renderFixed();
    renderIncome();
    renderFixedIncome();
    renderUber();
    renderCategories();
    renderReports();
  }

  function renderMonthLabel() {
    const label = new Date(state.year, state.month, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    $('month-label').textContent = label.charAt(0).toUpperCase() + label.slice(1);
  }

  function renderSummary() {
    const activeFixed = state.fixed.filter((f) => f.active);
    const fixedTotal = sum(activeFixed);
    const dailyTotal = sum(state.daily);

    $('sum-fixed').textContent = fmt(fixedTotal);
    $('sum-fixed-hint').textContent = `${activeFixed.length} ${activeFixed.length === 1 ? 'conta ativa' : 'contas ativas'}`;
    $('sum-daily').textContent = fmt(dailyTotal);
    $('sum-daily-hint').textContent = `${state.daily.length} ${state.daily.length === 1 ? 'lançamento' : 'lançamentos'}`;
    $('sum-total').textContent = fmt(fixedTotal + dailyTotal);

    const activeFixedIncome = state.fixedIncome.filter((f) => f.active);
    const fixedIncomeTotal = sum(activeFixedIncome);
    const variableIncomeTotal = sum(state.income);
    const incomeTotal = fixedIncomeTotal + variableIncomeTotal;
    const balance = incomeTotal - fixedTotal - dailyTotal;
    $('sum-income').textContent = fmt(incomeTotal);
    $('sum-income-hint').textContent = `fixos ${fmt(fixedIncomeTotal)} + outros ${fmt(variableIncomeTotal)}`;
    $('sum-balance').textContent = fmt(balance);
    $('balance-card').classList.toggle('is-negative', balance < 0);

    if (isCurrentMonth()) {
      const today = toISODate(new Date());
      const todayTotal = sum(state.daily.filter((e) => e.spent_on === today));
      const elapsed = new Date().getDate();
      $('sum-today-label').textContent = 'Gasto hoje';
      $('sum-today').textContent = fmt(todayTotal);
      $('sum-today-hint').textContent = `média de ${fmt(dailyTotal / elapsed)} por dia`;
    } else {
      $('sum-today-label').textContent = 'Média por dia';
      $('sum-today').textContent = fmt(dailyTotal / daysInMonth());
      $('sum-today-hint').textContent = 'gastos do dia a dia';
    }
  }

  function formatDay(iso) {
    const d = parseISODate(iso);
    const today = new Date();
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    if (iso === toISODate(today)) return 'Hoje';
    if (iso === toISODate(yesterday)) return 'Ontem';
    return d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
  }

  function renderDaily() {
    const list = $('daily-list');
    if (!state.daily.length) {
      list.innerHTML = '<div class="empty">Nenhum gasto lançado neste mês.<br>Use o formulário acima para adicionar.</div>';
      return;
    }
    const groups = new Map();
    for (const e of state.daily) {
      if (!groups.has(e.spent_on)) groups.set(e.spent_on, []);
      groups.get(e.spent_on).push(e);
    }
    list.innerHTML = [...groups]
      .map(
        ([date, items]) => `
        <div class="day-group">
          <div class="day-header"><span>${esc(formatDay(date))}</span><span>${fmt(sum(items))}</span></div>
          ${items
            .map(
              (e) => `
            <div class="item">
              <span class="item-icon">${catIcon(e.category)}</span>
              <div class="item-main">
                <span class="item-title">${esc(e.description)}</span>
                <span class="item-sub">${esc(e.category)}</span>
              </div>
              <span class="item-amount">${fmt(e.amount)}</span>
              <div class="item-actions">
                <button class="icon-btn" data-action="edit" data-id="${e.id}" title="Editar">✏️</button>
                <button class="icon-btn" data-action="delete" data-id="${e.id}" title="Excluir">🗑️</button>
              </div>
            </div>`
            )
            .join('')}
        </div>`
      )
      .join('');
  }

  function renderFixed() {
    const list = $('fixed-list');
    if (!state.fixed.length) {
      list.innerHTML = '<div class="empty">Nenhum gasto fixo cadastrado.<br>Ex: aluguel, internet, academia...</div>';
      return;
    }
    list.innerHTML = state.fixed
      .map(
        (f) => `
      <div class="item ${f.active ? '' : 'inactive'}">
        <span class="item-icon">${catIcon(f.category)}</span>
        <div class="item-main">
          <span class="item-title">${esc(f.description)}</span>
          <span class="item-sub">${esc(f.category)}${f.due_day ? ` · vence dia ${f.due_day}` : ''}${f.active ? '' : ' · inativo'}</span>
        </div>
        <span class="item-amount">${fmt(f.amount)}</span>
        <div class="item-actions">
          <label class="switch" title="${f.active ? 'Ativo (clique para desativar)' : 'Inativo (clique para ativar)'}">
            <input type="checkbox" data-action="toggle" data-id="${f.id}" ${f.active ? 'checked' : ''} />
            <span></span>
          </label>
          <button class="icon-btn" data-action="edit" data-id="${f.id}" title="Editar">✏️</button>
          <button class="icon-btn" data-action="delete" data-id="${f.id}" title="Excluir">🗑️</button>
        </div>
      </div>`
      )
      .join('');
  }

  function renderIncome() {
    const list = $('income-list');
    if (!state.income.length) {
      list.innerHTML = '<div class="empty">Nenhum ganho lançado neste mês.<br>Ex: salário, freela, vendas...</div>';
      return;
    }
    const groups = new Map();
    for (const e of state.income) {
      if (!groups.has(e.received_on)) groups.set(e.received_on, []);
      groups.get(e.received_on).push(e);
    }
    list.innerHTML = [...groups]
      .map(
        ([date, items]) => `
        <div class="day-group">
          <div class="day-header"><span>${esc(formatDay(date))}</span><span class="positive">+ ${fmt(sum(items))}</span></div>
          ${items
            .map(
              (e) => `
            <div class="item">
              <span class="item-icon">${catIcon(e.category)}</span>
              <div class="item-main">
                <span class="item-title">${esc(e.description)}</span>
                <span class="item-sub">${esc(e.category)}</span>
              </div>
              <span class="item-amount positive">${fmt(e.amount)}</span>
              <div class="item-actions">
                <button class="icon-btn" data-action="edit" data-id="${e.id}" title="Editar">✏️</button>
                <button class="icon-btn" data-action="delete" data-id="${e.id}" title="Excluir">🗑️</button>
              </div>
            </div>`
            )
            .join('')}
        </div>`
      )
      .join('');
  }

  function renderFixedIncome() {
    const list = $('fincome-list');
    if (!state.fixedIncome.length) {
      list.innerHTML = '<div class="empty">Nenhum ganho fixo cadastrado.<br>Ex: salário, aluguel recebido, pensão...</div>';
      return;
    }
    list.innerHTML = state.fixedIncome
      .map(
        (f) => `
      <div class="item ${f.active ? '' : 'inactive'}">
        <span class="item-icon">${catIcon(f.category)}</span>
        <div class="item-main">
          <span class="item-title">${esc(f.description)}</span>
          <span class="item-sub">${esc(f.category)}${f.receive_day ? ` · recebe dia ${f.receive_day}` : ''}${f.active ? '' : ' · inativo'}</span>
        </div>
        <span class="item-amount positive">${fmt(f.amount)}</span>
        <div class="item-actions">
          <label class="switch" title="${f.active ? 'Ativo (clique para desativar)' : 'Inativo (clique para ativar)'}">
            <input type="checkbox" data-action="toggle" data-id="${f.id}" ${f.active ? 'checked' : ''} />
            <span></span>
          </label>
          <button class="icon-btn" data-action="edit" data-id="${f.id}" title="Editar">✏️</button>
          <button class="icon-btn" data-action="delete" data-id="${f.id}" title="Excluir">🗑️</button>
        </div>
      </div>`
      )
      .join('');
  }

  function renderCategories() {
    const totals = new Map();
    const add = (cat, v) => totals.set(cat, (totals.get(cat) || 0) + Number(v));
    state.fixed.filter((f) => f.active).forEach((f) => add(f.category, f.amount));
    state.daily.forEach((e) => add(e.category, e.amount));

    const grand = [...totals.values()].reduce((a, b) => a + b, 0);
    const chart = $('category-chart');
    $('category-subtitle').textContent = 'Fixos ativos + gastos do dia a dia no mês';

    if (!grand) {
      chart.innerHTML = '<div class="empty">Sem gastos para mostrar.</div>';
      return;
    }
    chart.innerHTML = [...totals]
      .sort((a, b) => b[1] - a[1])
      .map(([cat, value]) => {
        const pct = (value / grand) * 100;
        return `
        <div class="cat-row">
          <div class="cat-head"><span>${catIcon(cat)} ${esc(cat)}</span><span>${fmt(value)}</span></div>
          <div class="cat-bar"><div style="width:${pct.toFixed(1)}%"></div></div>
          <div class="cat-pct">${pct.toFixed(1).replace('.', ',')}%</div>
        </div>`;
      })
      .join('');
  }

  // ---------------------------------------------------------------
  //  Formulário: gastos do dia
  // ---------------------------------------------------------------
  function fillCategorySelect(select, selected = 'Alimentação', categories = CATEGORIES) {
    select.innerHTML = categories.map(
      (c) => `<option value="${c.name}" ${c.name === selected ? 'selected' : ''}>${c.icon} ${c.name}</option>`
    ).join('');
  }

  function defaultDate() {
    return isCurrentMonth() ? toISODate(new Date()) : toISODate(new Date(state.year, state.month, 1));
  }

  function resetDailyForm() {
    const keepCategory = $('daily-category').value || 'Alimentação';
    $('daily-form').reset();
    $('daily-id').value = '';
    fillCategorySelect($('daily-category'), keepCategory);
    $('daily-date').value = defaultDate();
    $('daily-submit').textContent = 'Adicionar gasto';
    $('daily-cancel').classList.add('hidden');
  }

  $('daily-cancel').addEventListener('click', resetDailyForm);

  $('daily-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('daily-id').value;
    const payload = {
      description: $('daily-desc').value.trim(),
      amount: Number($('daily-amount').value),
      category: $('daily-category').value,
      spent_on: $('daily-date').value,
    };
    if (!payload.description) return toast('Informe uma descrição.', 'error');
    if (!(payload.amount > 0)) return toast('Informe um valor maior que zero.', 'error');

    const btn = $('daily-submit');
    btn.disabled = true;
    const { error } = id
      ? await sb.from('daily_expenses').update(payload).eq('id', id)
      : await sb.from('daily_expenses').insert(payload);
    btn.disabled = false;

    if (error) return toast('Erro ao salvar: ' + error.message, 'error');
    toast(id ? 'Gasto atualizado!' : 'Gasto adicionado!', 'ok');

    // Se o gasto for de outro mês, navega até ele
    const d = parseISODate(payload.spent_on);
    if (d.getFullYear() !== state.year || d.getMonth() !== state.month) {
      state.year = d.getFullYear();
      state.month = d.getMonth();
    }
    resetDailyForm();
    loadAll();
  });

  $('daily-list').addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const item = state.daily.find((x) => x.id === btn.dataset.id);
    if (!item) return;

    if (btn.dataset.action === 'edit') {
      $('daily-id').value = item.id;
      $('daily-desc').value = item.description;
      $('daily-amount').value = item.amount;
      fillCategorySelect($('daily-category'), item.category);
      $('daily-date').value = item.spent_on;
      $('daily-submit').textContent = 'Salvar alterações';
      $('daily-cancel').classList.remove('hidden');
      $('daily-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
      $('daily-desc').focus();
    }

    if (btn.dataset.action === 'delete') {
      if (!confirm(`Excluir "${item.description}" (${fmt(item.amount)})?`)) return;
      const { error } = await sb.from('daily_expenses').delete().eq('id', item.id);
      if (error) return toast('Erro ao excluir: ' + error.message, 'error');
      toast('Gasto excluído.', 'ok');
      if ($('daily-id').value === item.id) resetDailyForm();
      loadAll();
    }
  });

  // ---------------------------------------------------------------
  //  Formulário: gastos fixos
  // ---------------------------------------------------------------
  function resetFixedForm() {
    $('fixed-form').reset();
    $('fixed-id').value = '';
    fillCategorySelect($('fixed-category'), 'Moradia');
    $('fixed-submit').textContent = 'Adicionar gasto fixo';
    $('fixed-cancel').classList.add('hidden');
  }

  $('fixed-cancel').addEventListener('click', resetFixedForm);

  $('fixed-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('fixed-id').value;
    const dueRaw = $('fixed-due').value;
    const payload = {
      description: $('fixed-desc').value.trim(),
      amount: Number($('fixed-amount').value),
      category: $('fixed-category').value,
      due_day: dueRaw ? Number(dueRaw) : null,
    };
    if (!payload.description) return toast('Informe uma descrição.', 'error');
    if (!(payload.amount >= 0)) return toast('Informe um valor válido.', 'error');
    if (payload.due_day !== null && (payload.due_day < 1 || payload.due_day > 31))
      return toast('O dia de vencimento deve ser entre 1 e 31.', 'error');

    const btn = $('fixed-submit');
    btn.disabled = true;
    const { error } = id
      ? await sb.from('fixed_expenses').update(payload).eq('id', id)
      : await sb.from('fixed_expenses').insert(payload);
    btn.disabled = false;

    if (error) return toast('Erro ao salvar: ' + error.message, 'error');
    toast(id ? 'Gasto fixo atualizado!' : 'Gasto fixo adicionado!', 'ok');
    resetFixedForm();
    loadAll();
  });

  $('fixed-list').addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const item = state.fixed.find((x) => x.id === btn.dataset.id);
    if (!item) return;

    if (btn.dataset.action === 'edit') {
      $('fixed-id').value = item.id;
      $('fixed-desc').value = item.description;
      $('fixed-amount').value = item.amount;
      fillCategorySelect($('fixed-category'), item.category);
      $('fixed-due').value = item.due_day ?? '';
      $('fixed-submit').textContent = 'Salvar alterações';
      $('fixed-cancel').classList.remove('hidden');
      $('fixed-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
      $('fixed-desc').focus();
    }

    if (btn.dataset.action === 'delete') {
      if (!confirm(`Excluir o gasto fixo "${item.description}"?\nDica: você pode apenas desativá-lo para manter o registro.`)) return;
      const { error } = await sb.from('fixed_expenses').delete().eq('id', item.id);
      if (error) return toast('Erro ao excluir: ' + error.message, 'error');
      toast('Gasto fixo excluído.', 'ok');
      if ($('fixed-id').value === item.id) resetFixedForm();
      loadAll();
    }
  });

  $('fixed-list').addEventListener('change', async (e) => {
    const input = e.target.closest('input[data-action="toggle"]');
    if (!input) return;
    const item = state.fixed.find((x) => x.id === input.dataset.id);
    if (!item) return;
    const active = input.checked;
    const { error } = await sb.from('fixed_expenses').update({ active }).eq('id', item.id);
    if (error) {
      input.checked = !active;
      return toast('Erro ao atualizar: ' + error.message, 'error');
    }
    item.active = active;
    render();
  });

  // ---------------------------------------------------------------
  //  Formulário: ganhos
  // ---------------------------------------------------------------
  function resetIncomeForm() {
    const keepCategory = $('income-category').value || 'Salário';
    $('income-form').reset();
    $('income-id').value = '';
    fillCategorySelect($('income-category'), keepCategory, INCOME_CATEGORIES);
    $('income-date').value = defaultDate();
    $('income-submit').textContent = 'Adicionar ganho';
    $('income-cancel').classList.add('hidden');
  }

  $('income-cancel').addEventListener('click', resetIncomeForm);

  $('income-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('income-id').value;
    const payload = {
      description: $('income-desc').value.trim(),
      amount: Number($('income-amount').value),
      category: $('income-category').value,
      received_on: $('income-date').value,
    };
    if (!payload.description) return toast('Informe uma descrição.', 'error');
    if (!(payload.amount > 0)) return toast('Informe um valor maior que zero.', 'error');

    const btn = $('income-submit');
    btn.disabled = true;
    const { error } = id
      ? await sb.from('incomes').update(payload).eq('id', id)
      : await sb.from('incomes').insert(payload);
    btn.disabled = false;

    if (error) {
      if (/Could not find the table|relation .* does not exist/i.test(error.message))
        return toast('Tabela de ganhos não encontrada. Rode o SQL dos ganhos no Supabase.', 'error');
      return toast('Erro ao salvar: ' + error.message, 'error');
    }
    toast(id ? 'Ganho atualizado!' : 'Ganho adicionado!', 'ok');

    const d = parseISODate(payload.received_on);
    if (d.getFullYear() !== state.year || d.getMonth() !== state.month) {
      state.year = d.getFullYear();
      state.month = d.getMonth();
    }
    resetIncomeForm();
    loadAll();
  });

  $('income-list').addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const item = state.income.find((x) => x.id === btn.dataset.id);
    if (!item) return;

    if (btn.dataset.action === 'edit') {
      $('income-id').value = item.id;
      $('income-desc').value = item.description;
      $('income-amount').value = item.amount;
      fillCategorySelect($('income-category'), item.category, INCOME_CATEGORIES);
      $('income-date').value = item.received_on;
      $('income-submit').textContent = 'Salvar alterações';
      $('income-cancel').classList.remove('hidden');
      $('income-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
      $('income-desc').focus();
    }

    if (btn.dataset.action === 'delete') {
      if (!confirm(`Excluir o ganho "${item.description}" (${fmt(item.amount)})?`)) return;
      const { error } = await sb.from('incomes').delete().eq('id', item.id);
      if (error) return toast('Erro ao excluir: ' + error.message, 'error');
      toast('Ganho excluído.', 'ok');
      if ($('income-id').value === item.id) resetIncomeForm();
      loadAll();
    }
  });

  // ---------------------------------------------------------------
  //  Formulário: ganhos fixos
  // ---------------------------------------------------------------
  function resetFixedIncomeForm() {
    $('fincome-form').reset();
    $('fincome-id').value = '';
    fillCategorySelect($('fincome-category'), 'Salário', INCOME_CATEGORIES);
    $('fincome-submit').textContent = 'Adicionar ganho fixo';
    $('fincome-cancel').classList.add('hidden');
  }

  $('fincome-cancel').addEventListener('click', resetFixedIncomeForm);

  $('fincome-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('fincome-id').value;
    const dayRaw = $('fincome-day').value;
    const payload = {
      description: $('fincome-desc').value.trim(),
      amount: Number($('fincome-amount').value),
      category: $('fincome-category').value,
      receive_day: dayRaw ? Number(dayRaw) : null,
    };
    if (!payload.description) return toast('Informe uma descrição.', 'error');
    if (!(payload.amount >= 0)) return toast('Informe um valor válido.', 'error');
    if (payload.receive_day !== null && (payload.receive_day < 1 || payload.receive_day > 31))
      return toast('O dia do recebimento deve ser entre 1 e 31.', 'error');

    const btn = $('fincome-submit');
    btn.disabled = true;
    const { error } = id
      ? await sb.from('fixed_incomes').update(payload).eq('id', id)
      : await sb.from('fixed_incomes').insert(payload);
    btn.disabled = false;

    if (error) return toast('Erro ao salvar: ' + error.message, 'error');
    toast(id ? 'Ganho fixo atualizado!' : 'Ganho fixo adicionado!', 'ok');
    resetFixedIncomeForm();
    loadAll();
  });

  $('fincome-list').addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const item = state.fixedIncome.find((x) => x.id === btn.dataset.id);
    if (!item) return;

    if (btn.dataset.action === 'edit') {
      $('fincome-id').value = item.id;
      $('fincome-desc').value = item.description;
      $('fincome-amount').value = item.amount;
      fillCategorySelect($('fincome-category'), item.category, INCOME_CATEGORIES);
      $('fincome-day').value = item.receive_day ?? '';
      $('fincome-submit').textContent = 'Salvar alterações';
      $('fincome-cancel').classList.remove('hidden');
      $('fincome-form').scrollIntoView({ behavior: 'smooth', block: 'center' });
      $('fincome-desc').focus();
    }

    if (btn.dataset.action === 'delete') {
      if (!confirm(`Excluir o ganho fixo "${item.description}"?\nDica: você pode apenas desativá-lo para manter o registro.`)) return;
      const { error } = await sb.from('fixed_incomes').delete().eq('id', item.id);
      if (error) return toast('Erro ao excluir: ' + error.message, 'error');
      toast('Ganho fixo excluído.', 'ok');
      if ($('fincome-id').value === item.id) resetFixedIncomeForm();
      loadAll();
    }
  });

  $('fincome-list').addEventListener('change', async (e) => {
    const input = e.target.closest('input[data-action="toggle"]');
    if (!input) return;
    const item = state.fixedIncome.find((x) => x.id === input.dataset.id);
    if (!item) return;
    const active = input.checked;
    const { error } = await sb.from('fixed_incomes').update({ active }).eq('id', item.id);
    if (error) {
      input.checked = !active;
      return toast('Erro ao atualizar: ' + error.message, 'error');
    }
    item.active = active;
    render();
  });

  // ---------------------------------------------------------------
  //  Uber: meta diária
  // ---------------------------------------------------------------
  // Gasto avulso (não combustível) a partir deste valor, e 5x acima da mediana,
  // é tratado como pontual (manutenção, material...) e fica fora da média diária.
  const ONE_OFF_MIN = 200;
  const ONE_OFF_FACTOR = 5;
  const MAINTENANCE_PCT = 0.05;

  const REF_KEY = 'uber-referencia';
  const loadRef = () => {
    try {
      return { revenue: 290, fuel: 90, ...JSON.parse(localStorage.getItem(REF_KEY) || '{}') };
    } catch {
      return { revenue: 290, fuel: 90 };
    }
  };
  let uberRef = loadRef();
  $('ref-revenue').value = uberRef.revenue;
  $('ref-fuel').value = uberRef.fuel;
  ['ref-revenue', 'ref-fuel'].forEach((id) =>
    $(id).addEventListener('change', () => {
      uberRef = { revenue: Number($('ref-revenue').value) || 0, fuel: Number($('ref-fuel').value) || 0 };
      localStorage.setItem(REF_KEY, JSON.stringify(uberRef));
      renderUber();
    })
  );

  const isUber = (e) => e.category === 'Uber' || /uber/i.test(e.description);
  const isFuel = (e) => e.category === 'Combustível';

  function uberByDay(untilIso) {
    const map = new Map();
    for (const e of state.income) {
      if (!isUber(e) || (untilIso && e.received_on > untilIso)) continue;
      map.set(e.received_on, (map.get(e.received_on) || 0) + Number(e.amount));
    }
    return map;
  }

  function computeUberGoal() {
    const today = new Date();
    const todayIso = toISODate(today);
    const D = today.getDate();
    const N = daysInMonth();

    // Faturamento da Uber no mês
    const byDay = uberByDay(todayIso);
    const uberTotal = [...byDay.values()].reduce((a, b) => a + b, 0);
    const uberDays = byDay.size;
    const bestDay = uberDays ? Math.max(...byDay.values()) : 0;

    // Dias de trabalho restantes, ajustados pela frequência real
    const elapsedBefore = D - 1;
    const uberDaysBefore = [...byDay.keys()].filter((d) => d < todayIso).length;
    let freq = 1;
    let freqNote = '';
    if (elapsedBefore > 0 && uberDaysBefore > 0) freq = Math.min(1, uberDaysBefore / elapsedBefore);
    else freqNote = 'Ainda não há dias rodados lançados antes de hoje neste mês; considerei todos os dias restantes.';
    const daysRemaining = N - D + 1; // inclui hoje
    const workDays = Math.max(1, Math.round(daysRemaining * freq));

    // Fixos
    const fixedExp = state.fixed.filter((f) => f.active);
    const fixedExpRemaining = fixedExp.filter((f) => f.due_day && f.due_day >= D).sort((a, b) => a.due_day - b.due_day);
    const fixedExpDue = fixedExp.filter((f) => !f.due_day || f.due_day < D);
    const fixedInc = state.fixedIncome.filter((f) => f.active);
    const fixedIncToReceive = fixedInc.filter((f) => f.receive_day && f.receive_day > D);
    const fixedIncReceived = fixedInc.filter((f) => !f.receive_day || f.receive_day <= D);
    const noDueDay = fixedExp.filter((f) => !f.due_day);

    // Gastos do dia a dia até hoje
    const dailyToDate = state.daily.filter((e) => e.spent_on <= todayIso);
    const fuel = dailyToDate.filter(isFuel);
    const nonFuel = dailyToDate.filter((e) => !isFuel(e));
    const sorted = nonFuel.map((e) => Number(e.amount)).sort((a, b) => a - b);
    const median = sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : 0; // mediana inferior
    const oneOffLimit = Math.max(ONE_OFF_MIN, median * ONE_OFF_FACTOR);
    const oneOff = nonFuel.filter((e) => Number(e.amount) >= oneOffLimit);
    const regular = nonFuel.filter((e) => Number(e.amount) < oneOffLimit);
    const dailyAvg = sum(regular) / D;
    const daysAfterToday = N - D;
    const dailyProjection = dailyAvg * daysAfterToday;

    // Combustível por dia rodado
    const fuelTotal = sum(fuel);
    const fuelFromData = uberDays > 0 && fuelTotal > 0;
    const fuelPerDay = fuelFromData ? fuelTotal / uberDays : uberRef.fuel;

    // Saldo do mês até agora
    const incomeToDate = sum(state.income.filter((e) => e.received_on <= todayIso)) + sum(fixedIncReceived);
    const spentToDate = sum(dailyToDate) + sum(fixedExpDue);
    const balance = incomeToDate - spentToDate;
    const deficit = Math.max(0, -balance);

    // Metas
    const fixedRemTotal = sum(fixedExpRemaining);
    const fixedIncTotal = sum(fixedIncToReceive);
    const needIdeal = fixedRemTotal + dailyProjection + deficit - fixedIncTotal;
    const needMin = fixedRemTotal - fixedIncTotal;
    const metaIdeal = Math.max(0, needIdeal) / workDays + fuelPerDay;
    const metaMin = Math.max(0, needMin) / workDays + fuelPerDay;
    const unrealistic = bestDay > 0 ? metaIdeal > bestDay : uberRef.revenue > 0 && metaIdeal > uberRef.revenue * 1.3;

    // Gastos não identificados
    const unidentified = dailyToDate.filter((e) => /identificad/i.test(e.description) || /identificad/i.test(e.category));
    const unidentifiedShare = sum(dailyToDate) ? sum(unidentified) / sum(dailyToDate) : 0;

    return {
      D, N, uberTotal, uberDays, bestDay, freq, freqNote, daysRemaining, workDays,
      fixedExpRemaining, fixedRemTotal, fixedIncToReceive, fixedIncTotal, noDueDay,
      dailyAvg, daysAfterToday, dailyProjection, oneOff, oneOffLimit,
      fuelPerDay, fuelFromData, balance, deficit, needIdeal,
      metaIdeal, metaMin, unrealistic, unidentified, unidentifiedShare,
    };
  }

  function renderUber() {
    const box = $('uber-goal');

    if (!isCurrentMonth()) {
      const byDay = uberByDay();
      const total = [...byDay.values()].reduce((a, b) => a + b, 0);
      box.innerHTML = `
        <div class="goal-alt">A meta diária é calculada só para o mês atual.
          Neste mês a Uber faturou <strong>${fmt(total)}</strong> em ${byDay.size} ${byDay.size === 1 ? 'dia' : 'dias'}${
            byDay.size ? ` (média de <strong>${fmt(total / byDay.size)}</strong> por dia rodado, melhor dia ${fmt(Math.max(...byDay.values()))})` : ''
          }.</div>`;
      return;
    }

    const g = computeUberGoal();
    const sobra = g.metaIdeal - g.fuelPerDay;

    let compare = '';
    if (uberRef.revenue > 0) {
      const diff = g.metaIdeal - uberRef.revenue;
      compare = Math.abs(diff) < 5
        ? ' · na sua média habitual'
        : ` · ${fmt(Math.abs(diff))} ${diff > 0 ? 'acima' : 'abaixo'} da sua média habitual`;
    }

    const notes = [];
    const next = g.fixedExpRemaining[0];
    notes.push(
      next
        ? `Próximo vencimento: <strong>${esc(next.description)}</strong> — ${fmt(next.amount)}, ${next.due_day === g.D ? '<strong>vence hoje</strong>' : `dia ${next.due_day}`}.`
        : 'Nenhum gasto fixo com vencimento a partir de hoje neste mês.'
    );
    const monthLeft = g.metaIdeal * g.workDays;
    notes.push(
      `Faturado na Uber no mês: <strong>${fmt(g.uberTotal)}</strong> em ${g.uberDays} ${g.uberDays === 1 ? 'dia' : 'dias'}` +
        `${g.uberDays ? ` (média ${fmt(g.uberTotal / g.uberDays)}/dia)` : ''}. ` +
        `Faltam <strong>${fmt(monthLeft)}</strong> para a meta do mês.`
    );
    if (g.balance < 0)
      notes.push(`<span class="alert">⚠️ Saldo do mês até agora está negativo em ${fmt(-g.balance)}. Esse valor já está incluído na meta.</span>`);
    if (g.unidentifiedShare > 0.15)
      notes.push(`<span class="alert">⚠️ ${fmt(sum(g.unidentified))} em gastos "não identificados" (${Math.round(g.unidentifiedShare * 100)}% do dia a dia). Vale revisar.</span>`);
    if (g.fuelFromData && uberRef.fuel > 0 && g.fuelPerDay > uberRef.fuel * 1.15)
      notes.push(`<span class="alert">⚠️ Combustível em ${fmt(g.fuelPerDay)} por dia rodado, acima da sua referência de ${fmt(uberRef.fuel)}.</span>`);
    if (g.noDueDay.length)
      notes.push(`<span class="muted">${g.noDueDay.length} gasto(s) fixo(s) sem dia de vencimento foram considerados já pagos. Cadastre o dia para a meta ficar mais precisa.</span>`);
    const avgRevenue = g.uberDays ? g.uberTotal / g.uberDays : uberRef.revenue;
    if (avgRevenue > 0)
      notes.push(
        `<span class="muted">Sugestão: separe cerca de ${fmt(avgRevenue * MAINTENANCE_PCT)} por dia rodado (5% do faturamento) para manutenção do carro. Não entra na meta.</span>`
      );

    const alt = g.unrealistic
      ? `<div class="goal-alt">A meta completa está acima do que você costuma faturar${g.bestDay ? ` (melhor dia do mês: ${fmt(g.bestDay)})` : ''}. Duas opções:<br>
           <strong>Meta mínima: ${fmt(g.metaMin)}/dia</strong>: cobre só os gastos fixos que ainda vão vencer (+ combustível).<br>
           <strong>Meta ideal: ${fmt(g.metaIdeal)}/dia</strong>: cobre tudo, incluindo ${g.deficit ? 'o déficit e ' : ''}a projeção do dia a dia.</div>`
      : g.needIdeal <= 0
        ? '<div class="goal-alt">Os gastos do mês já estão cobertos. O que você rodar a partir de agora, tirando o combustível, é sobra.</div>'
        : '';

    const row = (label, value, cls = '') => `<tr class="${cls}"><td>${label}</td><td>${value}</td></tr>`;
    const oneOffList = g.oneOff.length
      ? g.oneOff.map((e) => `${esc(e.description)} (${fmt(e.amount)})`).join(', ')
      : 'nenhum';

    box.innerHTML = `
      <div class="goal-card">
        <div class="goal-main">
          <span class="label">🎯 Meta de hoje</span>
          <strong>${fmt(g.metaIdeal)}</strong>
          <span class="hint">bruto na Uber${compare}</span>
        </div>
        <div class="goal-stats">
          <div>⛽ Combustível estimado<strong>${fmt(g.fuelPerDay)}</strong></div>
          <div>💰 Sobra estimada<strong>${fmt(sobra)}</strong></div>
          <div>📅 Dias de trabalho considerados<strong>${g.workDays}</strong></div>
        </div>
      </div>
      ${alt}
      <ul class="goal-notes">${notes.map((n) => `<li>${n}</li>`).join('')}</ul>
      <details class="goal-details">
        <summary>Como a meta foi calculada</summary>
        <table>
          ${row(`Gastos fixos a vencer (dia ${g.D} em diante)`, fmt(g.fixedRemTotal))}
          ${row(`Projeção do dia a dia (${fmt(g.dailyAvg)}/dia × ${g.daysAfterToday} dias)`, fmt(g.dailyProjection))}
          ${row('Déficit atual do mês', fmt(g.deficit))}
          ${row('Ganhos fixos a receber', '− ' + fmt(g.fixedIncTotal))}
          ${row('Total necessário (sem combustível)', fmt(Math.max(0, g.needIdeal)), 'total')}
          ${row(`Dias de trabalho: ${g.daysRemaining} restantes × ${Math.round(g.freq * 100)}% de frequência`, g.workDays)}
          ${row(`Combustível por dia rodado (${g.fuelFromData ? 'média real do mês' : 'sua referência, sem dados no mês'})`, fmt(g.fuelPerDay))}
          ${row('Meta = total ÷ dias + combustível', fmt(g.metaIdeal), 'total')}
        </table>
        <p class="muted small">Saldo do mês até agora: ${fmt(g.balance)}${g.balance > 0 ? ' (positivo, fica como reserva e não reduz a meta)' : ''}.<br>
          Gastos pontuais fora da média (a partir de ${fmt(g.oneOffLimit)}): ${oneOffList}.${g.freqNote ? `<br>${g.freqNote}` : ''}</p>
      </details>`;
  }

  function resetUberForm() {
    $('uber-amount').value = '';
    $('uber-fuel').value = '';
    $('uber-date').value = defaultDate();
  }

  $('uber-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const date = $('uber-date').value;
    const amount = Number($('uber-amount').value);
    const fuelAmount = Number($('uber-fuel').value) || 0;
    if (!(amount > 0)) return toast('Informe o faturamento do dia.', 'error');
    if (fuelAmount < 0) return toast('Combustível inválido.', 'error');

    const btn = $('uber-submit');
    btn.disabled = true;
    const { error } = await sb
      .from('incomes')
      .insert({ description: 'Uber', category: 'Uber', amount, received_on: date });
    if (error) {
      btn.disabled = false;
      return toast('Erro ao salvar faturamento: ' + error.message, 'error');
    }
    if (fuelAmount > 0) {
      const { error: fuelError } = await sb
        .from('daily_expenses')
        .insert({ description: 'Combustível Uber', category: 'Combustível', amount: fuelAmount, spent_on: date });
      if (fuelError) toast('Faturamento salvo, mas o combustível deu erro: ' + fuelError.message, 'error');
      else toast('Dia registrado!', 'ok');
    } else {
      toast('Faturamento registrado!', 'ok');
    }
    btn.disabled = false;

    const d = parseISODate(date);
    if (d.getFullYear() !== state.year || d.getMonth() !== state.month) {
      state.year = d.getFullYear();
      state.month = d.getMonth();
    }
    resetUberForm();
    loadAll();
  });

  // ---------------------------------------------------------------
  //  Relatórios (gráficos em SVG)
  // ---------------------------------------------------------------
  const C = {
    s1: '#257de0', // azul: ganhos / Uber
    s2: '#f47230', // laranja: gastos
    s3: '#00b894',
    s4: '#f2a600',
    s5: '#ee7fac',
    other: '#a3a3a3',
    pos: '#257de0',
    neg: '#ec4647',
    grid: '#e7e7e7',
    axis: '#c2c2c2',
    ink2: '#666666',
  };
  const compactNum = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
  const fmtShort = (v) =>
    (v < 0 ? '-' : '') + 'R$ ' + (Math.abs(v) < 1000 ? Math.round(Math.abs(v)) : compactNum.format(Math.abs(v)));
  const monthShort = (d) => d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') + '/' + String(d.getFullYear()).slice(2);

  function niceScale(min, max, count = 4) {
    if (min === max) max = min + 100;
    const raw = (max - min) / count;
    const mag = 10 ** Math.floor(Math.log10(raw));
    const n = raw / mag;
    const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
    const lo = Math.floor(min / step) * step;
    const hi = Math.ceil(max / step) * step;
    const ticks = [];
    for (let t = lo; t <= hi + step / 2; t += step) ticks.push(Math.round(t * 100) / 100);
    return { lo, hi, ticks };
  }

  // Barra com cantos arredondados só na ponta do dado
  function barPath(x, y0, y1, w, r) {
    const h = Math.abs(y1 - y0);
    r = Math.min(r, h, w / 2);
    if (y1 <= y0)
      return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`;
    return `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
  }

  function barChart({ labels, series, tips, height = 220, showLabel = () => true, valueLabels = false, refLine = null, aria = '' }) {
    // Largura real do container: o texto do gráfico fica sempre em tamanho legível (1 unidade = 1px)
    const W = Math.max(280, Math.round($('reports').clientWidth) || 640);
    const narrow = W < 480;
    const H = height, L = narrow ? 50 : 58, R = 8, T = 16, B = 26;
    const pw = W - L - R, ph = H - T - B;
    const all = series.flatMap((s) => s.values).concat(refLine ? [refLine.value] : []);
    let vMin = Math.min(0, ...all), vMax = Math.max(0, ...all);
    if (valueLabels) {
      // folga para os rótulos de valor não encostarem nos eixos
      const span = vMax - vMin || 1;
      if (vMin < 0) vMin -= span * 0.15;
      if (vMax > 0) vMax += span * 0.08;
    }
    const { lo, hi, ticks } = niceScale(vMin, vMax);
    const y = (v) => T + ph - ((v - lo) / (hi - lo)) * ph;
    const n = labels.length;
    const band = pw / n;
    const pad = band * (n > 12 ? 0.25 : 0.35);
    const gw = band - pad;
    const bw = Math.max(1, (gw - 2 * (series.length - 1)) / series.length);

    let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(aria)}">`;
    for (const t of ticks)
      s += `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" stroke="${C.grid}" stroke-width="1"/>` +
        `<text class="tick" x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${esc(fmtShort(t))}</text>`;

    labels.forEach((lab, i) => {
      const gx = L + i * band + pad / 2;
      series.forEach((ser, j) => {
        const v = ser.values[i];
        if (!v) return;
        const x = gx + j * (bw + 2);
        const color = typeof ser.color === 'function' ? ser.color(v) : ser.color;
        s += `<path d="${barPath(x, y(0), y(v), bw, 4)}" fill="${color}"/>`;
        if (valueLabels) {
          const ly = v >= 0 ? y(v) - 5 : y(v) + 13;
          s += `<text class="val" x="${x + bw / 2}" y="${ly}" text-anchor="middle">${esc(fmtShort(v))}</text>`;
        }
      });
      if (showLabel(i))
        s += `<text class="tick" x="${L + i * band + band / 2}" y="${H - 8}" text-anchor="middle">${esc(lab)}</text>`;
    });

    s += `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="${C.axis}" stroke-width="1"/>`;
    if (refLine && refLine.value > 0)
      s += `<line x1="${L}" x2="${W - R}" y1="${y(refLine.value)}" y2="${y(refLine.value)}" stroke="#191919" stroke-width="1" opacity=".6"/>` +
        `<text class="tick" x="${W - R}" y="${y(refLine.value) - 5}" text-anchor="end" stroke="#ffffff" stroke-width="3" paint-order="stroke">${esc(refLine.label)}</text>`;
    // Áreas de hover (maiores que a barra)
    labels.forEach((_, i) => {
      s += `<rect class="hit" x="${L + i * band}" y="${T}" width="${band}" height="${ph}" data-tip="${esc(tips[i])}"/>`;
    });
    return s + '</svg>';
  }

  function donutChart(items, total) {
    const cx = 100, cy = 100, r = 92, ri = 58;
    let s = `<svg viewBox="0 0 200 200" role="img" aria-label="Gastos por categoria">`;
    if (items.length === 1) {
      const it = items[0];
      s += `<circle cx="${cx}" cy="${cy}" r="${(r + ri) / 2}" fill="none" stroke="${it.color}" stroke-width="${r - ri}" data-tip="${esc(`${it.name}\n${fmt(it.value)} (100%)`)}"/>`;
    } else {
      let a0 = -Math.PI / 2;
      for (const it of items) {
        const a1 = a0 + (it.value / total) * Math.PI * 2;
        const large = a1 - a0 > Math.PI ? 1 : 0;
        const p = (rad, a) => `${cx + rad * Math.cos(a)},${cy + rad * Math.sin(a)}`;
        const pct = ((it.value / total) * 100).toFixed(1).replace('.', ',');
        s += `<path d="M${p(r, a0)}A${r},${r} 0 ${large} 1 ${p(r, a1)}L${p(ri, a1)}A${ri},${ri} 0 ${large} 0 ${p(ri, a0)}Z"
          fill="${it.color}" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"
          data-tip="${esc(`${it.name}\n${fmt(it.value)} (${pct}%)`)}"/>`;
        a0 = a1;
      }
    }
    s += `<text x="${cx}" y="${cy - 2}" text-anchor="middle" style="font-size:17px;font-weight:700;fill:#191919">${esc(fmtShort(total))}</text>`;
    s += `<text x="${cx}" y="${cy + 16}" text-anchor="middle" style="font-size:11px;fill:${C.ink2}">total</text>`;
    return s + '</svg>';
  }

  const legend = (items) =>
    `<div class="legend">${items.map((i) => `<span><i class="swatch" style="background:${i.color}"></i>${esc(i.name)}</span>`).join('')}</div>`;

  const tableView = (head, rows) => `
    <details class="table-view"><summary>Ver tabela</summary>
      <table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    </details>`;

  let reportToken = 0;
  async function renderReports() {
    if (state.tab !== 'reports') return;
    const box = $('reports');
    const token = ++reportToken;
    box.classList.add('loading');

    // Últimos 6 meses até o mês selecionado
    const months = [];
    for (let i = 5; i >= 0; i--) months.push(new Date(state.year, state.month - i, 1));
    const start = toISODate(months[0]);
    const end = toISODate(new Date(state.year, state.month + 1, 1));
    const [dRes, iRes] = await Promise.all([
      sb.from('daily_expenses').select('amount, spent_on').gte('spent_on', start).lt('spent_on', end),
      sb.from('incomes').select('amount, received_on').gte('received_on', start).lt('received_on', end),
    ]);
    if (token !== reportToken) return; // chegou uma atualização mais nova
    box.classList.remove('loading');
    if (dRes.error || iRes.error) {
      box.innerHTML = `<div class="empty">Erro ao carregar relatórios: ${esc((dRes.error || iRes.error).message)}</div>`;
      return;
    }
    lastReport = { d: dRes.data, i: iRes.data, months };
    drawReports();
  }

  // Desenha os gráficos com os dados já carregados (também usado ao girar/redimensionar a tela)
  let lastReport = null;
  function drawReports() {
    if (!lastReport || state.tab !== 'reports') return;
    const box = $('reports');
    const { months } = lastReport;
    const dRes = { data: lastReport.d };
    const iRes = { data: lastReport.i };

    const fixedExpTotal = sum(state.fixed.filter((f) => f.active));
    const fixedIncTotal = sum(state.fixedIncome.filter((f) => f.active));
    const monthly = months.map((m) => {
      const k = toISODate(m).slice(0, 7);
      const gastos = fixedExpTotal + sum(dRes.data.filter((e) => e.spent_on.startsWith(k)));
      const ganhos = fixedIncTotal + sum(iRes.data.filter((e) => e.received_on.startsWith(k)));
      return { label: monthShort(m), gastos, ganhos, saldo: ganhos - gastos };
    });

    // 1. Ganhos x gastos
    const chart1 = `
      <div class="report">
        <h3>Ganhos x gastos</h3>
        <p class="sub">Últimos 6 meses · fixos ativos contam em todos os meses</p>
        ${legend([{ name: 'Ganhos', color: C.s1 }, { name: 'Gastos', color: C.s2 }])}
        ${barChart({
          labels: monthly.map((m) => m.label),
          series: [
            { name: 'Ganhos', color: C.s1, values: monthly.map((m) => m.ganhos) },
            { name: 'Gastos', color: C.s2, values: monthly.map((m) => m.gastos) },
          ],
          tips: monthly.map((m) => `${m.label}\nGanhos: ${fmt(m.ganhos)}\nGastos: ${fmt(m.gastos)}\nSaldo: ${fmt(m.saldo)}`),
          aria: 'Ganhos e gastos por mês',
        })}
        ${tableView(['Mês', 'Ganhos', 'Gastos', 'Saldo'], monthly.map((m) => [m.label, fmt(m.ganhos), fmt(m.gastos), fmt(m.saldo)]))}
      </div>`;

    // 2. Saldo por mês
    const chart2 = `
      <div class="report">
        <h3>Saldo por mês</h3>
        <p class="sub">Ganhos − gastos</p>
        ${legend([{ name: 'Sobrou', color: C.pos }, { name: 'Faltou', color: C.neg }])}
        ${barChart({
          labels: monthly.map((m) => m.label),
          series: [{ name: 'Saldo', color: (v) => (v >= 0 ? C.pos : C.neg), values: monthly.map((m) => m.saldo) }],
          tips: monthly.map((m) => `${m.label}\nSaldo: ${fmt(m.saldo)}`),
          valueLabels: true,
          aria: 'Saldo por mês',
        })}
      </div>`;

    // 3. Gastos por categoria (mês selecionado)
    const catTotals = new Map();
    const addCat = (c, v) => catTotals.set(c, (catTotals.get(c) || 0) + Number(v));
    state.fixed.filter((f) => f.active).forEach((f) => addCat(f.category, f.amount));
    state.daily.forEach((e) => addCat(e.category, e.amount));
    const ranked = [...catTotals].sort((a, b) => b[1] - a[1]);
    const catTotal = ranked.reduce((a, [, v]) => a + v, 0);
    const top = ranked.slice(0, 5);
    const restValue = ranked.slice(5).reduce((a, [, v]) => a + v, 0);
    const palette = [C.s1, C.s2, C.s3, C.s4, C.s5];
    const donutItems = top.map(([name, value], i) => ({ name: `${catIcon(name)} ${name}`, value, color: palette[i] }));
    if (restValue > 0) donutItems.push({ name: `Outras (${ranked.length - 5})`, value: restValue, color: C.other });
    const monthName = $('month-label').textContent;
    const chart3 = `
      <div class="report">
        <h3>Gastos por categoria</h3>
        <p class="sub">${esc(monthName)} · fixos ativos + dia a dia</p>
        ${catTotal
          ? `<div class="donut-wrap">
              ${donutChart(donutItems, catTotal)}
              <div class="donut-legend">${donutItems
                .map((it) => `<div><i class="swatch" style="background:${it.color}"></i><span class="name">${esc(it.name)}</span>
                  <span class="num">${fmt(it.value)}</span><span class="pct">${((it.value / catTotal) * 100).toFixed(0)}%</span></div>`)
                .join('')}</div>
            </div>
            ${tableView(['Categoria', 'Valor', '%'], ranked.map(([c, v]) => [c, fmt(v), ((v / catTotal) * 100).toFixed(1).replace('.', ',') + '%']))}`
          : '<div class="empty">Sem gastos neste mês.</div>'}
      </div>`;

    // 4 e 5. Por dia no mês selecionado
    const N = daysInMonth();
    const dayLabels = Array.from({ length: N }, (_, i) => String(i + 1));
    const showDay = (i) => i === 0 || (i + 1) % 5 === 0;
    const perDay = (list, dateField, filter = () => true) => {
      const arr = new Array(N).fill(0);
      list.filter(filter).forEach((e) => (arr[parseISODate(e[dateField]).getDate() - 1] += Number(e.amount)));
      return arr;
    };
    const mm = pad(state.month + 1);
    const dayName = (i) => `${pad(i + 1)}/${mm}`;

    const dailyArr = perDay(state.daily, 'spent_on');
    const dailyTotal = dailyArr.reduce((a, b) => a + b, 0);
    const chart4 = `
      <div class="report">
        <h3>Gastos do dia a dia por dia</h3>
        <p class="sub">${esc(monthName)} · total ${fmt(dailyTotal)} (sem os fixos)</p>
        ${dailyTotal
          ? barChart({
              labels: dayLabels,
              series: [{ name: 'Gastos', color: C.s2, values: dailyArr }],
              tips: dailyArr.map((v, i) => `${dayName(i)}\nGastos: ${fmt(v)}`),
              showLabel: showDay,
              height: 200,
              aria: 'Gastos do dia a dia por dia do mês',
            }) +
            tableView(['Dia', 'Gastos'], dailyArr.map((v, i) => [dayName(i), v]).filter(([, v]) => v).map(([d, v]) => [d, fmt(v)]))
          : '<div class="empty">Sem gastos do dia a dia neste mês.</div>'}
      </div>`;

    const uberArr = perDay(state.income, 'received_on', isUber);
    const uberTotal = uberArr.reduce((a, b) => a + b, 0);
    const uberDays = uberArr.filter((v) => v > 0).length;
    const uberAvg = uberDays ? uberTotal / uberDays : 0;
    const chart5 = `
      <div class="report">
        <h3>Faturamento na Uber por dia</h3>
        <p class="sub">${esc(monthName)} · ${fmt(uberTotal)} em ${uberDays} ${uberDays === 1 ? 'dia' : 'dias'}</p>
        ${uberTotal
          ? barChart({
              labels: dayLabels,
              series: [{ name: 'Uber', color: C.s1, values: uberArr }],
              tips: uberArr.map((v, i) => `${dayName(i)}\nUber: ${fmt(v)}`),
              showLabel: showDay,
              height: 200,
              refLine: { value: uberAvg, label: `média ${fmt(uberAvg)}/dia rodado` },
              aria: 'Faturamento da Uber por dia do mês',
            }) +
            tableView(['Dia', 'Faturamento'], uberArr.map((v, i) => [dayName(i), v]).filter(([, v]) => v).map(([d, v]) => [d, fmt(v)]))
          : '<div class="empty">Nenhum ganho da Uber lançado neste mês.</div>'}
      </div>`;

    box.innerHTML = chart1 + chart2 + chart3 + chart4 + chart5;
  }

  let resizeTimer;
  let lastWidth = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth === lastWidth) return; // ignora a barra do navegador do celular subindo/descendo
    lastWidth = window.innerWidth;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(drawReports, 150);
  });

  // Tooltip dos gráficos
  const tip = $('chart-tip');
  const moveTip = (e) => {
    const x = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8);
    tip.style.left = x + 'px';
    tip.style.top = e.clientY + 14 + 'px';
  };
  $('reports').addEventListener('mouseover', (e) => {
    const el = e.target.closest('[data-tip]');
    if (!el) return tip.classList.remove('show');
    tip.textContent = el.getAttribute('data-tip');
    tip.classList.add('show');
    moveTip(e);
  });
  $('reports').addEventListener('mousemove', (e) => tip.classList.contains('show') && moveTip(e));
  $('reports').addEventListener('mouseleave', () => tip.classList.remove('show'));

  // ---------------------------------------------------------------
  //  Abas e navegação por mês
  // ---------------------------------------------------------------
  document.querySelectorAll('.tab').forEach((tab) =>
    tab.addEventListener('click', () => {
      state.tab = tab.dataset.tab;
      if (state.tab === 'reports') renderReports();
      document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
      document
        .querySelectorAll('.tab-content')
        .forEach((c) => c.classList.toggle('hidden', c.id !== `tab-${tab.dataset.tab}`));
    })
  );

  function changeMonth(delta) {
    const d = new Date(state.year, state.month + delta, 1);
    state.year = d.getFullYear();
    state.month = d.getMonth();
    if (!$('daily-id').value) $('daily-date').value = defaultDate();
    if (!$('income-id').value) $('income-date').value = defaultDate();
    $('uber-date').value = defaultDate();
    loadAll();
  }
  $('prev-month').addEventListener('click', () => changeMonth(-1));
  $('next-month').addEventListener('click', () => changeMonth(1));
})();
