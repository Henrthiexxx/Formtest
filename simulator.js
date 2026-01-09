/**
 * FinanceHub Pro - Simulator Module
 */

import { Utils } from './utils.js';

export class SimulatorModule {
    constructor(app) {
        this.app = app;
        this.baseScenario = null;
        this.scenarios = [];
        this.setupListeners();
    }

    setupListeners() {
        document.getElementById('simulate-btn')?.addEventListener('click', () => {
            this.runSimulation();
        });

        document.getElementById('reset-simulation')?.addEventListener('click', () => {
            this.resetSimulation();
        });

        document.getElementById('add-scenario')?.addEventListener('click', () => {
            this.addScenario();
        });
    }

    async load() {
        this.loadBaseScenario();
        this.renderBase();
    }

    loadBaseScenario() {
        const totals = this.app.modules.transactions?.getTotals('month') || {};
        const accounts = this.app.modules.accounts?.getTotal() || 0;
        const recurrences = this.app.modules.recurrences?.recurrences || [];

        // Calculate monthly recurring
        const monthlyExpenses = recurrences
            .filter(r => r.active && r.type === 'expense')
            .reduce((sum, r) => sum + this.getMonthlyValue(r.amount, r.frequency), 0);

        const monthlyIncome = recurrences
            .filter(r => r.active && r.type === 'income')
            .reduce((sum, r) => sum + this.getMonthlyValue(r.amount, r.frequency), 0);

        this.baseScenario = {
            currentBalance: accounts,
            monthlyIncome: totals.income || monthlyIncome,
            monthlyExpenses: totals.expenses || monthlyExpenses,
            monthlyRecurringExpenses: monthlyExpenses,
            monthlyRecurringIncome: monthlyIncome,
            savingsRate: totals.income > 0 ? ((totals.income - totals.expenses) / totals.income * 100) : 0
        };
    }

    renderBase() {
        if (!this.baseScenario) return;

        // (sem optional chaining no lado esquerdo)
        const balEl = document.getElementById('sim-current-balance');
        if (balEl) balEl.textContent = Utils.currency(this.baseScenario.currentBalance);

        const incEl = document.getElementById('sim-monthly-income');
        if (incEl) incEl.textContent = Utils.currency(this.baseScenario.monthlyIncome);

        const expEl = document.getElementById('sim-monthly-expenses');
        if (expEl) expEl.textContent = Utils.currency(this.baseScenario.monthlyExpenses);

        const savEl = document.getElementById('sim-monthly-savings');
        if (savEl) savEl.textContent = Utils.currency(this.baseScenario.monthlyIncome - this.baseScenario.monthlyExpenses);

        const rateEl = document.getElementById('sim-savings-rate');
        if (rateEl) rateEl.textContent = `${this.baseScenario.savingsRate.toFixed(1)}%`;
    }

    runSimulation() {
        const form = document.getElementById('simulation-form');
        if (!form) return;

        const changes = {
            incomeChange: parseFloat(document.getElementById('sim-income-change')?.value) || 0,
            expenseChange: parseFloat(document.getElementById('sim-expense-change')?.value) || 0,
            newExpense: Utils.parseCurrency(document.getElementById('sim-new-expense')?.value || '0'),
            newIncome: Utils.parseCurrency(document.getElementById('sim-new-income')?.value || '0'),
            months: parseInt(document.getElementById('sim-months')?.value) || 12,
            interestRate: parseFloat(document.getElementById('sim-interest-rate')?.value) || 0
        };

        const result = this.calculateProjection(changes);
        this.renderResults(result, changes);
        this.renderProjectionChart(result);
    }

    calculateProjection(changes) {
        const base = this.baseScenario;
        const months = changes.months;

        // Calculate new monthly values
        const newMonthlyIncome = (base.monthlyIncome * (1 + changes.incomeChange / 100)) + changes.newIncome;
        const newMonthlyExpenses = (base.monthlyExpenses * (1 + changes.expenseChange / 100)) + changes.newExpense;
        const monthlySavings = newMonthlyIncome - newMonthlyExpenses;
        const monthlyInterestRate = changes.interestRate / 100 / 12;

        // Project balance over time
        const projections = [];
        let balance = base.currentBalance;

        for (let i = 0; i <= months; i++) {
            projections.push({
                month: i,
                balance: balance,
                income: i > 0 ? newMonthlyIncome : 0,
                expenses: i > 0 ? newMonthlyExpenses : 0
            });

            if (i < months) {
                balance += monthlySavings;
                if (monthlyInterestRate > 0) {
                    balance *= (1 + monthlyInterestRate);
                }
            }
        }

        return {
            projections,
            finalBalance: balance,
            totalSavings: balance - base.currentBalance,
            newMonthlyIncome,
            newMonthlyExpenses,
            monthlySavings,
            newSavingsRate: newMonthlyIncome > 0 ? (monthlySavings / newMonthlyIncome * 100) : 0,
            incomeChange: newMonthlyIncome - base.monthlyIncome,
            expenseChange: newMonthlyExpenses - base.monthlyExpenses
        };
    }

