/**
 * FinanceHub Pro - Transactions Module
 */

import { FirebaseService } from './firebase-config.js';
import { Utils } from './utils.js';

export class TransactionsModule {
    constructor(app) {
        this.app = app;
        this.expenses = [];
        this.incomes = [];
        this.products = [];
        this.filters = {};
        this.setupListeners();
    }

    setupListeners() {
        // New expense button
        document.getElementById('btn-new-expense')?.addEventListener('click', () => {
            this.app.modules.modals.openTransaction('expense');
        });

        // New income button
        document.getElementById('btn-new-income')?.addEventListener('click', () => {
            this.app.modules.modals.openTransaction('income');
        });

        // New product button
        document.getElementById('btn-new-product')?.addEventListener('click', () => {
            this.app.modules.modals.openProduct();
        });

        // Save expense
        document.getElementById('modal-expense')?.querySelector('form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.saveTransaction('expense');
        });

        // Save income
        document.getElementById('modal-income')?.querySelector('form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.saveTransaction('income');
        });

        // Save product
        document.getElementById('modal-product')?.querySelector('form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            await this.saveProduct();
        });

        // Filter changes
        document.querySelectorAll('.filter-bar select, .filter-bar input').forEach(el => {
            el.addEventListener('change', () => this.applyFilters());
        });

        // Export buttons
        document.getElementById('export-expenses-csv')?.addEventListener('click', () => {
            this.exportToCSV('expenses');
        });

        document.getElementById('export-income-csv')?.addEventListener('click', () => {
            this.exportToCSV('income');
        });
    }

    // Load expenses
    async loadExpenses() {
        try {
            const uid = this.app.modules.auth.uid;
            if (!uid) return;

            this.expenses = await FirebaseService.getCollection(`users/${uid}/expenses`);
            this.renderExpenses();
            this.app.modules.charts?.updateExpenseCharts(this.expenses);
        } catch (error) {
            console.error('Load expenses error:', error);
            Utils.toast('Erro ao carregar despesas', 'error');
        }
    }

    // Load income
    async loadIncome() {
        try {
            const uid = this.app.modules.auth.uid;
            if (!uid) return;

            this.incomes = await FirebaseService.getCollection(`users/${uid}/income`);
            this.renderIncome();
            this.app.modules.charts?.updateIncomeCharts(this.incomes);
        } catch (error) {
            console.error('Load income error:', error);
            Utils.toast('Erro ao carregar receitas', 'error');
        }
    }

    // Load products
    async loadProducts() {
        try {
            const uid = this.app.modules.auth.uid;
            if (!uid) return;

            this.products = await FirebaseService.getCollection(`users/${uid}/products`);
            this.renderProducts();
        } catch (error) {
            console.error('Load products error:', error);
            Utils.toast('Erro ao carregar produtos', 'error');
        }
    }

    // Load recent transactions for overview
    async loadRecentTransactions() {
        try {
            const uid = this.app.modules.auth.uid;
            if (!uid) return;

            const [expenses, incomes] = await Promise.all([
                FirebaseService.getCollection(`users/${uid}/expenses`, [], ['date', 'desc'], 10),
                FirebaseService.getCollection(`users/${uid}/income`, [], ['date', 'desc'], 10)
            ]);

            const transactions = [
                ...expenses.map(e => ({ ...e, type: 'expense' })),
                ...incomes.map(i => ({ ...i, type: 'income' }))
            ].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 10);

            this.renderRecentTransactions(transactions);
        } catch (error) {
            console.error('Load recent transactions error:', error);
        }
    }

    // Save transaction
    async saveTransaction(type) {
        const modal = document.getElementById(type === 'expense' ? 'modal-expense' : 'modal-income');
        const data = this.app.modules.modals.getFormData(modal);

        if (!Utils.validate.required(data.description) || !Utils.validate.positive(data.amount)) {
            Utils.toast('Preencha os campos obrigatórios', 'warning');
            return;
        }

        try {
            const uid = this.app.modules.auth.uid;
            const collection = type === 'expense' ? 'expenses' : 'income';

            const transaction = {
                ...data,
                amount: Utils.parseCurrency(data.amount),
                mode: this.app.currentMode,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            // Handle installments
            if (data.installments && data.installments > 1) {
                await this.createInstallments(uid, collection, transaction);
            } else {
                if (data.id) {
                    await FirebaseService.updateDocument(`users/${uid}/${collection}`, data.id, transaction);
                } else {
                    await FirebaseService.addDocument(`users/${uid}/${collection}`, transaction);
                }
            }

            Utils.toast(`${type === 'expense' ? 'Despesa' : 'Receita'} salva!`, 'success');
            this.app.modules.modals.closeAll();

            // Reload data
            if (type === 'expense') {
                this.loadExpenses();
            } else {
                this.loadIncome();
            }

            // Update overview
            this.app.modules.charts?.updateOverviewCharts();
        } catch (error) {
            console.error('Save transaction error:', error);
            Utils.toast('Erro ao salvar', 'error');
        }
    }

    // Create installments
    async createInstallments(uid, collection, transaction) {
        const { installments, amount, date } = transaction;
        const installmentAmount = amount / installments;
        const startDate = new Date(date);

        const batch = [];
        for (let i = 0; i < installments; i++) {
            const installmentDate = new Date(startDate);
            installmentDate.setMonth(installmentDate.getMonth() + i);

            batch.push({
                ...transaction,
                amount: installmentAmount,
                date: installmentDate.toISOString().split('T')[0],
                installment: `${i + 1}/${installments}`,
                parentId: transaction.id || Utils.generateId()
            });
        }

        await FirebaseService.batchWrite(`users/${uid}/${collection}`, batch);
    }

    // Save product
    async saveProduct() {
        const modal = document.getElementById('modal-product');
        const data = this.app.modules.modals.getFormData(modal);

        if (!Utils.validate.required(data.name)) {
            Utils.toast('Informe o nome do produto', 'warning');
            return;
        }

        try {
            const uid = this.app.modules.auth.uid;

            const product = {
                ...data,
                price: Utils.parseCurrency(data.price),
                cost: Utils.parseCurrency(data.cost),
                mode: this.app.currentMode,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            if (data.id) {
                await FirebaseService.updateDocument(`users/${uid}/products`, data.id, product);
            } else {
                await FirebaseService.addDocument(`users/${uid}/products`, product);
            }

            Utils.toast('Produto salvo!', 'success');
            this.app.modules.modals.closeAll();
            this.loadProducts();
        } catch (error) {
            console.error('Save product error:', error);
            Utils.toast('Erro ao salvar produto', 'error');
        }
    }

    // Delete transaction
    async deleteTransaction(type, id) {
        const confirmed = await Utils.confirm('Deseja excluir esta transação?', 'Excluir');
        if (!confirmed) return;

        try {
            const uid = this.app.modules.auth.uid;
            const collection = type === 'expense' ? 'expenses' : 'income';

            await FirebaseService.deleteDocument(`users/${uid}/${collection}`, id);
            Utils.toast('Transação excluída', 'success');

            if (type === 'expense') {
                this.loadExpenses();
            } else {
                this.loadIncome();
            }
        } catch (error) {
            console.error('Delete transaction error:', error);
            Utils.toast('Erro ao excluir', 'error');
        }
    }

    // Delete product
    async deleteProduct(id) {
        const confirmed = await Utils.confirm('Deseja excluir este produto?', 'Excluir');
        if (!confirmed) return;

        try {
            const uid = this.app.modules.auth.uid;
            await FirebaseService.deleteDocument(`users/${uid}/products`, id);
            Utils.toast('Produto excluído', 'success');
            this.loadProducts();
        } catch (error) {
            console.error('Delete product error:', error);
            Utils.toast('Erro ao excluir produto', 'error');
        }
    }

    // Render expenses table
    renderExpenses() {
        const tbody = document.getElementById('expenses-table-body');
        if (!tbody) return;

        const filtered = this.filterTransactions(this.expenses);

        if (filtered.length === 0) {
            tbody.innerHTML = `
                <tr><td colspan="7" class="empty-state">
                    <span class="empty-icon">📋</span>
                    <p>Nenhuma despesa encontrada</p>
                </td></tr>
            `;
            return;
        }

        tbody.innerHTML = filtered.map(expense => `
            <tr data-id="${expense.id}">
                <td>${Utils.date(expense.date)}</td>
                <td>${expense.description}</td>
                <td><span class="badge">${expense.category || 'Outros'}</span></td>
                <td>${expense.account || '-'}</td>
                <td class="text-expense">${Utils.currency(expense.amount)}</td>
                <td>
                    <span class="status-badge status-${expense.status || 'pending'}">
                        ${this.getStatusLabel(expense.status)}
                    </span>
                </td>
                <td class="actions">
                    <button class="btn-icon" onclick="App.transactions.editTransaction('expense', '${expense.id}')" title="Editar">✏️</button>
                    <button class="btn-icon" onclick="App.transactions.deleteTransaction('expense', '${expense.id}')" title="Excluir">🗑️</button>
                </td>
            </tr>
        `).join('');

        // Update totals (sem optional chaining no lado esquerdo)
        const total = Utils.sumBy(filtered, 'amount');
        const totalEl = document.getElementById('expenses-total');
        if (totalEl) totalEl.textContent = Utils.currency(total);
    }

    // Render income table
    renderIncome() {
        const tbody = document.getElementById('income-table-body');
        if (!tbody) return;

        const filtered = this.filterTransactions(this.incomes);

        if (filtered.length === 0) {
            tbody.innerHTML = `
                <tr><td colspan="7" class="empty-state">
                    <span class="empty-icon">📋</span>
                    <p>Nenhuma receita encontrada</p>
                </td></tr>
            `;
            return;
        }

        tbody.innerHTML = filtered.map(income => `
            <tr data-id="${income.id}">
                <td>${Utils.date(income.date)}</td>
                <td>${income.description}</td>
                <td><span class="badge">${income.category || 'Outros'}</span></td>
                <td>${income.account || '-'}</td>
                <td class="text-income">${Utils.currency(income.amount)}</td>
                <td>
                    <span class="status-badge status-${income.status || 'pending'}">
                        ${this.getStatusLabel(income.status)}
                    </span>
                </td>
                <td class="actions">
                    <button class="btn-icon" onclick="App.transactions.editTransaction('income', '${income.id}')" title="Editar">✏️</button>
                    <button class="btn-icon" onclick="App.transactions.deleteTransaction('income', '${income.id}')" title="Excluir">🗑️</button>
                </td>
            </tr>
        `).join('');

        // Update totals (sem optional chaining no lado esquerdo)
        const total = Utils.sumBy(filtered, 'amount');
        const totalEl = document.getElementById('income-total');
        if (totalEl) totalEl.textContent = Utils.currency(total);
    }

    // Render products
    renderProducts() {
        const grid = document.getElementById('products-grid');
        const tbody = document.getElementById('products-table-body');

        if (grid) {
            if (this.products.length === 0) {
                grid.innerHTML = `
                    <div class="empty-state">
                        <span class="empty-icon">📦</span>
                        <p>Nenhum produto cadastrado</p>
                    </div>
                `;
            } else {
                grid.innerHTML = this.products.map(product => `
                    <div class="product-card glass-panel" data-id="${product.id}">
                        <div class="product-header">
                            <h4>${product.name}</h4>
                            <span class="product-type">${product.type || 'Produto'}</span>
                        </div>
                        <div class="product-body">
                            <div class="product-price">${Utils.currency(product.price)}</div>
                            ${product.cost ? `<div class="product-cost">Custo: ${Utils.currency(product.cost)}</div>` : ''}
                            ${product.category ? `<span class="badge">${product.category}</span>` : ''}
                        </div>
                        <div class="product-footer">
                            <button class="btn btn-ghost btn-sm" onclick="App.transactions.editProduct('${product.id}')">Editar</button>
                            <button class="btn btn-ghost btn-sm" onclick="App.transactions.deleteProduct('${product.id}')">Excluir</button>
                        </div>
                    </div>
                `).join('');
            }
        }

        if (tbody) {
            tbody.innerHTML = this.products.map(product => `
                <tr data-id="${product.id}">
                    <td>${product.name}</td>
                    <td>${product.type || 'Produto'}</td>
                    <td>${Utils.currency(product.price)}</td>
                    <td>${Utils.currency(product.cost || 0)}</td>
                    <td>${product.sales || 0}</td>
                    <td>${Utils.currency((product.price - (product.cost || 0)) * (product.sales || 0))}</td>
                    <td class="actions">
                        <button class="btn-icon" onclick="App.transactions.editProduct('${product.id}')">✏️</button>
                        <button class="btn-icon" onclick="App.transactions.deleteProduct('${product.id}')">🗑️</button>
                    </td>
                </tr>
            `).join('');
        }
    }

    // Render recent transactions
    renderRecentTransactions(transactions) {
        const tbody = document.getElementById('recent-transactions-body');
        if (!tbody) return;

        if (transactions.length === 0) {
            tbody.innerHTML = `
                <tr><td colspan="5" class="empty-state">Nenhuma transação recente</td></tr>
            `;
            return;
        }

        tbody.innerHTML = transactions.map(t => `
            <tr>
                <td>${Utils.date(t.date)}</td>
                <td>${t.description}</td>
                <td><span class="badge">${t.category || 'Outros'}</span></td>
                <td class="${t.type === 'expense' ? 'text-expense' : 'text-income'}">
                    ${t.type === 'expense' ? '-' : '+'}${Utils.currency(t.amount)}
                </td>
                <td>
                    <span class="status-badge status-${t.status || 'pending'}">
                        ${this.getStatusLabel(t.status)}
                    </span>
                </td>
            </tr>
        `).join('');
    }

    // Edit transaction
    editTransaction(type, id) {
        const list = type === 'expense' ? this.expenses : this.incomes;
        const item = list.find(t => t.id === id);
        if (item) {
            this.app.modules.modals.openTransaction(type, item);
        }
    }

    // Edit product
    editProduct(id) {
        const product = this.products.find(p => p.id === id);
        if (product) {
            this.app.modules.modals.openProduct(product);
        }
    }

    // Filter transactions
    filterTransactions(transactions) {
        const periodSelect = document.querySelector('.filter-bar #filter-period');
        const categorySelect = document.querySelector('.filter-bar #filter-category');
        const accountSelect = document.querySelector('.filter-bar #filter-account');
        const statusSelect = document.querySelector('.filter-bar #filter-status');
        const searchInput = document.querySelector('.filter-bar #filter-search');

        let filtered = [...transactions];

        // Mode filter
        filtered = filtered.filter(t => t.mode === this.app.currentMode || !t.mode);

        // Period filter
        if (periodSelect?.value && periodSelect.value !== 'all') {
            const range = Utils.getDateRange(periodSelect.value);
            filtered = Utils.filterByDateRange(filtered, 'date', range.start, range.end);
        }

        // Category filter
        if (categorySelect?.value && categorySelect.value !== 'all') {
            filtered = filtered.filter(t => t.category === categorySelect.value);
        }

        // Account filter
        if (accountSelect?.value && accountSelect.value !== 'all') {
            filtered = filtered.filter(t => t.account === accountSelect.value);
        }

        // Status filter
        if (statusSelect?.value && statusSelect.value !== 'all') {
            filtered = filtered.filter(t => t.status === statusSelect.value);
        }

        // Search filter
        if (searchInput?.value) {
            const search = searchInput.value.toLowerCase();
            filtered = filtered.filter(t =>
                t.description?.toLowerCase().includes(search) ||
                t.category?.toLowerCase().includes(search) ||
                t.tags?.some(tag => tag.toLowerCase().includes(search))
            );
        }

        return Utils.sortBy(filtered, 'date', 'desc');
    }

    applyFilters() {
        if (this.app.currentTab === 'expenses') {
            this.renderExpenses();
        } else if (this.app.currentTab === 'income') {
            this.renderIncome();
        }
    }

    getStatusLabel(status) {
        const labels = {
            paid: 'Pago',
            pending: 'Pendente',
            overdue: 'Atrasado',
            cancelled: 'Cancelado'
        };
        return labels[status] || 'Pendente';
    }

    // Export to CSV
    exportToCSV(type) {
        const data = type === 'expenses' ? this.expenses : this.incomes;
        const filtered = this.filterTransactions(data);

        const exportData = filtered.map(t => ({
            Data: Utils.date(t.date),
            Descrição: t.description,
            Categoria: t.category || '',
            Conta: t.account || '',
            Valor: t.amount,
            Status: this.getStatusLabel(t.status),
            Tags: t.tags?.join(', ') || ''
        }));

        Utils.exportCSV(exportData, type === 'expenses' ? 'despesas' : 'receitas');
    }

    // Get totals for overview
    getTotals(period = 'month') {
        const range = Utils.getDateRange(period);

        const filteredExpenses = Utils.filterByDateRange(
            this.expenses.filter(e => e.mode === this.app.currentMode || !e.mode),
            'date', range.start, range.end
        );

        const filteredIncomes = Utils.filterByDateRange(
            this.incomes.filter(i => i.mode === this.app.currentMode || !i.mode),
            'date', range.start, range.end
        );

        return {
            expenses: Utils.sumBy(filteredExpenses, 'amount'),
            income: Utils.sumBy(filteredIncomes, 'amount'),
            balance: Utils.sumBy(filteredIncomes, 'amount') - Utils.sumBy(filteredExpenses, 'amount')
        };
    }
}

// Make available globally
window.TransactionsModule = TransactionsModule;
