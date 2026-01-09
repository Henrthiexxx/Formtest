/**
 * FinanceHub Pro - Charts Module
 */

import { Utils } from './utils.js';

export class ChartsModule {
    constructor(app) {
        this.app = app;
        this.charts = {};
    }

    // Destroy existing chart before creating new one
    destroyChart(name) {
        if (this.charts[name]) {
            this.charts[name].destroy();
            delete this.charts[name];
        }
    }

    // Overview charts
    async updateOverviewCharts(period = 'month') {
        const transactions = this.app.modules.transactions;
        await Promise.all([
            transactions.loadExpenses?.(),
            transactions.loadIncome?.()
        ].filter(Boolean));

        this.updateCashflowChart(period);
        this.updateCategoryPieChart(period);
        this.updateTimelineChart(period);
        this.updateStatCards(period);
    }

    updateStatCards(period) {
        const totals = this.app.modules.transactions?.getTotals(period) || { expenses: 0, income: 0, balance: 0 };
        const accounts = this.app.modules.accounts?.getTotal() || 0;

        // (sem optional chaining no lado esquerdo)
        const incomeEl = document.getElementById('stat-income');
        if (incomeEl) incomeEl.textContent = Utils.currency(totals.income);

        const expensesEl = document.getElementById('stat-expenses');
        if (expensesEl) expensesEl.textContent = Utils.currency(totals.expenses);

        const balanceEl = document.getElementById('stat-balance');
        if (balanceEl) balanceEl.textContent = Utils.currency(totals.balance);

        const accountsEl = document.getElementById('stat-accounts');
        if (accountsEl) accountsEl.textContent = Utils.currency(accounts);

        // Update score
        const scoreData = {
            income: totals.income,
            expenses: totals.expenses,
            onTime: 0, // TODO: calculate from transactions
            totalBills: 0,
            goalsProgress: this.app.modules.goals?.getProgress() || 0,
            emergencyFund: 0
        };

        const score = Utils.calculateFinanceScore(scoreData);
        const scoreInfo = Utils.getScoreLabel(score);

        const scoreValueEl = document.getElementById('finance-score-value');
        if (scoreValueEl) scoreValueEl.textContent = score;

        const scoreLabelEl = document.getElementById('finance-score-label');
        if (scoreLabelEl) scoreLabelEl.textContent = scoreInfo.label;

        // aqui NÃO tem atribuição, então pode manter o optional chaining
        document.querySelector('.score-fill')?.style.setProperty('--score-color', scoreInfo.color);
    }

    updateCashflowChart(period) {
        const canvas = document.getElementById('cashflow-chart');
        if (!canvas) return;

        this.destroyChart('cashflow');

        const range = Utils.getDateRange(period);
        const months = Utils.getMonthsBetween(range.start, range.end);

        const expenses = this.app.modules.transactions?.expenses || [];
        const incomes = this.app.modules.transactions?.incomes || [];

        const labels = months.map(m => Utils.date(m, 'month'));
        const expenseData = months.map(m => {
            const start = new Date(m.getFullYear(), m.getMonth(), 1);
            const end = new Date(m.getFullYear(), m.getMonth() + 1, 0);
            return Utils.sumBy(Utils.filterByDateRange(expenses, 'date', start, end), 'amount');
        });
        const incomeData = months.map(m => {
            const start = new Date(m.getFullYear(), m.getMonth(), 1);
            const end = new Date(m.getFullYear(), m.getMonth() + 1, 0);
            return Utils.sumBy(Utils.filterByDateRange(incomes, 'date', start, end), 'amount');
        });

        this.charts.cashflow = new Chart(canvas, {
            type: 'line',
            data: {
                labels,
                datasets: [
                    {
                        label: 'Receitas',
                        data: incomeData,
                        borderColor: '#2ecc71',
                        backgroundColor: 'rgba(46, 204, 113, 0.1)',
                        fill: true,
                        tension: 0.4
                    },
                    {
                        label: 'Despesas',
                        data: expenseData,
                        borderColor: '#e74c3c',
                        backgroundColor: 'rgba(231, 76, 60, 0.1)',
                        fill: true,
                        tension: 0.4
                    }
                ]
            },
            options: this.getLineOptions()
        });
    }