    renderResults(result, changes) {
        const container = document.getElementById('simulation-results');
        if (!container) return;

        const base = this.baseScenario;
        const savingsChange = result.newSavingsRate - base.savingsRate;

        container.innerHTML = `
            <div class="sim-result-grid">
                <div class="sim-result-card glass-panel">
                    <h4>Balanço em ${changes.months} meses</h4>
                    <div class="sim-value ${result.finalBalance >= base.currentBalance ? 'positive' : 'negative'}">
                        ${Utils.currency(result.finalBalance)}
                    </div>
                    <div class="sim-change">
                        ${result.totalSavings >= 0 ? '+' : ''}${Utils.currency(result.totalSavings)}
                    </div>
                </div>

                <div class="sim-result-card glass-panel">
                    <h4>Nova Renda Mensal</h4>
                    <div class="sim-value">${Utils.currency(result.newMonthlyIncome)}</div>
                    <div class="sim-change ${result.incomeChange >= 0 ? 'positive' : 'negative'}">
                        ${result.incomeChange >= 0 ? '+' : ''}${Utils.currency(result.incomeChange)}
                    </div>
                </div>

                <div class="sim-result-card glass-panel">
                    <h4>Novas Despesas Mensais</h4>
                    <div class="sim-value">${Utils.currency(result.newMonthlyExpenses)}</div>
                    <div class="sim-change ${result.expenseChange <= 0 ? 'positive' : 'negative'}">
                        ${result.expenseChange >= 0 ? '+' : ''}${Utils.currency(result.expenseChange)}
                    </div>
                </div>

                <div class="sim-result-card glass-panel">
                    <h4>Taxa de Poupança</h4>
                    <div class="sim-value">${result.newSavingsRate.toFixed(1)}%</div>
                    <div class="sim-change ${savingsChange >= 0 ? 'positive' : 'negative'}">
                        ${savingsChange >= 0 ? '+' : ''}${savingsChange.toFixed(1)}%
                    </div>
                </div>

                <div class="sim-result-card glass-panel wide">
                    <h4>Economia Mensal</h4>
                    <div class="sim-value ${result.monthlySavings >= 0 ? 'positive' : 'negative'}">
                        ${Utils.currency(result.monthlySavings)}
                    </div>
                </div>
            </div>
        `;

        container.classList.remove('hidden');
    }

    renderProjectionChart(result) {
        const canvas = document.getElementById('projection-chart');
        if (!canvas || !window.Chart) return;

        this.app.modules.charts?.destroyChart('projection');

        const labels = result.projections.map(p => `Mês ${p.month}`);
        const data = result.projections.map(p => p.balance);

        // ERRO original: atribuição em cadeia com optional chaining no meio
        // Antes: this.app.modules.charts?.charts.projection = ...
        // Agora:
        if (this.app.modules.charts) {
            this.app.modules.charts.charts.projection = new Chart(canvas, {
                type: 'line',
                data: {
                    labels,
                    datasets: [{
                        label: 'Projeção de Saldo',
                        data,
                        borderColor: '#d4af37',
                        backgroundColor: 'rgba(212, 175, 55, 0.1)',
                        fill: true,
                        tension: 0.4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        x: {
                            grid: { color: 'rgba(255,255,255,0.05)' },
                            ticks: { color: 'rgba(255,255,255,0.6)' }
                        },
                        y: {
                            grid: { color: 'rgba(255,255,255,0.05)' },
                            ticks: {
                                color: 'rgba(255,255,255,0.6)',
                                callback: v => Utils.currency(v)
                            }
                        }
                    }
                }
            });
        }
    }

    resetSimulation() {
        // (sem optional chaining no lado esquerdo)
        const incomeChangeEl = document.getElementById('sim-income-change');
        if (incomeChangeEl) incomeChangeEl.value = '0';

        const expenseChangeEl = document.getElementById('sim-expense-change');
        if (expenseChangeEl) expenseChangeEl.value = '0';

        const newExpenseEl = document.getElementById('sim-new-expense');
        if (newExpenseEl) newExpenseEl.value = '';

        const newIncomeEl = document.getElementById('sim-new-income');
        if (newIncomeEl) newIncomeEl.value = '';

        const monthsEl = document.getElementById('sim-months');
        if (monthsEl) monthsEl.value = '12';

        const interestEl = document.getElementById('sim-interest-rate');
        if (interestEl) interestEl.value = '0';

        document.getElementById('simulation-results')?.classList.add('hidden');
        this.app.modules.charts?.destroyChart('projection');
    }

    addScenario() {
        // Save current scenario for comparison
        const form = document.getElementById('simulation-form');
        if (!form) return;

        const scenario = {
            name: `Cenário ${this.scenarios.length + 1}`,
            incomeChange: parseFloat(document.getElementById('sim-income-change')?.value) || 0,
            expenseChange: parseFloat(document.getElementById('sim-expense-change')?.value) || 0,
            newExpense: Utils.parseCurrency(document.getElementById('sim-new-expense')?.value || '0'),
            newIncome: Utils.parseCurrency(document.getElementById('sim-new-income')?.value || '0')
        };

        this.scenarios.push(scenario);
        this.renderScenariosList();
        Utils.toast('Cenário salvo para comparação', 'success');
    }

    renderScenariosList() {
        const container = document.getElementById('scenarios-list');
        if (!container) return;

        container.innerHTML = this.scenarios.map((s, i) => `
            <div class="scenario-item">
                <span class="scenario-name">${s.name}</span>
                <span class="scenario-details">
                    Renda ${s.incomeChange >= 0 ? '+' : ''}${s.incomeChange}% | 
                    Despesas ${s.expenseChange >= 0 ? '+' : ''}${s.expenseChange}%
                </span>
                <button class="btn-icon" onclick="App.simulator.removeScenario(${i})">🗑️</button>
            </div>
        `).join('');
    }

    removeScenario(index) {
        this.scenarios.splice(index, 1);
        this.renderScenariosList();
    }

    getMonthlyValue(amount, frequency) {
        const multipliers = {
            daily: 30,
            weekly: 4.33,
            biweekly: 2.17,
            monthly: 1,
            quarterly: 0.33,
            semiannual: 0.17,
            yearly: 0.083
        };
        return amount * (multipliers[frequency] || 1);
    }
}

window.SimulatorModule = SimulatorModule;
