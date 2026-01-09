/**
 * FinanceHub Pro - Reports Module
 */

import { Utils } from './utils.js';

export class ReportsModule {
    constructor(app) {
        this.app = app;
        this.currentPeriod = 'month';
        this.setupListeners();
    }

    setupListeners() {
        document.getElementById('generate-report')?.addEventListener('click', () => {
            this.generateReport();
        });

        document.getElementById('report-period')?.addEventListener('change', (e) => {
            this.currentPeriod = e.target.value;
        });

        document.getElementById('export-report-pdf')?.addEventListener('click', () => {
            this.exportToPDF();
        });
    }

    async load() {
        await this.generateReport();
    }

    async generateReport() {
        const period = this.currentPeriod;
        const range = period === 'custom' ? this.getCustomRange() : Utils.getDateRange(period);

        const expenses = this.app.modules.transactions?.expenses || [];
        const incomes = this.app.modules.transactions?.incomes || [];

        const filteredExpenses = Utils.filterByDateRange(expenses, 'date', range.start, range.end);
        const filteredIncomes = Utils.filterByDateRange(incomes, 'date', range.start, range.end);

        this.renderSummary(filteredExpenses, filteredIncomes);
        this.renderTopExpenses(filteredExpenses);
        this.renderTopIncome(filteredIncomes);
        this.renderByCategory(filteredExpenses, filteredIncomes);
        this.renderComparison(expenses, incomes);
        this.renderCostCenters(filteredExpenses);
        this.renderProjects(filteredExpenses);
    }

    getCustomRange() {
        const startInput = document.getElementById('report-start-date');
        const endInput = document.getElementById('report-end-date');

        return {
            start: startInput?.value ? new Date(startInput.value) : new Date(),
            end: endInput?.value ? new Date(endInput.value) : new Date()
        };
    }