    updateCategoryPieChart(period) {
        const canvas = document.getElementById('category-pie-chart');
        if (!canvas) return;

        this.destroyChart('categoryPie');

        const range = Utils.getDateRange(period);
        const expenses = this.app.modules.transactions?.expenses || [];
        const filtered = Utils.filterByDateRange(expenses, 'date', range.start, range.end);
        const byCategory = Utils.groupBy(filtered, 'category');

        const labels = Object.keys(byCategory);
        const data = labels.map(cat => Utils.sumBy(byCategory[cat], 'amount'));
        const colors = labels.map((_, i) => Utils.getColor(i));

        this.charts.categoryPie = new Chart(canvas, {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{
                    data,
                    backgroundColor: colors,
                    borderWidth: 0
                }]
            },
            options: this.getDoughnutOptions()
        });
    }

    updateTimelineChart(period) {
        const canvas = document.getElementById('timeline-chart');
        if (!canvas) return;

        this.destroyChart('timeline');

        const range = Utils.getDateRange(period);
        const expenses = this.app.modules.transactions?.expenses || [];
        const incomes = this.app.modules.transactions?.incomes || [];

        const allFiltered = [
            ...Utils.filterByDateRange(expenses, 'date', range.start, range.end).map(e => ({ ...e, type: 'expense' })),
            ...Utils.filterByDateRange(incomes, 'date', range.start, range.end).map(i => ({ ...i, type: 'income' }))
        ].sort((a, b) => new Date(a.date) - new Date(b.date));

        // Accumulate balance
        let balance = 0;
        const balanceData = allFiltered.map(t => {
            balance += t.type === 'income' ? t.amount : -t.amount;
            return { x: new Date(t.date), y: balance };
        });

        this.charts.timeline = new Chart(canvas, {
            type: 'line',
            data: {
                datasets: [{
                    label: 'Saldo Acumulado',
                    data: balanceData,
                    borderColor: '#d4af37',
                    backgroundColor: 'rgba(212, 175, 55, 0.1)',
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                ...this.getLineOptions(),
                scales: {
                    x: {
                        type: 'time',
                        time: { unit: 'day' },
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

    // Expense charts
    updateExpenseCharts(expenses) {
        this.updateExpenseCategoryChart(expenses);
        this.updateExpenseEvolutionChart(expenses);
        this.updateExpenseAccountChart(expenses);
    }

    updateExpenseCategoryChart(expenses) {
        const canvas = document.getElementById('expense-category-chart');
        if (!canvas) return;

        this.destroyChart('expenseCategory');

        const byCategory = Utils.groupBy(expenses, 'category');
        const labels = Object.keys(byCategory);
        const data = labels.map(cat => Utils.sumBy(byCategory[cat], 'amount'));
        const colors = labels.map((_, i) => Utils.getColor(i));

        this.charts.expenseCategory = new Chart(canvas, {
            type: 'pie',
            data: {
                labels,
                datasets: [{ data, backgroundColor: colors, borderWidth: 0 }]
            },
            options: this.getDoughnutOptions()
        });
    }

    updateExpenseEvolutionChart(expenses) {
        const canvas = document.getElementById('expense-evolution-chart');
        if (!canvas) return;

        this.destroyChart('expenseEvolution');

        const range = Utils.getDateRange('year');
        const months = Utils.getMonthsBetween(range.start, range.end);

        const labels = months.map(m => Utils.date(m, 'month'));
        const data = months.map(m => {
            const start = new Date(m.getFullYear(), m.getMonth(), 1);
            const end = new Date(m.getFullYear(), m.getMonth() + 1, 0);
            return Utils.sumBy(Utils.filterByDateRange(expenses, 'date', start, end), 'amount');
        });

        this.charts.expenseEvolution = new Chart(canvas, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: 'Despesas',
                    data,
                    backgroundColor: 'rgba(231, 76, 60, 0.7)',
                    borderColor: '#e74c3c',
                    borderWidth: 1
                }]
            },
            options: this.getBarOptions()
        });
    }

    updateExpenseAccountChart(expenses) {
        const canvas = document.getElementById('expense-account-chart');
        if (!canvas) return;

        this.destroyChart('expenseAccount');

        const byAccount = Utils.groupBy(expenses, 'account');
        const labels = Object.keys(byAccount).filter(Boolean);
        const data = labels.map(acc => Utils.sumBy(byAccount[acc], 'amount'));
        const colors = labels.map((_, i) => Utils.getColor(i));

        this.charts.expenseAccount = new Chart(canvas, {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{ data, backgroundColor: colors, borderWidth: 0 }]
            },
            options: this.getDoughnutOptions()
        });
    }

    // Income charts
    updateIncomeCharts(incomes) {
        this.updateIncomeCategoryChart(incomes);
        this.updateIncomeEvolutionChart(incomes);
    }

    updateIncomeCategoryChart(incomes) {
        const canvas = document.getElementById('income-category-chart');
        if (!canvas) return;

        this.destroyChart('incomeCategory');

        const byCategory = Utils.groupBy(incomes, 'category');
        const labels = Object.keys(byCategory);
        const data = labels.map(cat => Utils.sumBy(byCategory[cat], 'amount'));
        const colors = labels.map((_, i) => Utils.getColor(i));

        this.charts.incomeCategory = new Chart(canvas, {
            type: 'pie',
            data: {
                labels,
                datasets: [{ data, backgroundColor: colors, borderWidth: 0 }]
            },
            options: this.getDoughnutOptions()
        });
    }

    updateIncomeEvolutionChart(incomes) {
        const canvas = document.getElementById('income-evolution-chart');
        if (!canvas) return;

        this.destroyChart('incomeEvolution');

        const range = Utils.getDateRange('year');
        const months = Utils.getMonthsBetween(range.start, range.end);

        const labels = months.map(m => Utils.date(m, 'month'));
        const data = months.map(m => {
            const start = new Date(m.getFullYear(), m.getMonth(), 1);
            const end = new Date(m.getFullYear(), m.getMonth() + 1, 0);
            return Utils.sumBy(Utils.filterByDateRange(incomes, 'date', start, end), 'amount');
        });

        this.charts.incomeEvolution = new Chart(canvas, {
            type: 'bar',
            data: {
                labels,
                datasets: [{
                    label: 'Receitas',
                    data,
                    backgroundColor: 'rgba(46, 204, 113, 0.7)',
                    borderColor: '#2ecc71',
                    borderWidth: 1
                }]
            },
            options: this.getBarOptions()
        });
    }

    // Account charts
    updateAccountCharts(accounts) {
        this.updateAccountDistributionChart(accounts);
        this.updateAccountEvolutionChart(accounts);
    }

    updateAccountDistributionChart(accounts) {
        const canvas = document.getElementById('account-distribution-chart');
        if (!canvas) return;

        this.destroyChart('accountDistribution');

        const labels = accounts.map(a => a.name);
        const data = accounts.map(a => Math.abs(a.balance));
        const colors = accounts.map((_, i) => Utils.getColor(i));

        this.charts.accountDistribution = new Chart(canvas, {
            type: 'doughnut',
            data: {
                labels,
                datasets: [{ data, backgroundColor: colors, borderWidth: 0 }]
            },
            options: this.getDoughnutOptions()
        });
    }

    updateAccountEvolutionChart(accounts) {
        const canvas = document.getElementById('account-evolution-chart');
        if (!canvas) return;

        this.destroyChart('accountEvolution');

        // Placeholder - would need historical data
        const range = Utils.getDateRange('year');
        const months = Utils.getMonthsBetween(range.start, range.end);

        const labels = months.map(m => Utils.date(m, 'month'));
        const total = Utils.sumBy(accounts, 'balance');
        const data = months.map((_, i) => total * (0.8 + (i * 0.02))); // Simulated growth

        this.charts.accountEvolution = new Chart(canvas, {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: 'Patrimônio',
                    data,
                    borderColor: '#d4af37',
                    backgroundColor: 'rgba(212, 175, 55, 0.1)',
                    fill: true,
                    tension: 0.4
                }]
            },
            options: this.getLineOptions()
        });
    }

    // Chart options
    getLineOptions() {
        return {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { color: 'rgba(255,255,255,0.8)' }
                }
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
        };
    }

    getBarOptions() {
        return {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    grid: { display: false },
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
        };
    }

    getDoughnutOptions() {
        return {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: {
                        color: 'rgba(255,255,255,0.8)',
                        padding: 10,
                        usePointStyle: true
                    }
                },
                tooltip: {
                    callbacks: {
                        label: ctx => `${ctx.label}: ${Utils.currency(ctx.raw)}`
                    }
                }
            }
        };
    }
}

window.ChartsModule = ChartsModule;
