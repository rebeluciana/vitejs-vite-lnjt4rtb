import { useEffect, useMemo, useState } from 'react';
import { supabase } from "./supabase.js/supabase.js";

const money = (value) =>
  Number(value || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
const uid = () => crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`;
const categories = {
  receita: [
    '💰 Salário',
    '💻 Freelance',
    '🎁 Presentes',
    '📈 Investimentos',
    '✨ Outros',
  ],
  gasto: [
    '🍔 Alimentação',
    '🏠 Moradia',
    '🚗 Transporte',
    '💊 Saúde',
    '🛍️ Compras',
    '🎮 Lazer',
    '📦 Outros',
  ],
};
const monthKey = (date) => date.slice(0, 7);
const currentKey = new Date().toISOString().slice(0, 7);
const starter = {
  transactions: [
    {
      id: uid(),
      date: `${currentKey}-05`,
      description: 'Salário',
      category: '💰 Salário',
      type: 'receita',
      amount: 5200,
    },
    {
      id: uid(),
      date: `${currentKey}-08`,
      description: 'Supermercado',
      category: '🍔 Alimentação',
      type: 'gasto',
      amount: 286.4,
    },
    {
      id: uid(),
      date: `${currentKey}-10`,
      description: 'Internet',
      category: '🏠 Moradia',
      type: 'gasto',
      amount: 119.9,
    },
  ],
  cards: [
    { id: uid(), name: 'Nubank', last4: '1234', limit: 4000, color: '#7c3aed' },
  ],
  goal: 1000,
};

function App() {
  const [data, setData] = useState(starter)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('Visão Geral');

  const [period, setPeriod] = useState(currentKey);
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({
    type: 'gasto',
    description: '',
    amount: '',
    category: categories.gasto[0],
    date: `${currentKey}-15`,
    installments: 1,
    cardId: '',
  });
  const [cardForm, setCardForm] = useState({
    name: '',
    last4: '',
    limit: '',
    color: '#16a36a',
  });
  const [goalInput, setGoalInput] = useState(data.goal);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');

  const saveDisplayName = async (e) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    if (!cleanName) return setEditingName(false);

    const { data: updated, error } = await supabase.auth.updateUser({
      data: { full_name: cleanName },
    });

    if (error) {
      setNotice('Não foi possível salvar o nome.');
      return;
    }

    setUser(updated.user);
    setEditingName(false);
    setNotice('Nome atualizado!');
  };

  useEffect(() => {
    loadUserAndData()
  }, [])
  
  async function loadUserAndData() {
    const { data: authData } = await supabase.auth.getUser()
    const currentUser = authData.user
  
    if (!currentUser) {
      setLoading(false)
      return
    }
  
    setUser(currentUser)
  
    const { data: cloudTransactions, error: transactionsError } =
      await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', currentUser.id)
        .order('date', { ascending: true })
  
    const { data: cloudCards, error: cardsError } =
      await supabase
        .from('cards')
        .select('*')
        .eq('user_id', currentUser.id)
  
    if (transactionsError) {
      console.error('Erro ao carregar lançamentos:', transactionsError)
    }
  
    if (cardsError) {
      console.error('Erro ao carregar cartões:', cardsError)
    }
  
    setData({
      transactions: (cloudTransactions || []).map(transaction => ({
        id: transaction.id,
        description: transaction.description,
        amount: Number(transaction.amount),
        type: transaction.type,
        category: transaction.category,
        date: transaction.date,
        cardId: transaction.card_id || ''
      })),
      cards: (cloudCards || []).map(card => ({
        id: card.id,
        name: card.name,
        last4: card.last4,
        limit: Number(card.limit_amount || 0),
        color: card.color
      })),
      goal: 1000
    })
  
    setLoading(false)
  };
  useEffect(() => {
    if (notice) {
      const t = setTimeout(() => setNotice(''), 3000);
      return () => clearTimeout(t);
    }
  }, [notice]);
  const transactions = data.transactions || [];
  const visible = useMemo(
    () => transactions.filter((t) => monthKey(t.date) === period),
    [transactions, period]
  );
  const income = visible
    .filter((t) => t.type === 'receita')
    .reduce((s, t) => s + Number(t.amount), 0);
  const expense = visible
    .filter((t) => t.type === 'gasto')
    .reduce((s, t) => s + Number(t.amount), 0);
  const balance = income - expense;
  const byCategory = categories.gasto
    .map((category) => ({
      category,
      value: visible
        .filter((t) => t.category === category)
        .reduce((s, t) => s + Number(t.amount), 0),
    }))
    .filter((x) => x.value);
  const committed = transactions
    .filter((t) => t.type === 'gasto' && t.cardId && monthKey(t.date) > period)
    .reduce((s, t) => s + Number(t.amount), 0);
  const goalProgress = Math.min(
    100,
    Math.max(0, (Math.max(0, balance) / Number(data.goal || 1)) * 100)
  );
  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const addTransaction = async (event) => {
        event.preventDefault();
    const amount = Number(String(form.amount).replace(',', '.'));
    if (!form.description || !amount || !form.date)
      return setNotice('Preencha descrição, valor e data.');
    const pieces = Math.max(1, Number(form.installments || 1));
    const base = new Date(`${form.date}T12:00:00`);
    const created = Array.from({ length: pieces }, (_, index) => {
      const date = new Date(base);
      date.setMonth(date.getMonth() + index);
      return {
        id: uid(),
        description:
          pieces > 1
            ? `${form.description} (${index + 1}/${pieces})`
            : form.description,
        amount: amount / pieces,
        date: date.toISOString().slice(0, 10),
        category: form.category,
        type: form.type,
        cardId: pieces > 1 ? form.cardId : '',
      };
    });
    if (!user) {
      setNotice('Você precisa estar logada para salvar.')
      return
    }
    
    const rows = created.map(transaction => ({
      user_id: user.id,
      description: transaction.description,
      amount: transaction.amount,
      type: transaction.type,
      category: transaction.category,
      date: transaction.date,
      card_id: transaction.cardId || null,
      installment_group: pieces > 1 ? created[0].id : null,
      installment_number: pieces > 1
        ? created.indexOf(transaction) + 1
        : 1,
      installments: pieces
    }))
    
    const { data: savedTransactions, error } =
      await supabase
        .from('transactions')
        .insert(rows)
        .select()
    
    if (error) {
      console.error(error)
      setNotice('Não foi possível salvar o lançamento.')
      return
    }
    
    setData(d => ({
      ...d,
      transactions: [
        ...d.transactions,
        ...savedTransactions.map(transaction => ({
          id: transaction.id,
          description: transaction.description,
          amount: Number(transaction.amount),
          type: transaction.type,
          category: transaction.category,
          date: transaction.date,
          cardId: transaction.card_id || ''
        }))
      ]
    }));
    setForm((f) => ({ ...f, description: '', amount: '', installments: 1 }));
    setNotice(
      pieces > 1
        ? `${pieces} parcelas distribuídas automaticamente.`
        : 'Lançamento salvo.'
    );
    setTab('Histórico');
  };
  const addCard = async (event) => {
    event.preventDefault()
  
    if (!user) {
      setNotice('Você precisa estar logada para salvar.')
      return
    }
  
    if (!cardForm.name || !cardForm.limit) {
      setNotice('Informe o nome e o limite do cartão.')
      return
    }
  
    const { data: savedCard, error } = await supabase
      .from('cards')
      .insert({
        user_id: user.id,
        name: cardForm.name,
        last4: cardForm.last4,
        limit_amount: Number(cardForm.limit),
        color: cardForm.color
      })
      .select()
      .single()
  
    if (error) {
      console.error(error)
      setNotice('Não foi possível salvar o cartão.')
      return
    }
  
    setData(d => ({
      ...d,
      cards: [
        ...d.cards,
        {
          id: savedCard.id,
          name: savedCard.name,
          last4: savedCard.last4,
          limit: Number(savedCard.limit_amount),
          color: savedCard.color
        }
      ]
    }))
  
    setCardForm({
      name: '',
      last4: '',
      limit: '',
      color: '#16a36a'
    })

    setNotice('Cartão cadastrado.')
  }
  const remove = async (id) => {

    const { error } = await supabase
      .from('transactions')
      .delete()
      .eq('id', id)
  
    if (error) {
      console.error(error)
      setNotice('Não foi possível excluir o lançamento.')
      return
    }
    const handleLogout = async () => {
      await supabase.auth.signOut();
      setUser(null);
      setData(starter);
    };  
    setData(d => ({
      ...d,
      transactions: d.transactions.filter(t => t.id !== id)
    }))
  };
  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setData(starter);
  };

  const nav = [
    ['Visão Geral', '⌂'],
    ['Lançar', '＋'],
    ['Cartões', '▣'],
    ['Histórico', '↗'],
    ['Dicas', '✦'],
  ];
  if (loading) {
    return (
      <div className="auth-screen">
        <style>{css}</style>
        <p style={{ color: '#fff' }}>Carregando suas finanças...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <style>{css}</style>
        <AuthScreen onSuccess={loadUserAndData} />
      </>
    );
  }

  return (
    <div className="app">
      <style>{css}</style>
      <aside className="sidebar">
      <button
          onClick={handleLogout}
          style={{
            marginTop: '12px',
            padding: '12px',
            borderRadius: '12px',
            border: '1px solid #285840',
            background: 'transparent',
            color: '#a8bbb0',
            cursor: 'pointer',
            fontWeight: 600,
          }}
        >
          Sair da conta
        </button>

        <div className="brand">
          <span>✦</span>nossas<span>finanças</span>
        </div>
        <nav>
          {nav.map(([name, icon]) => (
            <button
              className={tab === name ? 'active' : ''}
              onClick={() => setTab(name)}
              key={name}
            >
              <b>{icon}</b>
              {name}
            </button>
          ))}
        </nav>
        <div className="side-tip">
          <strong>Organize hoje.</strong>
          <br />
          Respire melhor amanhã.
          <small>Seus dados estão sincronizados na nuvem.</small>
        </div>
      </aside>
      <main>
      <header>
          <div>
            <p className="eyebrow">SEU PAINEL FINANCEIRO</p>
            {tab === 'Visão Geral' ? (
              editingName ? (
                <form
                  onSubmit={saveDisplayName}
                  style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '6px 0' }}
                >
                  <input
                    autoFocus
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Seu nome"
                    style={{
                      padding: '8px 12px',
                      borderRadius: 10,
                      border: '1px solid #285840',
                      background: '#183629',
                      color: '#f7fbf8',
                      fontSize: 18,
                      fontWeight: 600,
                    }}
                  />
                  <button
                    type="submit"
                    style={{
                      padding: '8px 14px',
                      borderRadius: 10,
                      border: 0,
                      background: '#6ee7a4',
                      color: '#10211a',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Salvar
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingName(false)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 10,
                      border: '1px solid #285840',
                      background: 'transparent',
                      color: '#91b09e',
                      cursor: 'pointer',
                    }}
                  >
                    Cancelar
                  </button>
                </form>
              ) : (
                <h1 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  Olá, {user.user_metadata?.full_name || user.email.split('@')[0]}.
                  <button
                    type="button"
                    title="Editar nome"
                    onClick={() => {
                      setNameInput(user.user_metadata?.full_name || user.email.split('@')[0]);
                      setEditingName(true);
                    }}
                    style={{
                      background: '#183629',
                      border: '1px solid #285840',
                      color: '#6ee7a4',
                      borderRadius: 8,
                      padding: '4px 8px',
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    ✎
                  </button>
                </h1>
              )
            ) : (
              <h1>{tab}</h1>
            )}
            <p className="muted">
              Acompanhe suas escolhas e faça seu dinheiro trabalhar por você.
            </p>
          </div>
          <div className="period">
          </div>
        </header>
        {notice && <div className="notice">✓ {notice}</div>}
        {tab === 'Visão Geral' && (
          <Overview
            income={income}
            expense={expense}
            balance={balance}
            visible={visible}
            byCategory={byCategory}
            committed={committed}
            data={data}
            goalProgress={goalProgress}
            goalInput={goalInput}
            setGoalInput={setGoalInput}
            setData={setData}
            setTab={setTab}
          />
        )}
        {tab === 'Lançar' && (
          <section className="panel form-panel">
            <h2>Novo lançamento</h2>
            <p className="muted">
              Registre receitas, gastos à vista ou compras parceladas.
            </p>
            <form onSubmit={addTransaction}>
              <div className="segmented">
                <button
                  type="button"
                  className={form.type === 'receita' ? 'selected income' : ''}
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      type: 'receita',
                      category: categories.receita[0],
                      installments: 1,
                    }))
                  }
                >
                  Receita
                </button>
                <button
                  type="button"
                  className={form.type === 'gasto' ? 'selected expense' : ''}
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      type: 'gasto',
                      category: categories.gasto[0],
                    }))
                  }
                >
                  Gasto
                </button>
              </div>
              <div className="form-grid">
                <label>
                  Descrição
                  <input
                    value={form.description}
                    onChange={(e) => setField('description', e.target.value)}
                    placeholder="Ex.: Mercado"
                  />
                </label>
                <label>
                  Valor
                  <input
                    type="number"
                    step="0.01"
                    value={form.amount}
                    onChange={(e) => setField('amount', e.target.value)}
                    placeholder="0,00"
                  />
                </label>
                <label>
                  Categoria
                  <select
                    value={form.category}
                    onChange={(e) => setField('category', e.target.value)}
                  >
                    {categories[form.type].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Data
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setField('date', e.target.value)}
                  />
                </label>
                {form.type === 'gasto' && (
                  <>
                    <label>
                      Parcelas
                      <select
                        value={form.installments}
                        onChange={(e) =>
                          setField('installments', e.target.value)
                        }
                      >
                        {[1, 2, 3, 4, 5, 6, 10, 12].map((n) => (
                          <option key={n} value={n}>
                            {n === 1 ? 'À vista' : `${n}x`}
                          </option>
                        ))}
                      </select>
                    </label>
                    {Number(form.installments) > 1 && (
                      <label>
                        Cartão
                        <select
                          value={form.cardId}
                          onChange={(e) => setField('cardId', e.target.value)}
                        >
                          <option value="">Selecione</option>
                          {data.cards.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} •••• {c.last4}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </>
                )}
              </div>
              <button className="primary" type="submit">
                Salvar lançamento
              </button>
            </form>
          </section>
        )}
        {tab === 'Cartões' && (
          <Cards
            data={data}
            cardForm={cardForm}
            setCardForm={setCardForm}
            addCard={addCard}
          />
        )}
        {tab === 'Histórico' && <History visible={visible} remove={remove} />}
        {tab === 'Dicas' && <Tips />}
      </main>
    </div>
  );
}
function Overview({
  income,
  expense,
  balance,
  visible,
  byCategory,
  committed,
  data,
  goalProgress,
  goalInput,
  setGoalInput,
  setData,
  setTab,
}) {
  const max = Math.max(...byCategory.map((x) => x.value), 1);
  return (
    <>
      <div className="cards">
        <Stat label="Receitas" value={income} tone="green" icon="↗" />
        <Stat label="Gastos" value={expense} tone="red" icon="↘" />
        <Stat label="Saldo do mês" value={balance} tone="dark" icon="◉" />
      </div>
      <div className="grid-two">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Gastos por categoria</h2>
              <p className="muted">Distribuição do mês selecionado</p>
            </div>
            <button className="link" onClick={() => setTab('Histórico')}>
              Ver histórico →
            </button>
          </div>
          {byCategory.length ? (
            <div className="bars">
              {byCategory.map((x) => (
                <div className="bar-row" key={x.category}>
                  <span>{x.category}</span>
                  <div>
                    <i style={{ width: `${(x.value / max) * 100}%` }} />
                  </div>
                  <strong>{money(x.value)}</strong>
                </div>
              ))}
            </div>
          ) : (
            <Empty text="Nenhum gasto neste mês." />
          )}
        </section>
        <section className="panel goal">
          <div className="panel-head">
            <div>
              <h2>Meta de poupança</h2>
              <p className="muted">Ajuste sua meta mensal</p>
            </div>
            <span className="goal-icon">◎</span>
          </div>
          <div className="goal-value">
            {money(Math.max(0, balance))}
            <small> de {money(data.goal)}</small>
          </div>
          <div className="progress">
            <i style={{ width: `${goalProgress}%` }} />
          </div>
          <div className="goal-edit">
            <input
              type="number"
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
            />
            <button
              onClick={() =>
                setData((d) => ({ ...d, goal: Number(goalInput) || 0 }))
              }
            >
              Atualizar
            </button>
          </div>
        </section>
      </div>
      <div className="grid-two bottom">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>Últimos lançamentos</h2>
              <p className="muted">
                Movimentações de {visible.length ? 'este mês' : 'período'}
              </p>
            </div>
          </div>
          {visible
            .slice(-5)
            .reverse()
            .map((t) => (
              <div className="transaction" key={t.id}>
                <span className={`tx-icon ${t.type}`}>
                  {t.type === 'receita' ? '↗' : '↘'}
                </span>
                <div>
                  <strong>{t.description}</strong>
                  <small>
                    {t.category} ·{' '}
                    {new Date(`${t.date}T12:00:00`).toLocaleDateString('pt-BR')}
                  </small>
                </div>
                <b className={t.type}>
                  {t.type === 'receita' ? '+' : '-'} {money(t.amount)}
                </b>
              </div>
            ))}
        </section>
        <section className="panel alert">
          <div className="alert-mark">!</div>
          <div>
            <h2>Compromissos futuros</h2>
            <p>
              Você já tem <strong>{money(committed)}</strong> comprometidos nos
              próximos meses.
            </p>
            <button className="link">Conferir parcelas →</button>
          </div>
        </section>
      </div>
    </>
  );
}
function Stat({ label, value, tone, icon }) {
  return (
    <div className={`stat ${tone}`}>
      <div className="stat-top">
        <span>{label}</span>
        <b>{icon}</b>
      </div>
      <strong>{money(value)}</strong>
      <small>
        vs. mês anterior <em>+0%</em>
      </small>
    </div>
  );
}
function Cards({ data, cardForm, setCardForm, addCard }) {
  return (
    <section>
      <div className="section-title">
        <div>
          <p className="eyebrow">MEIOS DE PAGAMENTO</p>
          <h2>Seus cartões</h2>
        </div>
      </div>
      <div className="card-grid">
      {data.cards.map((c) => (
          <div
            className="bank-card"
            style={{
              background: `linear-gradient(135deg, ${c.color}, #18202d)`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
            key={c.id}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>nossasfinanças</span>
              <b>◉</b>
            </div>
            <strong style={{ fontSize: 18, letterSpacing: 2 }}>
              •••• •••• •••• {c.last4 || '0000'}
            </strong>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <small style={{ textTransform: 'uppercase' }}>{c.name}</small>
              <i style={{ fontStyle: 'normal', fontWeight: 700 }}>VISA</i>
            </div>
          </div>
        ))}
        <form className="panel add-card" onSubmit={addCard}>
          <h3>Adicionar cartão</h3>
          <input
            placeholder="Nome do Cartão"
            value={cardForm.name}
            onChange={(e) => setCardForm({ ...cardForm, name: e.target.value })}
          />
          <input
            placeholder="Últimos 4 dígitos"
            maxLength="4"
            value={cardForm.last4}
            onChange={(e) =>
              setCardForm({ ...cardForm, last4: e.target.value })
            }
          />
          <input
            type="number"
            placeholder="Limite total"
            value={cardForm.limit}
            onChange={(e) =>
              setCardForm({ ...cardForm, limit: e.target.value })
            }
          />
          <input
            type="color"
            value={cardForm.color}
            onChange={(e) =>
              setCardForm({ ...cardForm, color: e.target.value })
            }
          />
          <button className="primary">Cadastrar cartão</button>
        </form>
      </div>
    </section>
  );
}
function History({ visible, remove }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <p className="eyebrow">MOVIMENTAÇÕES</p>
          <h2>Histórico do mês</h2>
        </div>
        <span className="count">{visible.length} lançamentos</span>
      </div>
      {visible.length ? (
        visible
          .slice()
          .reverse()
          .map((t) => (
            <div className="history-row" key={t.id}>
              <span className={`tx-icon ${t.type}`}>
                {t.type === 'receita' ? '↗' : '↘'}
              </span>
              <div>
                <strong>{t.description}</strong>
                <small>
                  {t.category} ·{' '}
                  {new Date(`${t.date}T12:00:00`).toLocaleDateString('pt-BR')}
                </small>
              </div>
              <b className={t.type}>
                {t.type === 'receita' ? '+' : '-'} {money(t.amount)}
              </b>
              <button className="delete" onClick={() => remove(t.id)}>
                ×
              </button>
            </div>
          ))
      ) : (
        <Empty text="Nenhum lançamento neste período." />
      )}
    </section>
  );
}
function Tips() {
  return (
    <section>
      <p className="eyebrow">GUIA PRÁTICO</p>
      <h2>Dicas para cuidar do seu dinheiro</h2>
      <div className="tips">
        <article>
          <span>01</span>
          <h3>Regra 50–30–20</h3>
          <p>
            Use até 50% para necessidades, 30% para desejos e reserve 20% para
            objetivos e investimentos.
          </p>
        </article>
        <article>
          <span>02</span>
          <h3>Fundo de emergência</h3>
          <p>
            Construa uma reserva de 3 a 6 meses do seu custo de vida em uma
            aplicação de fácil acesso.
          </p>
        </article>
        <article>
          <span>03</span>
          <h3>Comece com pouco</h3>
          <p>
            Constância importa mais que o valor. Automatize um pequeno aporte
            mensal e acompanhe sua evolução.
          </p>
        </article>
      </div>
    </section>
  );
}
function Empty({ text }) {
  return <div className="empty">{text}</div>;
}
function AuthScreen({ onSuccess }) {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);

    if (isSignUp) {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) {
        setErrorMsg(error.message);
      } else if (data.session) {
        await onSuccess();
      } else {
        setInfoMsg('Conta criada! Verifique seu e-mail ou faça login.');
        setIsSignUp(false);
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setErrorMsg('E-mail ou senha inválidos.');
      } else {
        await onSuccess();
      }
    }
    setSubmitting(false);
  };

  return (
    <div className="auth-screen">
      <form className="auth-card" onSubmit={handleSubmit}>
        <div className="brand" style={{ padding: '0 0 20px', textAlign: 'center' }}>
          <span>✦</span>nossas<span>finanças</span>
        </div>
        <h2 style={{ color: '#17231e', textAlign: 'center', marginBottom: 6 }}>
          {isSignUp ? 'Criar sua conta' : 'Entrar no painel'}
        </h2>
        <p style={{ color: '#5c7066', textAlign: 'center', fontSize: 14, marginBottom: 20 }}>
          {isSignUp
            ? 'Comece a organizar suas receitas e gastos na nuvem.'
            : 'Acesse seus lançamentos e cartões salvos.'}
        </p>

        {errorMsg && (
          <div style={{ background: '#fee2e2', color: '#991b1b', padding: 10, borderRadius: 10, fontSize: 13, marginBottom: 12 }}>
            {errorMsg}
          </div>
        )}
        {infoMsg && (
          <div style={{ background: '#dcfce7', color: '#166534', padding: 10, borderRadius: 10, fontSize: 13, marginBottom: 12 }}>
            {infoMsg}
          </div>
        )}

        <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 600, color: '#17231e', marginBottom: 12 }}>
          E-mail
          <input
            type="email"
            required
            placeholder="seu@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{ padding: 12, borderRadius: 10, border: '1px solid #d5e0da', fontSize: 14 }}
          />
        </label>

        <label style={{ display: 'grid', gap: 6, fontSize: 13, fontWeight: 600, color: '#17231e', marginBottom: 18 }}>
          Senha (mínimo 6 caracteres)
          <input
            type="password"
            required
            minLength={6}
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ padding: 12, borderRadius: 10, border: '1px solid #d5e0da', fontSize: 14 }}
          />
        </label>

        <button
          type="submit"
          disabled={submitting}
          style={{
            width: '100%',
            padding: 13,
            borderRadius: 12,
            border: 0,
            background: '#183629',
            color: '#fff',
            fontWeight: 700,
            fontSize: 15,
            cursor: 'pointer',
          }}
        >
          {submitting ? 'Aguarde...' : isSignUp ? 'Cadastrar' : 'Entrar'}
        </button>

        <button
          type="button"
          onClick={() => {
            setIsSignUp(!isSignUp);
            setErrorMsg('');
            setInfoMsg('');
          }}
          style={{
            width: '100%',
            marginTop: 12,
            background: 'transparent',
            border: 0,
            color: '#24533c',
            fontWeight: 600,
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          {isSignUp ? 'Já tem conta? Entrar' : 'Não tem conta? Criar agora'}
        </button>
      </form>
    </div>
  );
}