    renderSummary(expenses, incomes) {
        const totalExpenses = Utils.sumBy(expenses, 'amount');
        const totalIncome = Utils.sumBy(incomes, 'amount');
        const balance = totalIncome - totalExpenses;
        const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpenses) / totalIncome * 100).toFixed(1) : 0;

        // (sem optional chaining no lado esquerdo)
        const incomeEl = document.getElementById('report-total-income');
        if (incomeEl) incomeEl.textContent = Utils.currency(totalIncome);

        const expensesEl = document.getElementById('report-total-expenses');
        if (expensesEl) expensesEl.textContent = Utils.currency(totalExpenses);

        const balanceEl = document.getElementById('report-balance');
        if (balanceEl) balanceEl.textContent = Utils.currency(balance);

        const rateEl = document.getElementById('report-savings-rate');
        if (rateEl) rateEl.textContent = `${savingsRate}%`;

        const expCountEl = document.getElementById('report-expense-count');
        if (expCountEl) expCountEl.textContent = expenses.length;

        const incCountEl = document.getElementById('report-income-count');
        if (incCountEl) incCountEl.textContent = incomes.length;

        // Average per day
        const days = Math.max(
            1,
            Math.ceil((new Date() - Utils.getDateRange(this.currentPeriod).start) / (1000 * 60 * 60 * 24))
        );

        const dailyEl = document.getElementById('report-daily-average');
        if (dailyEl) dailyEl.textContent = Utils.currency(totalExpenses / days);
    }

    renderTopExpenses(expenses) {
        const container = document.getElementById('top-expenses-list');
        if (!container) return;

        const sorted = Utils.sortBy(expenses, 'amount', 'desc').slice(0, 10);

        if (sorted.length === 0) {
            container.innerHTML = '<p class="empty-state">Sem despesas no período</p>';
            return;
        }

        container.innerHTML = sorted.map((e, i) => `
            <div class="top-item">
                <span class="top-rank">${i + 1}</span>
                <div class="top-info">
                    <span class="top-name">${e.description}</span>
                    <span class="top-category">${e.category || 'Outros'}</span>
                </div>
                <span class="top-value text-expense">${Utils.currency(e.amount)}</span>
            </div>
        `).join('');
    }

    renderTopIncome(incomes) {
        const container = document.getElementById('top-income-list');
        if (!container) return;

        const sorted = Utils.sortBy(incomes, 'amount', 'desc').slice(0, 10);

        if (sorted.length === 0) {
            container.innerHTML = '<p class="empty-state">Sem receitas no período</p>';
            return;
        }

        container.innerHTML = sorted.map((i, idx) => `
            <div class="top-item">
                <span class="top-rank">${idx + 1}</span>
                <div class="top-info">
                    <span class="top-name">${i.description}</span>
                    <span class="top-category">${i.category || 'Outros'}</span>
                </div>
                <span class="top-value text-income">${Utils.currency(i.amount)}</span>
            </div>
        `).join('');
    }

    renderByCategory(expenses, incomes) {
        const expenseContainer = document.getElementById('report-expense-categories');
        const incomeContainer = document.getElementById('report-income-categories');

        // Expenses by category
        if (expenseContainer) {
            const byCategory = Utils.groupBy(expenses, 'category');
            const total = Utils.sumBy(expenses, 'amount');

            const sorted = Object.entries(byCategory)
                .map(([cat, items]) => ({
                    category: cat || 'Outros',
                    total: Utils.sumBy(items, 'amount'),
                    count: items.length
                }))
                .sort((a, b) => b.total - a.total);

            expenseContainer.innerHTML = sorted.map(item => `
                <div class="category-row">
                    <span class="category-name">${item.category}</span>
                    <div class="category-bar">
                        <div class="category-fill" style="width: ${Utils.percentage(item.total, total)}%"></div>
                    </div>
                    <span class="category-value">${Utils.currency(item.total)}</span>
                    <span class="category-percent">${Utils.percentage(item.total, total)}%</span>
                </div>
            `).join('');
        }

        // Income by category
        if (incomeContainer) {
            const byCategory = Utils.groupBy(incomes, 'category');
            const total = Utils.sumBy(incomes, 'amount');

            const sorted = Object.entries(byCategory)
                .map(([cat, items]) => ({
                    category: cat || 'Outros',
                    total: Utils.sumBy(items, 'amount'),
                    count: items.length
                }))
                .sort((a, b) => b.total - a.total);

            incomeContainer.innerHTML = sorted.map(item => `
                <div class="category-row">
                    <span class="category-name">${item.category}</span>
                    <div class="category-bar income">
                        <div class="category-fill" style="width: ${Utils.percentage(item.total, total)}%"></div>
                    </div>
                    <span class="category-value">${Utils.currency(item.total)}</span>
                    <span class="category-percent">${Utils.percentage(item.total, total)}%</span>
                </div>
            `).join('');
        }
    }

    renderComparison(expenses, incomes) {
        const canvas = document.getElementById('comparison-chart');
        if (!canvas || !window.Chart) return;

        // Get last 6 months
        const months = [];
        for (let i = 5; i >= 0; i--) {
            const d = new Date();
            d.setMonth(d.getMonth() - i);
            months.push(d);
        }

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

        // destroy existente
        this.app.modules.charts?.destroyChart('comparison');

        // ERRO original: não pode atribuir em algo com optional chaining no meio.
        // Antes: this.app.modules.charts?.charts.comparison = ...
        // Agora:
        if (this.app.modules.charts) {
            this.app.modules.charts.charts.comparison = new Chart(canvas, {
                type: 'bar',
                data: {
                    labels,
                    datasets: [
                        {
                            label: 'Receitas',
                            data: incomeData,
                            backgroundColor: 'rgba(46, 204, 113, 0.7)'
                        },
                        {
                            label: 'Despesas',
                            data: expenseData,
                            backgroundColor: 'rgba(231, 76, 60, 0.7)'
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { labels: { color: 'rgba(255,255,255,0.8)' } }
                    },
                    scales: {
                        x: { ticks: { color: 'rgba(255,255,255,0.6)' } },
                        y: {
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

    renderCostCenters(expenses) {
        const container = document.getElementById('report-cost-centers');
        if (!container) return;

        const byCostCenter = Utils.groupBy(expenses.filter(e => e.costCenter), 'costCenter');

        if (Object.keys(byCostCenter).length === 0) {
            container.innerHTML = '<p class="empty-state">Sem centros de custo no período</p>';
            return;
        }

        const total = Utils.sumBy(expenses, 'amount');
        const sorted = Object.entries(byCostCenter)
            .map(([center, items]) => ({
                name: center,
                total: Utils.sumBy(items, 'amount')
            }))
            .sort((a, b) => b.total - a.total);

        container.innerHTML = sorted.map(item => `
            <div class="cost-center-row">
                <span class="cost-center-name">${item.name}</span>
                <span class="cost-center-value">${Utils.currency(item.total)}</span>
                <span class="cost-center-percent">${Utils.percentage(item.total, total)}%</span>
            </div>
        `).join('');
    }

    renderProjects(expenses) {
        const container = document.getElementById('report-projects');
        if (!container) return;

        const byProject = Utils.groupBy(expenses.filter(e => e.project), 'project');

        if (Object.keys(byProject).length === 0) {
            container.innerHTML = '<p class="empty-state">Sem projetos no período</p>';
            return;
        }

        const sorted = Object.entries(byProject)
            .map(([project, items]) => ({
                name: project,
                total: Utils.sumBy(items, 'amount'),
                count: items.length
            }))
            .sort((a, b) => b.total - a.total);

        container.innerHTML = sorted.map(item => `
            <div class="project-row">
                <span class="project-name">${item.name}</span>
                <span class="project-count">${item.count} transações</span>
                <span class="project-value">${Utils.currency(item.total)}</span>
            </div>
        `).join('');
    }

    async exportToPDF() {
        if (!window.jspdf) {
            Utils.toast('Biblioteca PDF não carregada', 'error');
            return;
        }

        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF();

            // Title
            doc.setFontSize(20);
            doc.text('Relatório Financeiro', 105, 20, { align: 'center' });

            // Period
            doc.setFontSize(12);
            doc.text(`Período: ${this.getPeriodLabel()}`, 105, 30, { align: 'center' });
            doc.text(`Gerado em: ${Utils.date(new Date(), 'time')}`, 105, 38, { align: 'center' });

            // Summary
            const totals = this.app.modules.transactions?.getTotals(this.currentPeriod) || {};

            doc.setFontSize(14);
            doc.text('Resumo', 20, 55);

            doc.setFontSize(11);
            doc.text(`Receitas: ${Utils.currency(totals.income || 0)}`, 20, 65);
            doc.text(`Despesas: ${Utils.currency(totals.expenses || 0)}`, 20, 73);
            doc.text(`Saldo: ${Utils.currency(totals.balance || 0)}`, 20, 81);

            doc.save(`relatorio_financeiro_${Utils.date(new Date(), 'short').replace(/\//g, '-')}.pdf`);
            Utils.toast('PDF gerado com sucesso!', 'success');
        } catch (error) {
            console.error('Export PDF error:', error);
            Utils.toast('Erro ao gerar PDF', 'error');
        }
    }

    getPeriodLabel() {
        const labels = {
            today: 'Hoje',
            week: 'Última Semana',
            month: 'Este Mês',
            quarter: 'Este Trimestre',
            year: 'Este Ano',
            'last-month': 'Mês Anterior',
            'last-year': 'Ano Anterior'
        };
        return labels[this.currentPeriod] || 'Personalizado';
    }
}

window.ReportsModule = ReportsModule;