const css = `@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap');*{box-sizing:border-box}html,body,#root{margin:0;padding:0;width:100%;max-width:none;min-height:100vh;background:#10211a;color:#17231e;font-family:'DM Sans',sans-serif}.app{display:flex;min-height:100vh}.sidebar{width:248px;background:#10211a;color:#dfe9e3;padding:30px 18px;display:flex;flex-direction:column;position:fixed;inset:0 auto 0 0}.brand{font:700 21px 'Space Grotesk';letter-spacing:-1px;padding:0 15px 44px;color:#f7fbf8}.brand span{color:#6ee7a4}.brand span:first-child{font-size:29px;margin-right:4px}.sidebar nav{display:grid;gap:7px}.sidebar nav button{border:0;background:transparent;color:#a8bbb0;text-align:left;padding:14px 16px;border-radius:12px;font:600 14px 'DM Sans';cursor:pointer}.sidebar nav button b{display:inline-block;width:28px;color:#8ca397;font-size:20px;vertical-align:middle}.sidebar nav button.active,.sidebar nav button:hover{background:#24533c;color:#fff}.sidebar nav button.active b{color:#6ee7a4}.side-tip{margin-top:auto;background:#183629;border:1px solid #285840;border-radius:15px;padding:18px;font-size:14px;line-height:1.5;color:#e2f3e8}.side-tip strong{font-size:15px}.side-tip small{display:block;color:#91b09e;margin-top:12px;font-size:11px}main{margin-left:248px;padding:40px 5%;width:calc(100% - 248px);max-width:1480px}header{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:32px}header h1{color:#f7fbf8}
header .muted{color:#91b09e}
header .eyebrow{color:#6ee7a4}
h1,h2,h3{font-family:'Space Grotesk';margin:0;letter-spacing:-.7px;color:#17231e;}h1{font-size:34px;margin:5px 0 7px}h2{font-size:21px}h3{font-size:17px}.eyebrow{font-size:10px;letter-spacing:1.6px;color:#7b9084;font-weight:700;margin:0}.muted{color:#84948b;font-size:13px;margin:5px 0}.period{display:flex;align-items:center;background:white;border:1px solid #e4ebe6;border-radius:12px;padding:4px}.period input{border:0;background:transparent;color:#375143;font:600 13px;padding:8px 4px}.period button{border:0;background:transparent;font-size:23px;color:#7b9487;cursor:pointer}.notice{position:fixed;right:30px;top:24px;background:#1e8c5c;color:#fff;padding:13px 18px;border-radius:10px;box-shadow:0 8px 30px #164c302b;z-index:4}.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-bottom:20px}.stat,.panel{background:#fff;border:1px solid #e7eee9;border-radius:16px;box-shadow:0 8px 25px #1d4c2a08}.stat{padding:21px 23px;min-height:140px}.stat-top{display:flex;justify-content:space-between;color:#778b80;font-size:13px}.stat-top b{border-radius:50%;padding:4px 8px;background:#e7f7ed;color:#19915b}.stat.red .stat-top b{background:#fff0ed;color:#df6f5c}.stat.dark .stat-top b{background:#e9f0ed;color:#315548}.stat>strong{display:block;font:700 28px 'Space Grotesk';margin:19px 0 9px}.stat small{color:#9aaa9f;font-size:11px}.stat em{font-style:normal;color:#23a365;margin-left:5px}.stat.red>strong{color:#d86652}.stat.green>strong{color:#168b57}.grid-two{display:grid;grid-template-columns:1.25fr .75fr;gap:20px;margin-bottom:20px}.panel{padding:24px}.panel-head{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:22px}.link{border:0;background:transparent;color:#188653;font-weight:700;font-size:12px;cursor:pointer}.bars{display:grid;gap:16px}.bar-row{display:grid;grid-template-columns:130px 1fr 80px;gap:12px;align-items:center;font-size:12px}.bar-row>div{background:#edf3ef;border-radius:20px;height:9px}.bar-row i{display:block;background:#4ec484;border-radius:20px;height:100%}.bar-row strong{text-align:right;font-size:12px}.goal-icon{font-size:27px;color:#2eb36f}.goal-value{font:700 30px 'Space Grotesk';margin:17px 0}.goal-value small{font:400 12px 'DM Sans';color:#9aaba1}.progress{height:10px;background:#e8f0eb;border-radius:20px;overflow:hidden}.progress i{display:block;height:100%;background:#4ec484;border-radius:20px}.goal-edit{display:flex;gap:7px;margin-top:19px}.goal-edit input{width:90px;border:1px solid #e1eae4;border-radius:8px;padding:8px}.goal-edit button,.add-card button{border:0;border-radius:8px;background:#e6f6ec;color:#177b4d;font-weight:700;padding:8px 11px;cursor:pointer}.bottom{grid-template-columns:1fr 1fr}.transaction,.history-row{display:flex;align-items:center;gap:12px;padding:13px 0;border-bottom:1px solid #edf1ee}.transaction:last-child,.history-row:last-child{border-bottom:0}.tx-icon{width:31px;height:31px;display:grid;place-items:center;border-radius:10px;font-weight:700}.tx-icon.receita{background:#e4f6eb;color:#168b57}.tx-icon.gasto{background:#fff0ed;color:#dc6d5b}.transaction div,.history-row div{flex:1}.transaction strong,.history-row strong{display:block;font-size:13px}.transaction small,.history-row small{display:block;color:#96a39c;font-size:11px;margin-top:3px}.receita{color:#168b57}.gasto{color:#d86652}.alert{display:flex;gap:16px;align-items:flex-start;background:#fffdf3;border-color:#f0e7c8}.alert-mark{width:33px;height:33px;border-radius:50%;background:#f5ce62;color:#80641b;display:grid;place-items:center;font-weight:700}.alert h2{margin:2px 0 8px}.alert p{font-size:13px;line-height:1.6;color:#758277}.form-panel{max-width:800px}.form-panel h2{margin-bottom:5px}.segmented{display:flex;gap:8px;margin:25px 0 20px}.segmented button{border:1px solid #dfe8e2;background:#fff;padding:10px 22px;border-radius:9px;cursor:pointer;color:#718178;font-weight:700}.segmented button.selected{background:#edf9f2;border-color:#65c993;color:#13834e}.segmented button.selected.expense{background:#fff3f0;border-color:#efa497;color:#d36553}.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}label{display:grid;gap:7px;color:#6e8177;font-size:12px;font-weight:700}input,select{width:100%;border:1px solid #dfe8e2;background:#fbfdfb;padding:12px;border-radius:9px;color:#263a30;font:inherit;font-size:13px}.primary{margin-top:22px;border:0;border-radius:10px;background:#148551;color:white;padding:13px 22px;font-weight:700;cursor:pointer}.section-title{margin-bottom:20px}.card-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}.bank-card{color:#fff;border-radius:18px;min-height:190px;padding:20px;position:relative;box-shadow:0 12px 24px #18392b24}.bank-card span{font:600 13px 'Space Grotesk'}.bank-card>b{position:absolute;right:20px;font-size:25px;color:#b8f3cf}.bank-card strong{display:block;margin-top:60px;letter-spacing:2px;font-size:17px}.bank-card small{position:absolute;bottom:20px;text-transform:uppercase}.bank-card i{position:absolute;right:20px;bottom:20px;font-style:italic;font-weight:700}.add-card{display:grid;gap:10px}.add-card h3{margin-bottom:5px}.add-card input[type=color]{height:42px;padding:4px}.count{font-size:12px;color:#829288}.delete{border:0;background:transparent;color:#b1beb6;font-size:19px;cursor:pointer}.empty{padding:26px 0;color:#9aa9a1;font-size:13px}.tips{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:24px}.tips article{background:#fff;border:1px solid #e5ece7;border-radius:16px;padding:24px;min-height:190px}.tips article span{color:#40ae74;font:700 13px 'Space Grotesk'}.tips h3{margin:26px 0 10px}.tips p{color:#718078;line-height:1.65;font-size:13px}@media(max-width:900px){.sidebar{width:74px;padding:22px 10px}.brand{font-size:0;padding:0 11px 35px}.brand span:first-child{font-size:28px}.sidebar nav button{font-size:0;text-align:center;padding:14px}.sidebar nav button b{width:auto}.side-tip{display:none}main{margin-left:74px;width:calc(100% - 74px);padding:28px 4%}.cards,.card-grid,.tips{grid-template-columns:1fr}.grid-two,.bottom{grid-template-columns:1fr}header{display:block}.period{margin-top:20px;width:max-content}.form-grid{grid-template-columns:1fr}.bar-row{grid-template-columns:100px 1fr 70px}}.auth-screen{min-height:100vh;width:100vw;background:#10211a;display:grid;place-items:center;padding:20px}.auth-card{background:#fff;padding:32px;border-radius:20px;width:100%;max-width:400px;box-shadow:0 20px 40px rgba(0,0,0,.25)}.auth-card .brand{color:#10211a}
`;
export default App;
